import { RELEASE, type EnterRoomResponse, type ErrorCode } from '@caravan/protocol';

/**
 * Địa chỉ server: `VITE_SERVER_URL` nếu có (app iOS/Android, client/.env.native); `vite dev` gọi Worker local ở cổng
 * 8788; bản web do Worker phát thì gọi chính nó.
 */
export function serverUrl(): string {
  const configured = import.meta.env['VITE_SERVER_URL'] as string | undefined;
  if (configured) return configured.replace(/\/+$/, '');
  return import.meta.env.DEV ? `http://${location.hostname}:8788` : location.origin;
}

export type EnterError = ErrorCode | 'network';

/** Tạo phòng (`code` là `null`) hoặc vào phòng có sẵn. */
export async function enterRoom(name: string, code: string | null): Promise<EnterRoomResponse | { error: EnterError }> {
  try {
    const path = code === null ? '/api/rooms' : `/api/rooms/${encodeURIComponent(code)}/join`;
    const response = await fetch(serverUrl() + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, release: RELEASE }),
      signal: AbortSignal.timeout(10_000),
    });
    return await response.json() as EnterRoomResponse | { error: ErrorCode };
  } catch {
    return { error: 'network' };
  }
}
