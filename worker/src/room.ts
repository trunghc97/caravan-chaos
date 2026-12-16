import { BOT_NAMES, chooseAction } from '@caravan/bots';
import { ROOM_SEATS, type ErrorCode, type Fill, type RoomView } from '@caravan/protocol';
import {
  applyAction, createGame, IllegalActionError, playerView, rngFromWords, RULES,
  type Action, type GameEvent, type GameState,
} from '@caravan/rules-engine';

/** Người chơi giữ ghế bằng `token`; ghế bot và ghế trống không có token. */
export interface Seat {
  readonly name: string;
  readonly token: string | null;
  readonly kind: 'human' | 'bot' | 'open';
}

/** Toàn bộ dữ liệu của một phòng; lưu nguyên khối JSON trong storage của Durable Object. */
export interface RoomState {
  readonly code: string;
  readonly status: 'lobby' | 'playing' | 'finished';
  readonly fill: Fill;
  readonly seats: readonly Seat[];
  readonly game: GameState | null;
}

export class RoomError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

const OPEN_SEAT: Seat = { name: '', token: null, kind: 'open' };

export const newRoom = (code: string, name: string, token: string): RoomState => ({
  code,
  status: 'lobby',
  fill: 'normal',
  seats: Array.from({ length: ROOM_SEATS }, (_, seat) => (seat === 0 ? { name, token, kind: 'human' } : OPEN_SEAT)),
  game: null,
});

export const seatOf = (room: RoomState, token: string) => room.seats.findIndex((seat) => seat.kind === 'human' && seat.token === token);

/** Chủ phòng là người thật ngồi ghế nhỏ nhất, nên tự chuyển khi chủ cũ rời phòng. −1: không còn ai. */
export const hostOf = (room: RoomState) => room.seats.findIndex((seat) => seat.kind === 'human');

export function joinRoom(room: RoomState, name: string, token: string): RoomState {
  if (room.status !== 'lobby') throw new RoomError('room_started');
  const seat = room.seats.findIndex((entry) => entry.kind === 'open');
  if (seat === -1) throw new RoomError('room_full');
  return { ...room, seats: room.seats.with(seat, { name, token, kind: 'human' }) };
}

export function setFill(room: RoomState, seat: number, fill: Fill): RoomState {
  if (seat !== hostOf(room)) throw new RoomError('not_host');
  if (room.status !== 'lobby') throw new RoomError('room_started');
  return { ...room, fill };
}

/** Rời phòng: ở sảnh thì trả ghế; đang có ván thì bot cầm tiếp để ván không dừng. */
export function leaveRoom(room: RoomState, seat: number): RoomState {
  return { ...room, seats: room.seats.with(seat, room.status === 'lobby' ? OPEN_SEAT : { ...room.seats[seat]!, token: null, kind: 'bot' }) };
}

export interface Change {
  readonly room: RoomState;
  readonly events: readonly GameEvent[];
}

/** Bắt đầu ván đầu hoặc ván mới. Bot lấp ghế trống nếu phòng cho phép; ghế còn trống bị bỏ, các ghế dồn lại. */
export function startGame(room: RoomState, seat: number, entropy: readonly [number, number, number, number]): Change {
  if (seat !== hostOf(room)) throw new RoomError('not_host');
  if (room.status === 'playing') throw new RoomError('room_started');
  const names = BOT_NAMES.filter((name) => !room.seats.some((entry) => entry.name === name));
  const seats = room.seats
    .map((entry): Seat => (entry.kind === 'open' && room.fill !== 'none' ? { name: names.shift() ?? 'Bot', token: null, kind: 'bot' } : entry))
    .filter((entry) => entry.kind !== 'open');
  if (seats.length < RULES.minPlayers) throw new RoomError('need_players');
  const { state, events } = createGame(seats.length, rngFromWords(entropy));
  return { room: { ...room, status: 'playing', seats, game: state }, events };
}

export function act(room: RoomState, seat: number, version: number, action: Action): Change {
  if (room.game === null) throw new RoomError('bad_request');
  if (room.game.version !== version) throw new RoomError('stale_action');
  try {
    const { state, events } = applyAction(room.game, seat, action);
    return { room: { ...room, game: state, status: state.winners === null ? 'playing' : 'finished' }, events };
  } catch (error) {
    if (error instanceof IllegalActionError) throw new RoomError(error.reason);
    throw error;
  }
}

/** Bot đi thay người đang giữ lượt: ghế bot, hoặc người hết giờ. */
export function botAct(room: RoomState, random: () => number): Change {
  const game = room.game!;
  const level = room.fill === 'none' ? 'normal' : room.fill;
  return act(room, game.active, game.version, chooseAction(playerView(game), game.active, level, random));
}

export function roomView(room: RoomState, you: number, connected: (token: string) => boolean, turnMsLeft: number | null): RoomView {
  return {
    code: room.code,
    status: room.status,
    fill: room.fill,
    host: hostOf(room),
    you,
    // Không gửi token của ghế nào xuống client.
    seats: room.seats.map(({ name, kind, token }) => ({ name, kind, connected: token !== null && connected(token) })),
    game: room.game === null ? null : playerView(room.game),
    turnMsLeft,
  };
}
