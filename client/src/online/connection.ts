import {
  CLOSE_LEFT, CLOSE_RELEASE_MISMATCH, CLOSE_UNAUTHORIZED, parseServerMessage, PING_MESSAGE, PONG_MESSAGE, RELEASE,
  type ClientMessage, type EnterRoomResponse, type ServerMessage,
} from '@caravan/protocol';
import { serverUrl } from './api.js';

const PING_EVERY_MS = 15_000;
const PONG_WITHIN_MS = 6_000;
const MAX_DELAY_MS = 8_000;

export interface ConnectionHandlers {
  onMessage(message: ServerMessage): void;
  onStatus(status: 'open' | 'reconnecting'): void;
  /** Server từ chối hẳn; nối lại vô ích. */
  onClosed(reason: 'left' | 'release_mismatch' | 'room_closed'): void;
}

/**
 * WebSocket của một phòng, tự nối lại. Server gửi lại toàn bộ phòng sau mỗi `hello`, nên không cần xin tin đã lỡ. Điện
 * thoại có thể cắt mạng mà không báo đóng, vì vậy có ping để phát hiện kết nối chết.
 */
export class RoomConnection {
  private socket: WebSocket | null = null;
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;

  constructor(private readonly ticket: EnterRoomResponse, private readonly handlers: ConnectionHandlers) {
    document.addEventListener('visibilitychange', this.onVisible);
    this.connect();
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  close(): void {
    this.stopped = true;
    document.removeEventListener('visibilitychange', this.onVisible);
    clearTimeout(this.retryTimer);
    clearTimeout(this.pingTimer);
    this.socket?.close();
    this.socket = null;
  }

  /** Vừa quay lại ứng dụng: kiểm ngay kết nối còn sống không, thay vì đợi nhịp kế tiếp. */
  private readonly onVisible = () => {
    if (document.visibilityState !== 'visible' || this.stopped) return;
    if (this.socket?.readyState === WebSocket.OPEN) this.ping();
    else if (this.socket === null) this.connect();
  };

  private connect(): void {
    clearTimeout(this.retryTimer);
    const socket = new WebSocket(`${serverUrl().replace(/^http/, 'ws')}/api/rooms/${this.ticket.code}/ws`);
    this.socket = socket;
    // Trình duyệt có thể chờ rất lâu trước khi bỏ một kết nối không mở được.
    this.expectReply();
    socket.onopen = () => this.send({ type: 'hello', token: this.ticket.token, release: RELEASE });
    socket.onmessage = ({ data }) => {
      if (this.socket !== socket) return;
      this.schedulePing();
      if (data === PONG_MESSAGE) return;
      const message = parseServerMessage(data);
      if (message === null) return;
      this.attempts = 0;
      this.handlers.onStatus('open');
      this.handlers.onMessage(message);
    };
    socket.onclose = ({ code }) => {
      if (this.socket !== socket) return;
      if (code === CLOSE_UNAUTHORIZED || code === CLOSE_LEFT || code === CLOSE_RELEASE_MISMATCH) {
        this.close();
        this.handlers.onClosed(code === CLOSE_LEFT ? 'left' : code === CLOSE_RELEASE_MISMATCH ? 'release_mismatch' : 'room_closed');
      } else this.lost();
    };
  }

  private lost(): void {
    clearTimeout(this.pingTimer);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    if (this.stopped) return;
    this.handlers.onStatus('reconnecting');
    this.retryTimer = setTimeout(() => this.connect(), Math.min(500 * 2 ** this.attempts++, MAX_DELAY_MS));
  }

  private schedulePing(): void {
    clearTimeout(this.pingTimer);
    this.pingTimer = setTimeout(() => this.ping(), PING_EVERY_MS);
  }

  private ping(): void {
    this.socket?.send(PING_MESSAGE);
    this.expectReply();
  }

  private expectReply(): void {
    clearTimeout(this.pingTimer);
    this.pingTimer = setTimeout(() => this.lost(), PONG_WITHIN_MS);
  }
}
