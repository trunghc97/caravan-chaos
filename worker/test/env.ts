import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RELEASE, type ClientMessage, type EnterRoomResponse, type RoomView, type ServerMessage } from '@caravan/protocol';
import type { GameEvent } from '@caravan/rules-engine';
import { afterAll, beforeAll } from 'vitest';

/** Gốc của Worker, ví dụ `http://127.0.0.1:54321`. */
export let root: string;

const freePort = () => new Promise<number>((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    server.close(() => (typeof address === 'object' && address !== null ? resolve(address.port) : reject(new Error('không có cổng'))));
  });
});

/** Chạy Worker thật trong workerd (cùng runtime với Cloudflare) cho cả file test, dữ liệu riêng, tắt khi xong. */
export function startWorker(vars: Record<string, string> = {}): void {
  const stateDir = mkdtempSync(join(tmpdir(), 'caravan-worker-'));
  let wrangler: ChildProcess;

  beforeAll(async () => {
    const dir = fileURLToPath(new URL('..', import.meta.url));
    // wrangler đòi thư mục assets phải có sẵn; test không cần client đã build.
    mkdirSync(join(dir, '../client/dist'), { recursive: true });
    const port = await freePort();
    let output = '';
    wrangler = spawn(join(dir, 'node_modules/.bin/wrangler'), [
      'dev', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(await freePort()), '--persist-to', stateDir,
      '--show-interactive-dev-session=false', ...Object.entries(vars).flatMap(([name, value]) => ['--var', `${name}:${value}`]),
    ], { cwd: dir, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const stream of [wrangler.stdout, wrangler.stderr]) stream?.on('data', (chunk) => (output += String(chunk)));
    root = `http://127.0.0.1:${port}`;
    const deadline = Date.now() + 60_000;
    while (!(await fetch(`${root}/api/health`).then((response) => response.ok, () => false))) {
      if (wrangler.exitCode !== null || Date.now() > deadline) throw new Error(`wrangler dev không chạy được:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }, 70_000);

  afterAll(async () => {
    const exited = new Promise((resolve) => wrangler.once('exit', resolve));
    wrangler.kill('SIGTERM');
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5_000))]);
    rmSync(stateDir, { recursive: true, force: true });
  });
}

export async function post(path: string, body: unknown): Promise<{ status: number; body: EnterRoomResponse & { error?: string } }> {
  const response = await fetch(root + path, { method: 'POST', body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() as EnterRoomResponse & { error?: string } };
}

export const createRoom = async (name = 'An') => (await post('/api/rooms', { name, release: RELEASE })).body;
export const joinRoom = async (code: string, name: string) => (await post(`/api/rooms/${code}/join`, { name, release: RELEASE })).body;

/** Một người chơi nối vào phòng; giữ tin phòng mới nhất và mọi sự kiện đã nhận. */
export class Client {
  room: RoomView | null = null;
  readonly raw: string[] = [];
  readonly events: GameEvent[] = [];
  readonly errors: string[] = [];
  closeCode: number | null = null;
  private readonly socket: WebSocket;
  private readonly waiters = new Set<() => void>();

  constructor({ code, token }: EnterRoomResponse, release = RELEASE) {
    this.socket = new WebSocket(`${root.replace('http', 'ws')}/api/rooms/${code}/ws`);
    this.socket.addEventListener('open', () => this.send({ type: 'hello', token, release }));
    this.socket.addEventListener('message', (event) => {
      this.raw.push(String(event.data));
      const message = JSON.parse(String(event.data)) as ServerMessage;
      if (message.type === 'error') this.errors.push(message.code);
      else {
        this.room = message.room;
        this.events.push(...message.events);
      }
      this.wake();
    });
    this.socket.addEventListener('close', (event) => {
      this.closeCode = event.code;
      this.wake();
    });
  }

  private wake(): void {
    for (const waiter of this.waiters) waiter();
  }

  send(message: ClientMessage | object): void {
    this.socket.send(JSON.stringify(message));
  }

  close(): void {
    this.socket.close();
  }

  /** Chờ tới khi `check` đúng. */
  until(check: (client: this) => boolean, ms = 10_000): Promise<void> {
    return new Promise((resolve, reject) => {
      const done = () => {
        if (!check(this)) return;
        this.waiters.delete(done);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        this.waiters.delete(done);
        reject(new Error(`hết giờ chờ; phòng: ${JSON.stringify(this.room)?.slice(0, 600)}; lỗi: ${this.errors.join()}; đóng: ${this.closeCode}`));
      }, ms);
      this.waiters.add(done);
      done();
    });
  }
}
