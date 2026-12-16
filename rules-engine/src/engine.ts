import { copySpaces, moveChain, payoutAt, raceFinished, standings, type MarkType, type Move, type RouteMark, type Spaces } from './board.js';
import { CARAVANS, RULES, type CaravanId } from './data.js';
import { Rng, type RngState } from './rng.js';

export interface Player {
  readonly coins: number;
  readonly legContracts: readonly CaravanId[];
  readonly finalContracts: readonly CaravanId[];
  readonly marksUsed: number;
}

export type DayEventKind = 'tailwind' | 'quicksand' | 'shortcut' | 'sandstorm';

export interface DayEvent {
  readonly kind: DayEventKind;
  readonly caravan: CaravanId;
  readonly mark: MarkType;
  /** Ô nhận dấu. */
  readonly space: number;
}

/** Phần trạng thái mà mọi người chơi đều thấy. */
export interface PlayerView {
  /** Tăng 1 sau mỗi hành động; dùng để bỏ hành động gửi trùng hay gửi trễ. */
  readonly version: number;
  readonly day: number;
  readonly players: readonly Player[];
  /** Thứ tự lượt: danh sách ghế. */
  readonly order: readonly number[];
  /** Ghế đang giữ lượt. */
  readonly active: number;
  readonly spaces: Spaces;
  /** Các đoàn chưa được gió đẩy trong ngày. */
  readonly bag: readonly CaravanId[];
  readonly marks: readonly RouteMark[];
  readonly dayEvent: DayEvent;
  /** Các ghế thắng (nhiều hơn một khi hòa); `null` khi ván chưa xong. */
  readonly winners: readonly number[] | null;
}

/** Trạng thái đầy đủ: thêm RNG, thứ duy nhất phải giấu người chơi. */
export interface GameState extends PlayerView {
  readonly rng: RngState;
}

export type Action =
  | { readonly type: 'draw_wind'; readonly caravan: CaravanId }
  | { readonly type: 'leg_contract'; readonly caravan: CaravanId }
  | { readonly type: 'final_contract'; readonly caravan: CaravanId }
  | { readonly type: 'route_mark'; readonly space: number; readonly mark: MarkType };

export type GameEvent =
  | { readonly type: 'game_started'; readonly order: readonly number[] }
  | { readonly type: 'day_started'; readonly day: number; readonly event: DayEvent }
  | ({ readonly type: 'wind'; readonly seat: number; readonly caravan: CaravanId; readonly steps: number } & Move)
  | { readonly type: 'leg_contract' | 'final_contract'; readonly seat: number; readonly caravan: CaravanId }
  | { readonly type: 'route_mark'; readonly seat: number; readonly space: number; readonly mark: MarkType }
  | { readonly type: 'leg_settled'; readonly day: number; readonly ranking: readonly CaravanId[]; readonly payouts: readonly number[] }
  | { readonly type: 'final_settled'; readonly ranking: readonly CaravanId[]; readonly payouts: readonly number[] }
  | { readonly type: 'game_over'; readonly winners: readonly number[] };

export interface Step {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export class IllegalActionError extends Error {
  constructor(readonly reason: 'game_over' | 'not_your_turn' | 'illegal_action') {
    super(reason);
  }
}

type Draft = { -readonly [K in keyof GameState]: GameState[K] };

export function createGame(players: number, rng: RngState): Step {
  if (!Number.isInteger(players) || players < RULES.minPlayers || players > RULES.maxPlayers) throw new RangeError(`số người không hợp lệ: ${players}`);
  const random = new Rng(rng);
  const spaces: CaravanId[][] = Array.from({ length: RULES.trackSize }, () => []);
  spaces[0] = random.shuffle(CARAVANS);
  const order = random.shuffle(Array.from({ length: players }, (_, seat) => seat));
  const { event, marks } = drawDayEvent(spaces, random);
  const state: GameState = {
    version: 0,
    day: 1,
    players: order.map(() => ({ coins: RULES.startingCoins, legContracts: [], finalContracts: [], marksUsed: 0 })),
    order,
    active: order[0]!,
    spaces,
    bag: [...CARAVANS],
    marks,
    dayEvent: event,
    winners: null,
    rng: random.state,
  };
  return { state, events: [{ type: 'game_started', order }, { type: 'day_started', day: 1, event }] };
}

/** Bỏ RNG. Server chỉ được gửi kết quả hàm này; bot cũng chỉ nhận nó. */
export function playerView(state: GameState): PlayerView {
  const { rng: _rng, ...view } = state;
  return view;
}

export const canDrawWind = (view: PlayerView, caravan: CaravanId) => view.bag.includes(caravan);

const canSign = (coins: number, held: readonly CaravanId[], caravan: CaravanId, rule: { cost: number; max: number }) =>
  coins >= rule.cost && held.length < rule.max && !held.includes(caravan);

export const canSignLeg = (view: PlayerView, seat: number, caravan: CaravanId) =>
  canSign(view.players[seat]!.coins, view.players[seat]!.legContracts, caravan, RULES.leg);

export const canSignFinal = (view: PlayerView, seat: number, caravan: CaravanId) =>
  canSign(view.players[seat]!.coins, view.players[seat]!.finalContracts, caravan, RULES.final);

export const canPlaceMark = (view: PlayerView, seat: number, space: number) =>
  view.players[seat]!.marksUsed < RULES.marksPerDay && isOpenSpace(view.marks, space);

const isOpenSpace = (marks: readonly RouteMark[], space: number) =>
  Number.isInteger(space) && space > 0 && space < RULES.finish && !marks.some((mark) => mark.space === space);

/** Mọi nước hợp lệ của `seat`; rỗng khi chưa tới lượt hoặc ván đã xong. Người giữ lượt luôn có ít nhất một nước. */
export function legalActions(view: PlayerView, seat: number): Action[] {
  if (view.winners !== null || view.active !== seat) return [];
  const actions: Action[] = view.bag.map((caravan) => ({ type: 'draw_wind', caravan }));
  for (const caravan of CARAVANS) if (canSignLeg(view, seat, caravan)) actions.push({ type: 'leg_contract', caravan });
  for (const caravan of CARAVANS) if (canSignFinal(view, seat, caravan)) actions.push({ type: 'final_contract', caravan });
  for (let space = 1; space < RULES.finish; space++) {
    if (canPlaceMark(view, seat, space)) actions.push({ type: 'route_mark', space, mark: 'oasis' }, { type: 'route_mark', space, mark: 'mirage' });
  }
  return actions;
}

function isLegal(view: PlayerView, seat: number, action: Action): boolean {
  switch (action.type) {
    case 'draw_wind': return canDrawWind(view, action.caravan);
    case 'leg_contract': return canSignLeg(view, seat, action.caravan);
    case 'final_contract': return canSignFinal(view, seat, action.caravan);
    case 'route_mark': return canPlaceMark(view, seat, action.space);
  }
}

/** Áp một hành động. Không sửa `state` đầu vào; ném `IllegalActionError` nếu hành động không hợp lệ. */
export function applyAction(state: GameState, seat: number, action: Action): Step {
  if (state.winners !== null) throw new IllegalActionError('game_over');
  if (state.active !== seat) throw new IllegalActionError('not_your_turn');
  if (!isLegal(state, seat, action)) throw new IllegalActionError('illegal_action');

  const draft: Draft = { ...state, version: state.version + 1 };
  const events: GameEvent[] = [];
  const update = (change: (player: Player) => Partial<Player>) => {
    draft.players = draft.players.map((player, index) => (index === seat ? { ...player, ...change(player) } : player));
  };

  switch (action.type) {
    case 'draw_wind': {
      const random = new Rng(state.rng);
      const steps = RULES.minSteps + random.int(RULES.maxSteps - RULES.minSteps + 1);
      const spaces = copySpaces(state.spaces);
      const move = moveChain(spaces, state.marks, action.caravan, steps);
      draft.spaces = spaces;
      draft.bag = state.bag.filter((caravan) => caravan !== action.caravan);
      events.push({ type: 'wind', seat, caravan: action.caravan, steps, ...move });
      const finished = raceFinished(spaces);
      if (finished || draft.bag.length === 0) settleDay(draft, finished, random, events);
      draft.rng = random.state;
      break;
    }
    case 'leg_contract':
      update((player) => ({ coins: player.coins - RULES.leg.cost, legContracts: [...player.legContracts, action.caravan] }));
      events.push({ type: 'leg_contract', seat, caravan: action.caravan });
      break;
    case 'final_contract':
      update((player) => ({ coins: player.coins - RULES.final.cost, finalContracts: [...player.finalContracts, action.caravan] }));
      events.push({ type: 'final_contract', seat, caravan: action.caravan });
      break;
    case 'route_mark':
      update((player) => ({ marksUsed: player.marksUsed + 1 }));
      draft.marks = [...draft.marks, { space: action.space, type: action.mark, owner: seat }];
      events.push({ type: 'route_mark', seat, space: action.space, mark: action.mark });
      break;
  }

  if (draft.winners === null) draft.active = draft.order[(draft.order.indexOf(seat) + 1) % draft.order.length]!;
  return { state: draft, events };
}

function settleDay(draft: Draft, finished: boolean, random: Rng, events: GameEvent[]): void {
  const ranking = standings(draft.spaces).map((standing) => standing.caravan);
  const pay = (contracts: (player: Player) => readonly CaravanId[], payouts: readonly number[]) => {
    const gains = draft.players.map((player) => contracts(player).reduce((sum, caravan) => sum + payoutAt(payouts, ranking.indexOf(caravan)), 0));
    draft.players = draft.players.map((player, seat) => ({ ...player, coins: player.coins + gains[seat]! }));
    return gains;
  };

  events.push({ type: 'leg_settled', day: draft.day, ranking, payouts: pay((player) => player.legContracts, RULES.leg.payouts) });

  if (finished) {
    events.push({ type: 'final_settled', ranking, payouts: pay((player) => player.finalContracts, RULES.final.payouts) });
    const best = Math.max(...draft.players.map((player) => player.coins));
    draft.winners = draft.players.flatMap((player, seat) => (player.coins === best ? [seat] : []));
    events.push({ type: 'game_over', winners: draft.winners });
    return;
  }

  draft.day += 1;
  draft.bag = [...CARAVANS];
  draft.players = draft.players.map((player) => ({ ...player, legContracts: [], marksUsed: 0 }));
  const { event, marks } = drawDayEvent(draft.spaces, random);
  draft.dayEvent = event;
  draft.marks = marks;
  events.push({ type: 'day_started', day: draft.day, event });
}

const DAY_EVENTS: readonly { kind: DayEventKind; mark: MarkType }[] = [
  { kind: 'tailwind', mark: 'oasis' },
  { kind: 'quicksand', mark: 'mirage' },
  { kind: 'shortcut', mark: 'oasis' },
  { kind: 'sandstorm', mark: 'mirage' },
];

/** Sự kiện đầu ngày đặt một dấu ngay trước đoàn mục tiêu. Đầu ngày chưa có dấu nào nên luôn tìm được ô. */
function drawDayEvent(spaces: Spaces, random: Rng): { event: DayEvent; marks: RouteMark[] } {
  const { kind, mark } = DAY_EVENTS[random.int(DAY_EVENTS.length)]!;
  const ranks = standings(spaces);
  const target = {
    tailwind: () => ranks.at(-1)!,
    quicksand: () => ranks[0]!,
    // Ô đông đoàn nhất; bằng nhau thì ô dẫn trước.
    shortcut: () => ranks.reduce((best, entry) => (spaces[entry.space]!.length > spaces[best.space]!.length ? entry : best)),
    sandstorm: () => ranks[random.int(ranks.length)]!,
  }[kind]();
  const space = Math.max(1, Math.min(RULES.finish - 1, target.space + 1));
  return { event: { kind, caravan: target.caravan, mark, space }, marks: [{ space, type: mark, owner: null }] };
}
