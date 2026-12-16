import { applyAction, createGame, legalActions, playerView, Rng, rngFromSeed, type PlayerView } from '@caravan/rules-engine';
import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, chooseAction, forecast, type BotLevel } from '../src/index.js';

const view = (seed: string): PlayerView => playerView(createGame(4, rngFromSeed(seed)).state);
const random = (seed: string) => new Rng(rngFromSeed(seed)).random;

function play(levels: readonly BotLevel[], seed: string): readonly number[] {
  let { state } = createGame(levels.length, rngFromSeed(seed));
  const dice = random(`${seed}:bot`);
  while (state.winners === null) {
    const seat = state.active;
    const action = chooseAction(playerView(state), seat, levels[seat]!, dice);
    expect(legalActions(state, seat)).toContainEqual(action);
    state = applyAction(state, seat, action).state;
    expect(state.version).toBeLessThan(200);
  }
  return state.winners;
}

describe('bot', () => {
  it.each(BOT_LEVELS)('mức %s luôn đi nước hợp lệ và đánh hết ván', (level) => {
    for (let i = 0; i < 15; i++) play([level, level, level, level].slice(0, 2 + (i % 3)), `${level}-${i}`);
  });

  it('tất định khi cùng view và cùng nguồn ngẫu nhiên', () => {
    for (const level of BOT_LEVELS) {
      const choose = () => { const v = view('same'); return chooseAction(v, v.active, level, random('x')); };
      expect(choose()).toEqual(choose());
    }
  });

  it('mức khó thắng mức dễ rõ rệt', () => {
    let hard = 0;
    const games = 120;
    for (let i = 0; i < games; i++) if (play(['hard', 'easy'], `duel-${i}`)[0] === 0) hard++;
    expect(hard / games).toBeGreaterThan(0.65);
  });

  it('dự báo: tổng thưởng kỳ vọng bằng tổng bảng thưởng', () => {
    const result = forecast(view('sum'), 200, random('sum'));
    const total = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0);
    expect(total(result.leg)).toBeCloseTo(12);
    expect(total(result.final)).toBeCloseTo(24);
  });
});
