import { chooseAction, type BotLevel } from '@caravan/bots';
import { applyAction, CARAVANS, createGame, legalActions, playerView, Rng, RULES, rngFromSeed, type GameState } from '@caravan/rules-engine';

/** Ném lỗi nếu trạng thái vi phạm bất biến của luật. */
export function checkInvariants(state: GameState): void {
  const fail = (what: string): never => {
    throw new Error(`vi phạm bất biến ở nước ${state.version}: ${what}`);
  };
  if ([...state.spaces.flat()].sort().join() !== [...CARAVANS].sort().join()) fail('thiếu hoặc thừa đoàn trên bàn');
  if (new Set(state.bag).size !== state.bag.length || (state.winners === null && state.bag.length === 0)) fail('túi gió sai');
  if (new Set(state.marks.map((mark) => mark.space)).size !== state.marks.length) fail('hai dấu cùng một ô');
  if (state.marks.some((mark) => mark.space <= 0 || mark.space >= RULES.finish)) fail('dấu nằm ngoài ô cho phép');
  for (const player of state.players) {
    if (!Number.isInteger(player.coins) || player.coins < 0) fail('số dinar sai');
    if (player.legContracts.length > RULES.leg.max || new Set(player.legContracts).size !== player.legContracts.length) fail('hợp đồng chặng sai');
    if (player.finalContracts.length > RULES.final.max || new Set(player.finalContracts).size !== player.finalContracts.length) fail('hợp đồng chung cuộc sai');
    if (player.marksUsed > RULES.marksPerDay) fail('đặt quá số dấu');
  }
  if (state.winners === null && legalActions(state, state.active).length === 0) fail('người giữ lượt không có nước đi');
}

export interface Report {
  readonly games: number;
  readonly bots: readonly BotLevel[];
  /** Phần thắng theo ghế; hòa chia đều. Tổng bằng 1. */
  readonly winShare: readonly number[];
  readonly averageCoins: readonly number[];
  /** Phần thắng theo vị trí trong thứ tự lượt (0 là đi đầu). */
  readonly winShareByTurn: readonly number[];
  readonly tiedGames: number;
  readonly averageActions: number;
  readonly maxActions: number;
  /** Số ván theo số ngày đã chơi. */
  readonly days: Readonly<Record<number, number>>;
}

export function simulate(options: { games: number; bots: readonly BotLevel[]; seed: string }): Report {
  const { games, bots, seed } = options;
  const wins = bots.map(() => 0);
  const coins = bots.map(() => 0);
  const byTurn = bots.map(() => 0);
  const days: Record<number, number> = {};
  let tiedGames = 0;
  let actions = 0;
  let maxActions = 0;
  for (let game = 0; game < games; game++) {
    let { state } = createGame(bots.length, rngFromSeed(`${seed}:${game}`));
    const random = new Rng(rngFromSeed(`${seed}:${game}:bots`)).random;
    checkInvariants(state);
    while (state.winners === null) {
      const seat = state.active;
      state = applyAction(state, seat, chooseAction(playerView(state), seat, bots[seat]!, random)).state;
      checkInvariants(state);
      if (state.version > 500) throw new Error(`ván ${seed}:${game} không kết thúc`);
    }
    for (const seat of state.winners) {
      wins[seat]! += 1 / state.winners.length;
      byTurn[state.order.indexOf(seat)]! += 1 / state.winners.length;
    }
    if (state.winners.length > 1) tiedGames++;
    state.players.forEach((player, seat) => (coins[seat]! += player.coins));
    actions += state.version;
    maxActions = Math.max(maxActions, state.version);
    days[state.day] = (days[state.day] ?? 0) + 1;
  }
  const average = (total: number) => total / games;
  return {
    games, bots, winShare: wins.map(average), averageCoins: coins.map(average), winShareByTurn: byTurn.map(average),
    tiedGames, averageActions: average(actions), maxActions, days,
  };
}
