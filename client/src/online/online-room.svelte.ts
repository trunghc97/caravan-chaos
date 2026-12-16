import type { EnterRoomResponse, ErrorCode, Fill, RoomView, SeatView } from '@caravan/protocol';
import type { Action } from '@caravan/rules-engine';
import type { Match } from '../match.js';
import { Stage } from '../stage.svelte.js';
import { load, store } from '../storage.js';
import { RoomConnection } from './connection.js';

export const savedTicket = () => load<EnterRoomResponse>('room');

export type ClosedReason = 'left' | 'release_mismatch' | 'room_closed';

/** Một phòng online: sảnh, ván đang chơi, và ván mới sau đó. */
export class OnlineRoom implements Match {
  room = $state.raw<RoomView | null>(null);
  stage: Stage = $state.raw()!;
  connected = $state(false);
  /** Lỗi gần nhất mà người chơi cần biết. */
  error = $state<ErrorCode | null>(null);
  turnEndsAt = $state<number | null>(null);
  private readonly connection: RoomConnection;

  constructor(readonly ticket: EnterRoomResponse, onClosed: (reason: ClosedReason) => void) {
    store('room', ticket);
    this.connection = new RoomConnection(ticket, {
      onStatus: (status) => (this.connected = status === 'open'),
      onClosed: (reason) => {
        store('room', null);
        onClosed(reason);
      },
      onMessage: (message) => {
        if (message.type === 'room') this.update(message.room, message.events);
        // Gửi trùng hay gửi trễ một nhịp: màn hình đã đúng, không cần báo.
        else if (message.code !== 'stale_action' && message.code !== 'not_your_turn') this.error = message.code;
      },
    });
  }

  get code(): string {
    return this.ticket.code;
  }

  get you(): number {
    return this.room?.you ?? 0;
  }

  get seats(): readonly SeatView[] {
    return this.room?.seats ?? [];
  }

  private update(room: RoomView, events: Parameters<Stage['push']>[1]): void {
    const previous = this.room?.game;
    this.room = room;
    this.error = null;
    this.turnEndsAt = room.turnMsLeft === null ? null : Date.now() + room.turnMsLeft;
    if (room.game === null) return;
    // Ván mới, hoặc vừa mở lại ứng dụng: dựng sân khấu mới.
    if (!previous || events.some((event) => event.type === 'game_started')) {
      this.stage?.dispose();
      this.stage = new Stage(room.game, room.you);
    }
    if (events.length > 0 || room.game.version !== previous?.version) this.stage.push(room.game, events);
  }

  act(action: Action): void {
    if (this.stage.playing || this.room?.game?.active !== this.you) return;
    this.connection.send({ type: 'action', version: this.stage.view.version, action });
  }

  setFill(fill: Fill): void {
    this.connection.send({ type: 'fill', fill });
  }

  start(): void {
    this.connection.send({ type: 'start' });
  }

  /** Bỏ ghế; server đóng kết nối, `onClosed('left')` được gọi. */
  leave(): void {
    this.connection.send({ type: 'leave' });
  }

  /** Đóng màn hình nhưng giữ ghế để quay lại. */
  dispose(): void {
    this.stage?.dispose();
    this.connection.close();
  }
}
