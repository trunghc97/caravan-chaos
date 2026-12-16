import { CLOSE_LEFT, CLOSE_RELEASE_MISMATCH, CLOSE_UNAUTHORIZED, RELEASE } from '@caravan/protocol';
import { legalActions } from '@caravan/rules-engine';
import { describe, expect, it } from 'vitest';
import { Client, createRoom, joinRoom, post, root, startWorker } from './env.js';

// Mọi thời gian chờ nhanh gấp 50: bot 30 ms, lượt người 900 ms, người rớt mạng 160 ms.
startWorker({ TIME_SCALE: '0.02' });

describe('phòng online', () => {
  it('HTTP: kiểm đầu vào, release, mã phòng và CORS của app', async () => {
    expect((await post('/api/rooms', { name: '  ', release: RELEASE })).status).toBe(400);
    expect(await post('/api/rooms', { name: 'An', release: '0.0' })).toMatchObject({ status: 409, body: { error: 'release_mismatch' } });
    expect(await post('/api/rooms/ZZZZZ/join', { name: 'An', release: RELEASE })).toMatchObject({ status: 404, body: { error: 'room_not_found' } });
    expect((await fetch(`${root}/api/nope`)).status).toBe(404);
    const health = (origin: string) => fetch(`${root}/api/health`, { headers: { origin } });
    expect((await health('capacitor://localhost')).headers.get('access-control-allow-origin')).toBe('capacitor://localhost');
    expect((await health('https://evil.example')).headers.get('access-control-allow-origin')).toBeNull();
  });

  it('chơi trọn ván: một người, ba bot; không lộ RNG hay token', async () => {
    const ticket = await createRoom();
    const an = new Client(ticket);
    await an.until(({ room }) => room?.status === 'lobby');
    an.send({ type: 'fill', fill: 'hard' });
    await an.until(({ room }) => room?.fill === 'hard');
    an.send({ type: 'start' });
    let played = -1;
    while (an.room?.status !== 'finished') {
      await an.until(({ room }) => room?.status === 'finished' || (room?.status === 'playing' && room.game!.active === room.you && room.game!.version !== played));
      const { game, you } = an.room!;
      if (an.room!.status === 'finished') break;
      played = game!.version;
      an.send({ type: 'action', version: played, action: legalActions(game!, you)[0]! });
    }
    expect(an.errors).toEqual([]);
    expect(an.room!.seats.map((seat) => seat.kind)).toEqual(['human', 'bot', 'bot', 'bot']);
    expect(an.events.at(-1)).toEqual({ type: 'game_over', winners: an.room!.game!.winners });
    expect(an.raw.join()).not.toMatch(/"rng"|"token"/);
    expect(an.raw.join()).not.toContain(ticket.token);

    an.send({ type: 'start' });
    await an.until(({ room }) => room?.status === 'playing');
    an.close();
  }, 30_000);

  it('hai người, không bot: quyền chủ phòng, lượt, hành động trễ và sai luật', async () => {
    const host = await createRoom();
    const an = new Client(host);
    await an.until(({ room }) => room !== null);
    an.send({ type: 'fill', fill: 'none' });
    an.send({ type: 'start' });
    await an.until(({ errors }) => errors.includes('need_players'));

    const guest = await joinRoom(host.code, 'Bình');
    const binh = new Client(guest);
    await an.until(({ room }) => room!.seats[1]!.connected);
    binh.send({ type: 'start' });
    await binh.until(({ errors }) => errors.includes('not_host'));
    an.send({ type: 'start' });
    await Promise.all([an, binh].map((client) => client.until(({ room }) => room?.status === 'playing')));
    expect(an.room!.seats).toHaveLength(2);
    expect(await post(`/api/rooms/${host.code}/join`, { name: 'Chi', release: RELEASE })).toMatchObject({ status: 409, body: { error: 'room_started' } });

    const [active, waiting] = an.room!.game!.active === 0 ? [an, binh] : [binh, an];
    waiting.send({ type: 'action', version: 0, action: { type: 'draw_wind', caravan: 'onyx' } });
    await waiting.until(({ errors }) => errors.includes('not_your_turn'));
    active.send({ type: 'action', version: 0, action: { type: 'route_mark', space: 15, mark: 'oasis' } });
    await active.until(({ errors }) => errors.includes('illegal_action'));
    active.send({ type: 'action', version: 0, action: { type: 'draw_wind', caravan: 'onyx', steps: 3 } });
    await active.until(({ errors }) => errors.includes('bad_request'));
    const move = { type: 'action', version: 0, action: { type: 'leg_contract', caravan: 'onyx' } };
    active.send(move);
    active.send(move);
    await active.until(({ errors }) => errors.includes('stale_action'));
    await waiting.until(({ room }) => room!.game!.version >= 1);
    expect(waiting.room!.game!.players[active.room!.you]!.legContracts).toEqual(['onyx']);
  }, 20_000);

  it('hết giờ hoặc rớt mạng thì bot đi thay; nối lại thấy ván hiện tại; rời phòng thì bot cầm ghế', async () => {
    const host = await createRoom();
    const guest = await joinRoom(host.code, 'Bình');
    const an = new Client(host);
    const binh = new Client(guest);
    await an.until(({ room }) => room?.seats[1]!.connected === true);
    an.send({ type: 'fill', fill: 'none' });
    an.send({ type: 'start' });
    await an.until(({ room }) => room?.status === 'playing');
    await an.until(({ room }) => room!.game!.version >= 1);

    binh.close();
    await an.until(({ room }) => !room!.seats[1]!.connected);
    const version = an.room!.game!.version;
    await an.until(({ room }) => room!.game!.version >= version + 2);

    const back = new Client(guest);
    await back.until(({ room }) => room?.status === 'playing');
    expect(back.room!.you).toBe(1);
    expect(back.room!.game!.version).toBeGreaterThan(version);

    an.send({ type: 'leave' });
    await an.until(({ closeCode }) => closeCode === CLOSE_LEFT);
    await back.until(({ room }) => room!.seats[0]!.kind === 'bot');
    expect(back.room!.host).toBe(1);

    back.send({ type: 'leave' });
    await back.until(({ closeCode }) => closeCode !== null);
    expect((await post(`/api/rooms/${host.code}/join`, { name: 'Chi', release: RELEASE })).status).toBe(404);
  }, 30_000);

  it('đóng kết nối sai token hoặc khác release', async () => {
    const ticket = await createRoom();
    const stranger = new Client({ ...ticket, token: 'sai' });
    await stranger.until(({ closeCode }) => closeCode === CLOSE_UNAUTHORIZED);
    expect(stranger.raw).toEqual([]);
    const old = new Client(ticket, '0.9');
    await old.until(({ closeCode }) => closeCode === CLOSE_RELEASE_MISMATCH);
  });

  it('phòng đầy và giới hạn tạo phòng', async () => {
    const { code } = await createRoom();
    for (const name of ['B', 'C', 'D']) expect((await joinRoom(code, name)).code).toBe(code);
    expect(await post(`/api/rooms/${code}/join`, { name: 'E', release: RELEASE })).toMatchObject({ status: 409, body: { error: 'room_full' } });
    let status = 0;
    for (let i = 0; i < 30 && status !== 429; i++) status = (await post('/api/rooms', { name: 'X', release: RELEASE })).status;
    expect(status).toBe(429);
  });
});
