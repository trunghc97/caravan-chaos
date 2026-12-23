import { applyAction, createGame, legalActions, playerView, Rng, rngFromSeed } from '@caravan/rules-engine';
import { beforeEach, describe as suite, expect, it, vi as mock } from 'vitest';
import { describe } from '../src/describe.js';
import { RULEBOOK } from '../src/rulebook.js';
import { savedGame, SoloMatch } from '../src/solo-match.svelte.js';
import { Stage } from '../src/stage.svelte.js';
import en from '../src/strings/en.json';
import vi from '../src/strings/vi.json';

beforeEach(() => {
  const data = new Map<string, string>();
  mock.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) });
});

suite('client', () => {
  it('hai ngôn ngữ có cùng khóa, cùng tham số và cùng các mục sách luật', () => {
    expect(Object.keys(en)).toEqual(Object.keys(vi));
    const params = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(vi) as (keyof typeof vi)[]) expect([key, params(en[key])]).toEqual([key, params(vi[key])]);
    expect(RULEBOOK.en.map((section) => section.lines.length)).toEqual(RULEBOOK.vi.map((section) => section.lines.length));
  });

  it('chơi trọn ván solo, lưu khi đang dở và xóa khi xong; mọi sự kiện đều kể lại được', async () => {
    const match = SoloMatch.start({ opponents: 3, level: 'normal' }, { seed: 'solo', speed: 0 });
    expect(savedGame()?.state.day).toBe(1);
    for (let turn = 0; turn < 200 && match.stage.view.winners === null; turn++) {
      await mock.waitFor(() => expect(!match.stage.playing && (match.stage.view.winners !== null || match.stage.view.active === match.you)).toBe(true));
      const action = legalActions(match.stage.view, match.you)[0];
      if (action !== undefined) match.act(action);
    }
    await match.stage.idle();
    expect(match.stage.view.winners).not.toBeNull();
    expect(savedGame()).toBeNull();
    for (const { event } of match.stage.log) expect(describe(event, (seat) => `Ghế ${seat}`)).not.toMatch(/[{}]|undefined/);
  });

  it('gợi ý luôn là nước hợp lệ, hỏi lại vẫn vậy và không làm đổi ván', async () => {
    const match = SoloMatch.start({ opponents: 2, level: 'easy' }, { seed: 'hint', speed: 0 });
    await mock.waitFor(() => expect(!match.stage.playing && match.stage.view.active === match.you).toBe(true));
    const before = savedGame();
    const hint = match.suggest();
    expect(legalActions(match.stage.view, match.you)).toContainEqual(hint);
    expect(match.suggest()).toEqual(hint);
    expect(savedGame()).toEqual(before);
  });

  it('bỏ qua phần diễn thì tới ngay trạng thái thật, nhưng vẫn dừng ở lúc trả hợp đồng', async () => {
    let { state } = createGame(2, rngFromSeed('skip'));
    const stage = new Stage(playerView(state), -1, 1);
    for (const caravan of state.bag) {
      const step = applyAction(state, state.active, { type: 'draw_wind', caravan });
      state = step.state;
      stage.push(playerView(state), step.events);
      stage.skip();
      if (step.events.some((event) => event.type === 'leg_settled')) {
        await mock.waitFor(() => expect(stage.toast?.event.type).toBe('leg_settled'));
        expect(stage.playing).toBe(true);
        stage.dismiss();
        await mock.waitFor(() => expect(stage.toast?.event.type).toBe('day_started'));
        stage.skip();
      }
      await mock.waitFor(() => expect(stage.playing).toBe(false));
      expect(stage.view).toEqual(playerView(state));
      expect(stage.spaces).toEqual(state.spaces);
    }
    expect(state.day).toBe(2);
    stage.dispose();
  });

  it('sân khấu kết thúc đúng ở trạng thái thật sau mỗi lần diễn', async () => {
    let { state } = createGame(3, rngFromSeed('stage'));
    const stage = new Stage(playerView(state), 0, 0);
    const random = new Rng(rngFromSeed('x'));
    while (state.winners === null) {
      const actions = legalActions(state, state.active);
      const step = applyAction(state, state.active, actions[random.int(actions.length)]!);
      state = step.state;
      stage.push(playerView(state), step.events);
      await stage.idle();
      expect(stage.spaces).toEqual(state.spaces);
      expect(stage.view).toEqual(playerView(state));
    }
  });
});
