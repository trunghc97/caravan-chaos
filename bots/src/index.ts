import {
  canPlaceMark, copySpaces, legalActions, moveChain, RULES, standings,
  type Action, type MarkType, type PlayerView,
} from '@caravan/rules-engine';
import { forecast, holdings, type Forecast, type Position, type Random } from './forecast.js';

export { forecast, holdings, type Forecast, type Position, type Random } from './forecast.js';

export const BOT_LEVELS = ['easy', 'normal', 'hard'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/** Tên bot theo thứ tự ngồi vào bàn. */
export const BOT_NAMES = ['Nira', 'Bahir', 'Tala', 'Zeno'] as const;

/**
 * Chọn một nước hợp lệ cho `seat`. Bot chỉ nhận `PlayerView` như người chơi, không thấy RNG của ván, nên không thể
 * biết trước gió. `random` do nơi gọi cấp; cùng `view` và cùng `random` luôn cho cùng nước đi.
 */
export function chooseAction(view: PlayerView, seat: number, level: BotLevel, random: Random): Action {
  const actions = legalActions(view, seat);
  if (actions.length === 0) throw new Error(`ghế ${seat} không có nước nào`);
  switch (level) {
    case 'easy': return easy(view, seat, actions, random);
    case 'normal': return normal(view, seat, actions, random);
    case 'hard': return hard(view, seat, actions, random);
  }
}

const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)]!;

const ofType = <T extends Action['type']>(actions: readonly Action[], type: T) =>
  actions.filter((action): action is Extract<Action, { type: T }> => action.type === type);

/** Dễ: chọn loại hành động theo tỉ lệ cố định, thiên về đoàn đang dẫn, không tính xác suất. */
function easy(view: PlayerView, seat: number, actions: readonly Action[], random: Random): Action {
  const roll = random();
  const preferred: Action['type'] = roll < 0.4 ? 'draw_wind' : roll < 0.62 ? 'leg_contract' : roll < 0.82 ? 'final_contract' : 'route_mark';
  if (preferred === 'leg_contract' || preferred === 'final_contract') {
    const ranks = standings(view.spaces).map((entry) => entry.caravan);
    const options = ofType(actions, preferred).sort((a, b) => ranks.indexOf(a.caravan) - ranks.indexOf(b.caravan));
    // Đoàn đứng trên có nhiều "vé" hơn, nhưng đoàn nào cũng có thể được chọn.
    const tickets = options.flatMap((option, index) => Array.from({ length: options.length - index }, () => option));
    if (tickets.length > 0) return pick(tickets, random);
  }
  if (preferred === 'route_mark') {
    const mark = simpleMark(view, seat);
    if (mark !== null) return mark;
  }
  return pick(ofType(actions, 'draw_wind'), random);
}

/** Ốc đảo ngay trước đoàn mình cược, hoặc ảo ảnh ngay trước đoàn dẫn đầu nếu chưa cược đoàn nào. */
function simpleMark(view: PlayerView, seat: number): Action | null {
  const player = view.players[seat]!;
  const favorite = player.legContracts[0] ?? player.finalContracts[0];
  const ranks = standings(view.spaces);
  const target = ranks.find((entry) => entry.caravan === favorite) ?? ranks[0]!;
  const mark: MarkType = favorite === undefined ? 'mirage' : 'oasis';
  for (const offset of [1, 2, 3]) {
    if (canPlaceMark(view, seat, target.space + offset)) return { type: 'route_mark', space: target.space + offset, mark };
  }
  return null;
}

type ContractAction = Extract<Action, { type: 'leg_contract' | 'final_contract' }>;
const isContract = (action: Action): action is ContractAction => action.type === 'leg_contract' || action.type === 'final_contract';

const contractValue = (action: ContractAction, expected: Forecast) =>
  action.type === 'leg_contract' ? expected.leg[action.caravan] - RULES.leg.cost : expected.final[action.caravan] - RULES.final.cost;

function best<T>(items: readonly T[], value: (item: T) => number): { item: T; value: number } | null {
  let result: { item: T; value: number } | null = null;
  for (const item of items) {
    const score = value(item);
    if (result === null || score > result.value) result = { item, value: score };
  }
  return result;
}

/** Vừa: ước lượng xác suất bằng ít lần đi thử, ký hợp đồng lãi nhất; hết hợp đồng tốt thì đặt dấu hoặc đổ gió. */
function normal(view: PlayerView, seat: number, actions: readonly Action[], random: Random): Action {
  const expected = forecast(view, 16, random);
  const contract = best(actions.filter(isContract), (action) => contractValue(action, expected));
  if (contract !== null && contract.value > 1.5) return contract.item;
  const mark = simpleMark(view, seat);
  if (mark !== null && random() < 0.5) return mark;
  return pick(ofType(actions, 'draw_wind'), random);
}

/**
 * Khó: nhiều lần đi thử hơn và so mọi loại hành động bằng cùng một thước đo: phần tiền kỳ vọng mình hơn các đối thủ.
 * Hợp đồng chung cuộc được hoãn khi cuộc đua còn dài vì ký muộn biết nhiều hơn mà giá không đổi.
 */
function hard(view: PlayerView, seat: number, actions: readonly Action[], random: Random): Action {
  const expected = forecast(view, 80, random);
  const contract = best(actions.filter(isContract), (action) =>
    contractValue(action, expected) * (action.type === 'final_contract' ? 0.3 + 0.7 * expected.endsToday : 1));

  const others = view.players.map((_, index) => index).filter((index) => index !== seat);
  const lead = (result: Forecast) => holdings(view, seat, result) - others.reduce((sum, other) => sum + holdings(view, other, result), 0) / others.length;
  const held = view.players.some((player) => player.legContracts.length + player.finalContracts.length > 0);
  // Mọi phương án dùng chung một dãy số ngẫu nhiên, nên chênh lệch đo được là do nước đi chứ không do may rủi.
  const seed = Math.floor(random() * 0x1_0000_0000);
  const leadAt = (position: Position, samples: number) => lead(forecast(position, samples, sequence(seed)));

  const draws = ofType(actions, 'draw_wind');
  if (!held) return contract !== null && contract.value > 0 ? contract.item : pick(draws, random);

  const base = leadAt(view, 24);
  const mark = best(markCandidates(view, seat), (action) =>
    leadAt({ ...view, marks: [...view.marks, { space: action.space, type: action.mark, owner: seat }] }, 24) - base);
  const draw = best(draws, (action) => {
    let total = 0;
    for (let steps: number = RULES.minSteps; steps <= RULES.maxSteps; steps++) {
      const spaces = copySpaces(view.spaces);
      moveChain(spaces, view.marks, action.caravan, steps);
      total += leadAt({ spaces, bag: view.bag.filter((caravan) => caravan !== action.caravan), marks: view.marks }, 8);
    }
    return total / (RULES.maxSteps - RULES.minSteps + 1) - base;
  })!;

  // Dấu đường còn dùng được cả ngày nên chỉ đặt khi lợi rõ; đổ gió làm ngày ngắn lại nên xếp sau hợp đồng có lãi.
  const options = [
    ...(contract === null ? [] : [{ action: contract.item as Action, value: contract.value }]),
    ...(mark === null ? [] : [{ action: mark.item as Action, value: mark.value - 0.3 }]),
    { action: draw.item as Action, value: Math.min(draw.value, 1) * 0.5 },
  ];
  return best(options, (option) => option.value)!.item.action;
}

/** Ô có thể bị dừng chân trong một lần đổ: trước mỗi đoàn còn trong túi 1–3 ô. Ô xa hơn gần như vô ích hôm nay. */
function markCandidates(view: PlayerView, seat: number): Extract<Action, { type: 'route_mark' }>[] {
  const spaces = new Set<number>();
  for (const { caravan, space } of standings(view.spaces)) {
    if (!view.bag.includes(caravan)) continue;
    for (let steps: number = RULES.minSteps; steps <= RULES.maxSteps; steps++) spaces.add(space + steps);
  }
  return [...spaces].filter((space) => canPlaceMark(view, seat, space))
    .flatMap((space) => [{ type: 'route_mark', space, mark: 'oasis' }, { type: 'route_mark', space, mark: 'mirage' }]);
}

/** Dãy số ngẫu nhiên ngắn cho việc đi thử (mulberry32); không dùng cho luật. */
function sequence(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}
