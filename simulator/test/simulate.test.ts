import { describe, expect, it } from 'vitest';
import { simulate } from '../src/index.js';

describe('simulator', () => {
  it('chạy nhiều ván không vi phạm bất biến và cho kết quả lặp lại được', () => {
    const options = { games: 60, bots: ['hard', 'normal', 'easy', 'easy'] as const, seed: 'test' };
    const report = simulate(options);
    expect(report.winShare.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(simulate(options)).toEqual(report);
  });
});
