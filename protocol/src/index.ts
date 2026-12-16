import { CARAVANS, RULES, type Action, type GameEvent, type PlayerView } from '@caravan/rules-engine';
import { z } from 'zod';

/**
 * Số phát hành. Client và server khác số thì không chơi được với nhau. Tăng khi đổi luật, bot, hay bất kỳ thông điệp
 * nào dưới đây (AGENTS.md, mục Phát hành).
 */
export const RELEASE = '1.0';

export const ROOM_SEATS = RULES.maxPlayers;
export const NAME_MAX = 16;
/** Bỏ ký tự dễ nhầm (0/O, 1/I/L) vì mã được đọc cho nhau nghe. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 5;

/** Cloudflare tự trả PONG mà không đánh thức phòng đang ngủ. */
export const PING_MESSAGE = 'ping';
export const PONG_MESSAGE = 'pong';

/** Mã đóng WebSocket mà client không nên tự nối lại. */
export const CLOSE_UNAUTHORIZED = 4401;
export const CLOSE_LEFT = 4403;
export const CLOSE_RELEASE_MISMATCH = 4409;

export const nameSchema = z.string().transform((name) => name.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim()).pipe(z.string().min(1).max(NAME_MAX));
export const roomCodeSchema = z.string().toUpperCase().regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`));
/** `none`: không có bot, ghế trống bị bỏ qua khi bắt đầu. */
export const fillSchema = z.enum(['none', 'easy', 'normal', 'hard']);
export type Fill = z.infer<typeof fillSchema>;

const caravan = z.enum(CARAVANS);
export const actionSchema: z.ZodType<Action> = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('draw_wind'), caravan }),
  z.strictObject({ type: z.literal('leg_contract'), caravan }),
  z.strictObject({ type: z.literal('final_contract'), caravan }),
  z.strictObject({ type: z.literal('route_mark'), space: z.int().min(0).max(RULES.finish), mark: z.enum(['oasis', 'mirage']) }),
]);

/** POST /api/rooms và POST /api/rooms/:code/join */
export const enterRoomSchema = z.strictObject({ name: nameSchema, release: z.string().max(16) });
export interface EnterRoomResponse {
  readonly code: string;
  /** Chìa khóa của ghế. Chỉ gửi trong thân tin `hello`, không đưa vào URL. */
  readonly token: string;
}

export const clientMessageSchema = z.discriminatedUnion('type', [
  /** Tin đầu tiên sau khi mở WebSocket. */
  z.strictObject({ type: z.literal('hello'), token: z.string().max(64), release: z.string().max(16) }),
  z.strictObject({ type: z.literal('fill'), fill: fillSchema }),
  /** Chủ phòng bắt đầu ván đầu, hoặc ván mới khi ván trước đã xong. */
  z.strictObject({ type: z.literal('start') }),
  /** `version` là `view.version` mà người chơi đang nhìn; lệch thì server bỏ qua hành động. */
  z.strictObject({ type: z.literal('action'), version: z.int().min(0), action: actionSchema }),
  z.strictObject({ type: z.literal('leave') }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

export type SeatKind = 'human' | 'bot' | 'open';
export interface SeatView {
  readonly name: string;
  readonly kind: SeatKind;
  readonly connected: boolean;
}

export interface RoomView {
  readonly code: string;
  readonly status: 'lobby' | 'playing' | 'finished';
  readonly fill: Fill;
  readonly host: number;
  /** Ghế của người nhận tin. */
  readonly you: number;
  readonly seats: readonly SeatView[];
  readonly game: PlayerView | null;
  /** Thời gian còn lại của lượt này (mili giây); `null` khi không đếm giờ. */
  readonly turnMsLeft: number | null;
}

export const ERROR_CODES = [
  'room_not_found', 'room_full', 'room_started', 'release_mismatch', 'rate_limited', 'bad_request',
  'not_host', 'need_players', 'stale_action', 'not_your_turn', 'illegal_action', 'game_over',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Server là nguồn tin cậy và đã kiểm release, nên client chỉ kiểm khung ngoài của tin. */
export type ServerMessage =
  | { readonly type: 'room'; readonly room: RoomView; readonly events: readonly GameEvent[] }
  | { readonly type: 'error'; readonly code: ErrorCode };

export function parseServerMessage(raw: unknown): ServerMessage | null {
  if (typeof raw !== 'string') return null;
  try {
    const message = JSON.parse(raw) as ServerMessage;
    return message?.type === 'room' || message?.type === 'error' ? message : null;
  } catch {
    return null;
  }
}
