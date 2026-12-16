import { describe, expect, it } from 'vitest';
import {
  applyAction, CARAVANS, createGame, IllegalActionError, legalActions, moveChain, playerView, Rng, rngFromSeed, rngFromWords, RULES, standings,
  type Action, type CaravanId, type GameState,
} from '../src/index.js';

const board = (stacks: Record<number, CaravanId[]>): CaravanId[][] => Array.from({ length: RULES.trackSize }, (_, space) => [...(stacks[space] ?? [])]);
const game = (seed = 'test', players = 4) => createGame(players, rngFromSeed(seed)).state;
const code = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return (error as IllegalActionError).reason;
  }
  return null;
};

describe('di chuyển', () => {
  it('kéo theo mọi đoàn nằm trên, đoàn dưới ở lại', () => {
    const spaces = board({ 2: ['saffron', 'manta', 'onyx'] });
    expect(moveChain(spaces, [], 'manta', 3)).toEqual({ from: 2, to: 5, moved: ['manta', 'onyx'], mark: null });
    expect(spaces[2]).toEqual(['saffron']);
    expect(spaces[5]).toEqual(['manta', 'onyx']);
    expect(standings(spaces).map((entry) => entry.caravan)).toEqual(['onyx', 'manta', 'saffron']);
  });

  it('nhóm mới tới nằm trên chồng có sẵn', () => {
    const spaces = board({ 2: ['saffron'], 4: ['glassback', 'manta'] });
    moveChain(spaces, [], 'saffron', 2);
    expect(spaces[4]).toEqual(['glassback', 'manta', 'saffron']);
  });

  it('ốc đảo +1, ảo ảnh −1, và dấu không nối chuỗi', () => {
    const oasis = { space: 3, type: 'oasis', owner: null } as const;
    expect(moveChain(board({ 1: ['saffron'] }), [oasis, { space: 4, type: 'oasis', owner: 0 }], 'saffron', 2)).toMatchObject({ to: 4, mark: 'oasis' });
    expect(moveChain(board({ 1: ['saffron'] }), [{ ...oasis, type: 'mirage' }], 'saffron', 2)).toMatchObject({ to: 2, mark: 'mirage' });
  });

  it('ảo ảnh đưa về ô vừa rời thì nhóm nằm trên đoàn còn ở đó', () => {
    const spaces = board({ 5: ['saffron', 'onyx', 'manta'] });
    moveChain(spaces, [{ space: 6, type: 'mirage', owner: null }], 'onyx', 1);
    expect(spaces[5]).toEqual(['saffron', 'onyx', 'manta']);
  });

  it('không vượt quá đích', () => {
    expect(moveChain(board({ 14: ['saffron'] }), [], 'saffron', 3).to).toBe(RULES.finish);
    expect(moveChain(board({ 13: ['saffron'] }), [{ space: 14, type: 'oasis', owner: null }], 'saffron', 1).to).toBe(RULES.finish);
  });
});

describe('ván chơi', () => {
  it('mở ván đúng luật', () => {
    const { state, events } = createGame(4, rngFromSeed('a'));
    expect([...state.spaces[0]!].sort()).toEqual([...CARAVANS].sort());
    expect([...state.order].sort()).toEqual([0, 1, 2, 3]);
    expect(state.players.every((player) => player.coins === RULES.startingCoins)).toBe(true);
    expect(state.marks).toEqual([{ space: 1, type: state.dayEvent.mark, owner: null }]);
    expect(events.map((event) => event.type)).toEqual(['game_started', 'day_started']);
    expect(() => createGame(1, rngFromSeed('a'))).toThrow(RangeError);
    expect(() => createGame(5, rngFromSeed('a'))).toThrow(RangeError);
  });

  it('cùng seed và cùng nước đi cho cùng kết quả', () => {
    const run = () => {
      let state = game('replay');
      const pick = new Rng(rngFromSeed('moves'));
      while (state.winners === null) {
        const actions = legalActions(state, state.active);
        state = applyAction(state, state.active, actions[pick.int(actions.length)]!).state;
      }
      return state;
    };
    expect(run()).toEqual(run());
  });

  it('PlayerView không lộ RNG', () => {
    expect(playerView(game())).not.toHaveProperty('rng');
  });

  it('chuyển lượt sau mỗi hành động, không sửa state cũ', () => {
    const before = game();
    const frozen = structuredClone(before);
    const { state } = applyAction(before, before.active, { type: 'leg_contract', caravan: 'onyx' });
    expect(before).toEqual(frozen);
    expect(state.active).toBe(before.order[1]);
    expect(state.version).toBe(1);
    expect(state.players[before.active]).toMatchObject({ coins: RULES.startingCoins - RULES.leg.cost, legContracts: ['onyx'] });
  });

  it('từ chối hành động sai', () => {
    const state = game();
    const other = state.order[1]!;
    expect(code(() => applyAction(state, other, { type: 'draw_wind', caravan: 'onyx' }))).toBe('not_your_turn');
    const mark = (space: number): Action => ({ type: 'route_mark', space, mark: 'oasis' });
    for (const space of [0, 1, 15, 99, 2.5]) expect(code(() => applyAction(state, state.active, mark(space)))).toBe('illegal_action');
    const seat = state.active;
    const held: GameState = {
      ...state,
      bag: ['onyx'],
      players: state.players.map((player) => ({ ...player, legContracts: ['manta', 'onyx'], finalContracts: ['manta'], marksUsed: 1 })),
    };
    expect(code(() => applyAction(held, seat, { type: 'draw_wind', caravan: 'manta' }))).toBe('illegal_action');
    expect(code(() => applyAction(held, seat, { type: 'leg_contract', caravan: 'saffron' }))).toBe('illegal_action');
    expect(code(() => applyAction(held, seat, { type: 'final_contract', caravan: 'manta' }))).toBe('illegal_action');
    expect(code(() => applyAction(held, seat, mark(7)))).toBe('illegal_action');
    const poor: GameState = { ...state, players: state.players.map((player) => ({ ...player, coins: 0 })) };
    expect(code(() => applyAction(poor, seat, { type: 'final_contract', caravan: 'manta' }))).toBe('illegal_action');
  });

  it('hết ngày: trả hợp đồng chặng 8/4, xóa dấu, mở ngày mới, giữ hợp đồng chung cuộc', () => {
    const state = game();
    const seat = state.active;
    const ready: GameState = {
      ...state,
      spaces: board({ 1: ['onyx', 'manta'], 3: ['brasswing'], 4: ['saffron'], 8: ['glassback'] }),
      bag: ['onyx'],
      marks: [{ space: 12, type: 'oasis', owner: seat }],
      players: state.players.map((player, index) => (index === seat ? { ...player, legContracts: ['glassback', 'saffron'], finalContracts: ['onyx'], marksUsed: 1 } : { ...player, legContracts: ['brasswing'] })),
    };
    const { state: next, events } = applyAction(ready, seat, { type: 'draw_wind', caravan: 'onyx' });
    const settled = events.find((event) => event.type === 'leg_settled');
    const second = standings(next.spaces)[1]!.caravan;
    expect(settled).toMatchObject({ day: 1 });
    expect(next.players[seat]!.coins).toBe(RULES.startingCoins + 8 + (second === 'saffron' ? 4 : 0));
    expect(next).toMatchObject({ day: 2, bag: [...CARAVANS], winners: null });
    expect(next.players[seat]).toMatchObject({ legContracts: [], finalContracts: ['onyx'], marksUsed: 0 });
    expect(next.marks).toHaveLength(1);
    expect(next.marks[0]!.owner).toBeNull();
  });

  it('có đoàn tới đích: trả cả hai loại hợp đồng rồi chốt người thắng, hòa thì cùng thắng', () => {
    const state = game();
    const seat = state.active;
    const ready: GameState = {
      ...state,
      spaces: board({ 14: ['onyx'], 12: ['manta'], 9: ['saffron'], 3: ['brasswing', 'glassback'] }),
      bag: ['onyx', 'manta'],
      marks: [],
      players: state.players.map((player, index) => ({ ...player, coins: 10, legContracts: index === seat ? ['onyx'] : [], finalContracts: index === seat ? ['onyx', 'manta', 'saffron'] : [] })),
    };
    const { state: over, events } = applyAction(ready, seat, { type: 'draw_wind', caravan: 'onyx' });
    expect(over.players[seat]!.coins).toBe(10 + 8 + 14 + 7 + 3);
    expect(over.winners).toEqual([seat]);
    expect(events.map((event) => event.type)).toEqual(['wind', 'leg_settled', 'final_settled', 'game_over']);
    expect(legalActions(over, seat)).toEqual([]);
    expect(code(() => applyAction(over, seat, { type: 'draw_wind', caravan: 'manta' }))).toBe('game_over');

    const tied = applyAction({ ...ready, players: state.players }, seat, { type: 'draw_wind', caravan: 'onyx' }).state;
    expect(tied.winners).toEqual([0, 1, 2, 3]);
  });

  it('đổ gió ra 1, 2, 3 đều nhau', () => {
    const random = new Rng(rngFromWords([1, 2, 3, 4]));
    const counts = [0, 0, 0];
    for (let i = 0; i < 30_000; i++) counts[random.int(3)]!++;
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(400);
  });
});
