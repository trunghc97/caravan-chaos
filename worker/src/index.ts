import { enterRoomSchema, RELEASE, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, roomCodeSchema, type ErrorCode } from '@caravan/protocol';
import type { RoomDO } from './room-do.js';

export { RoomDO } from './room-do.js';

export interface Env {
  readonly ROOM: DurableObjectNamespace<RoomDO>;
  readonly ASSETS: Fetcher;
  readonly ENTER_LIMIT: RateLimit;
  readonly TIME_SCALE: string;
}

/** App iOS và Android của Capacitor, cộng `vite dev`. Bản web do Worker phát nên cùng origin, không cần CORS. */
const ALLOWED_ORIGINS = new Set(['capacitor://localhost', 'https://localhost', 'http://localhost:5183', 'http://127.0.0.1:5183']);

const STATUS: Partial<Record<ErrorCode, number>> = { room_not_found: 404, room_full: 409, room_started: 409, release_mismatch: 409, rate_limited: 429 };
const fail = (error: ErrorCode) => Response.json({ error }, { status: STATUS[error] ?? 400 });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // Trả thẳng phản hồi nâng cấp WebSocket, không bọc lại.
    const socket = /^\/api\/rooms\/([^/]+)\/ws$/.exec(url.pathname);
    if (socket !== null) return openSocket(request, env, socket[1]!);

    const origin = request.headers.get('origin');
    const response = request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await api(request, env, url.pathname);
    const result = new Response(response.body, response);
    result.headers.set('cache-control', 'no-store');
    result.headers.set('vary', 'origin');
    if (origin !== null && ALLOWED_ORIGINS.has(origin)) {
      result.headers.set('access-control-allow-origin', origin);
      result.headers.set('access-control-allow-methods', 'GET, POST');
      result.headers.set('access-control-allow-headers', 'content-type');
      result.headers.set('access-control-max-age', '86400');
    }
    return result;
  },
} satisfies ExportedHandler<Env>;

async function api(request: Request, env: Env, path: string): Promise<Response> {
  if (path === '/api/health' && request.method === 'GET') return Response.json({ status: 'ok', release: RELEASE });
  const join = /^\/api\/rooms\/([^/]+)\/join$/.exec(path);
  if (request.method !== 'POST' || (path !== '/api/rooms' && join === null)) return Response.json({ error: 'not_found' }, { status: 404 });

  const { success } = await env.ENTER_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' });
  if (!success) return fail('rate_limited');
  const body = enterRoomSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail('bad_request');
  if (body.data.release !== RELEASE) return fail('release_mismatch');

  if (join !== null) {
    const code = roomCodeSchema.safeParse(join[1]);
    if (!code.success) return fail('room_not_found');
    const result = await room(env, code.data).join(body.data.name);
    return 'error' in result ? fail(result.error) : Response.json(result);
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const result = await room(env, code).create(code, body.data.name);
    if (result !== null) return Response.json(result, { status: 201 });
  }
  throw new Error('không tìm được mã phòng trống');
}

async function openSocket(request: Request, env: Env, rawCode: string): Promise<Response> {
  const code = roomCodeSchema.safeParse(rawCode);
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return fail('bad_request');
  if (!code.success) return fail('room_not_found');
  return room(env, code.data).fetch(request);
}

const room = (env: Env, code: string) => env.ROOM.get(env.ROOM.idFromName(code));

const newCode = () =>
  // 256 chia cho 31 ký tự lệch không đáng kể; mã chỉ để tìm phòng, quyền ngồi ghế nằm ở token 128 bit.
  [...crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH))].map((byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
