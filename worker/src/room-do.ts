import { DurableObject } from 'cloudflare:workers';
import {
  CLOSE_LEFT, CLOSE_RELEASE_MISMATCH, CLOSE_UNAUTHORIZED, clientMessageSchema, PING_MESSAGE, PONG_MESSAGE, RELEASE,
  type ClientMessage, type EnterRoomResponse, type ErrorCode, type ServerMessage,
} from '@caravan/protocol';
import type { GameEvent } from '@caravan/rules-engine';
import type { Env } from './index.js';
import { act, botAct, joinRoom, leaveRoom, newRoom, RoomError, roomView, seatOf, setFill, startGame, type RoomState } from './room.js';

/** Thời gian nghĩ của người chơi đang kết nối, và của người đã mất kết nối. */
const TURN_MS = 45_000;
const AWAY_MS = 8_000;
/** Bot chờ một nhịp để người chơi kịp xem nước trước. */
const BOT_MS = 1_500;
/** Phòng không ai đụng tới bị xóa. */
const IDLE_MS = 60 * 60_000;
/** Mỗi phòng tối đa 4 người; dư ra cho lúc nối lại. */
const MAX_SOCKETS = 16;
const MAX_MESSAGE = 1_024;

interface SavedRoom {
  readonly room: RoomState;
  readonly turnAt: number | null;
  readonly deadline: number | null;
  readonly touched: number;
}

interface Attachment {
  /** Có sau tin `hello`. */
  readonly token?: string;
}

/**
 * Một Durable Object giữ đúng một phòng. Server là nơi duy nhất đổi trạng thái và đổ gió; client chỉ gửi ý định.
 * WebSocket dùng hibernation: giữa hai tin nhắn DO có thể bị gỡ khỏi bộ nhớ, nên mọi thứ cần nhớ đều nằm trong storage
 * hoặc attachment của socket.
 */
export class RoomDO extends DurableObject<Env> {
  private room: RoomState | null = null;
  /** Lúc lượt hiện tại bắt đầu, và lúc nó hết giờ; `null` khi không có lượt nào đang đếm. */
  private turnAt: number | null = null;
  private deadline: number | null = null;
  private touched = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_MESSAGE, PONG_MESSAGE));
    void ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<SavedRoom>('room');
      if (saved !== undefined) ({ room: this.room, turnAt: this.turnAt, deadline: this.deadline, touched: this.touched } = saved);
    });
  }

  /** RPC: tạo phòng. Trả `null` nếu mã này đang có phòng, để Worker thử mã khác. */
  async create(code: string, name: string): Promise<EnterRoomResponse | null> {
    if (this.room !== null) return null;
    const token = newToken();
    this.room = newRoom(code, name, token);
    await this.save();
    return { code, token };
  }

  /** RPC: vào phòng. */
  async join(name: string): Promise<EnterRoomResponse | { error: ErrorCode }> {
    if (this.room === null) return { error: 'room_not_found' };
    const token = newToken();
    try {
      this.room = joinRoom(this.room, name, token);
    } catch (error) {
      if (error instanceof RoomError) return { error: error.code };
      throw error;
    }
    await this.save();
    this.broadcast();
    return { code: this.room.code, token };
  }

  /** Mở WebSocket. Chưa biết là ai cho tới tin `hello`. */
  override fetch(): Response {
    if (this.room === null) return Response.json({ error: 'room_not_found' }, { status: 404 });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return Response.json({ error: 'room_full' }, { status: 409 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({} satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const message = parseMessage(raw);
    if (message === null) return send(socket, { type: 'error', code: 'bad_request' });
    if (message.type === 'hello') return this.hello(socket, message);

    const seat = this.seatFor(socket);
    if (this.room === null || seat === -1) return socket.close(CLOSE_UNAUTHORIZED, 'unauthorized');
    try {
      await this.handle(socket, seat, message);
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      send(socket, { type: 'error', code: error.code });
    }
  }

  private async hello(socket: WebSocket, message: Extract<ClientMessage, { type: 'hello' }>): Promise<void> {
    if (message.release !== RELEASE) return socket.close(CLOSE_RELEASE_MISMATCH, 'release_mismatch');
    if (this.room === null || seatOf(this.room, message.token) === -1) return socket.close(CLOSE_UNAUTHORIZED, 'unauthorized');
    socket.serializeAttachment({ token: message.token } satisfies Attachment);
    this.schedule();
    await this.save();
    this.broadcast();
  }

  private async handle(socket: WebSocket, seat: number, message: Exclude<ClientMessage, { type: 'hello' }>): Promise<void> {
    const room = this.room!;
    switch (message.type) {
      case 'fill':
        return this.commit(setFill(room, seat, message.fill));
      case 'start': {
        const { room: next, events } = startGame(room, seat, [...crypto.getRandomValues(new Uint32Array(4))] as [number, number, number, number]);
        return this.commit(next, events);
      }
      case 'action': {
        const { room: next, events } = act(room, seat, message.version, message.action);
        return this.commit(next, events);
      }
      case 'leave': {
        const token = room.seats[seat]!.token;
        const next = leaveRoom(room, seat);
        for (const other of this.ctx.getWebSockets()) {
          if (attachment(other).token === token) {
            other.serializeAttachment({} satisfies Attachment);
            other.close(CLOSE_LEFT, 'left');
          }
        }
        if (!next.seats.some((entry) => entry.kind === 'human')) return this.destroy();
        return this.commit(next);
      }
    }
  }

  override async webSocketClose(socket: WebSocket, code: number): Promise<void> {
    try {
      socket.close(code);
    } catch {
      // Mã đóng không gửi lại được (ví dụ 1006) hoặc kết nối đã đóng.
    }
    await this.socketGone(socket);
  }

  override async webSocketError(socket: WebSocket): Promise<void> {
    await this.socketGone(socket);
  }

  private async socketGone(socket: WebSocket): Promise<void> {
    const known = attachment(socket).token !== undefined;
    socket.serializeAttachment({} satisfies Attachment);
    if (!known || this.room === null) return;
    this.schedule();
    await this.save();
    this.broadcast();
  }

  override async alarm(): Promise<void> {
    if (this.room === null) return;
    const now = Date.now();
    if (now >= this.touched + IDLE_MS) return this.destroy();
    if (this.deadline !== null && now >= this.deadline) {
      // Bot chỉ cần ngẫu nhiên thường, tách hẳn khỏi RNG của ván.
      const { room, events } = botAct(this.room, Math.random);
      return this.commit(room, events);
    }
    await this.setAlarm();
  }

  /** Ghi trạng thái mới, hẹn giờ cho lượt kế tiếp rồi báo cho mọi người. */
  private async commit(room: RoomState, events: readonly GameEvent[] = []): Promise<void> {
    const sameTurn = this.room?.game?.version === room.game?.version && this.room?.status === room.status;
    this.room = room;
    if (!sameTurn) this.turnAt = null;
    this.schedule();
    await this.save();
    this.broadcast(events);
  }

  /**
   * Tính hạn giờ của lượt này; gọi lại mỗi khi đổi lượt hay có người nối, rớt. Người rớt mạng còn `AWAY_MS`, nối lại
   * thì được dùng nốt phần giờ ban đầu. Không còn ai xem thì ván đứng yên, khỏi tốn hạn mức cho bot đấu với nhau.
   */
  private schedule(): void {
    const connected = this.connectedTokens();
    if (this.room?.status !== 'playing' || connected.size === 0) {
      this.turnAt = this.deadline = null;
      return;
    }
    const now = Date.now();
    const scale = Number(this.env.TIME_SCALE);
    this.turnAt ??= now;
    const seat = this.room.seats[this.room.game!.active]!;
    if (seat.kind === 'bot') this.deadline = this.turnAt + BOT_MS * scale;
    else if (connected.has(seat.token!)) this.deadline = this.turnAt + TURN_MS * scale;
    else this.deadline = Math.min(this.deadline ?? Infinity, this.turnAt + TURN_MS * scale, now + AWAY_MS * scale);
  }

  private connectedTokens(): Set<string> {
    return new Set(this.ctx.getWebSockets().flatMap((socket) => attachment(socket).token ?? []));
  }

  private seatFor(socket: WebSocket): number {
    const { token } = attachment(socket);
    return this.room === null || token === undefined ? -1 : seatOf(this.room, token);
  }

  private async save(): Promise<void> {
    this.touched = Date.now();
    await this.ctx.storage.put('room', { room: this.room!, turnAt: this.turnAt, deadline: this.deadline, touched: this.touched } satisfies SavedRoom);
    await this.setAlarm();
  }

  private async setAlarm(): Promise<void> {
    await this.ctx.storage.setAlarm(Math.min(this.deadline ?? Infinity, this.touched + IDLE_MS));
  }

  private broadcast(events: readonly GameEvent[] = []): void {
    const tokens = this.connectedTokens();
    const turnMsLeft = this.deadline === null ? null : Math.max(0, this.deadline - Date.now());
    for (const socket of this.ctx.getWebSockets()) {
      const seat = this.seatFor(socket);
      if (seat !== -1) send(socket, { type: 'room', room: roomView(this.room!, seat, (token) => tokens.has(token), turnMsLeft), events });
    }
  }

  private async destroy(): Promise<void> {
    this.room = null;
    this.turnAt = this.deadline = null;
    for (const socket of this.ctx.getWebSockets()) socket.close(CLOSE_UNAUTHORIZED, 'room_closed');
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}

const attachment = (socket: WebSocket) => (socket.deserializeAttachment() ?? {}) as Attachment;

function send(socket: WebSocket, message: ServerMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // Kết nối đã đóng; webSocketClose sẽ xử lý.
  }
}

function parseMessage(raw: string | ArrayBuffer): ClientMessage | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return null;
  try {
    return clientMessageSchema.safeParse(JSON.parse(raw)).data ?? null;
  } catch {
    return null;
  }
}

const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
