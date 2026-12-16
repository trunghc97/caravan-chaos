import { RULES, type CaravanId } from './data.js';

export type MarkType = 'oasis' | 'mirage';

export interface RouteMark {
  readonly space: number;
  readonly type: MarkType;
  /** Ghế đã đặt; `null` là dấu của sự kiện đầu ngày. */
  readonly owner: number | null;
}

/** Mỗi ô là một chồng đoàn buôn, phần tử đầu nằm dưới cùng. */
export type Spaces = readonly (readonly CaravanId[])[];

export interface Standing {
  readonly caravan: CaravanId;
  readonly space: number;
  readonly layer: number;
}

export interface Move {
  readonly from: number;
  readonly to: number;
  /** Các đoàn cùng đi, từ dưới lên. */
  readonly moved: readonly CaravanId[];
  /** Dấu đường đã kích hoạt, nếu có. */
  readonly mark: MarkType | null;
}

const clampSpace = (space: number) => Math.max(0, Math.min(RULES.finish, space));

/**
 * Đẩy `caravan` tiến `steps` ô cùng mọi đoàn nằm trên nó; sửa thẳng `spaces`. Dấu đường ở ô dừng chân dời thêm một ô
 * và chỉ kích hoạt một lần: ô sau khi dời có dấu khác cũng không tính. Nhóm vừa đi luôn đặt lên trên chồng có sẵn.
 */
export function moveChain(spaces: CaravanId[][], marks: readonly RouteMark[], caravan: CaravanId, steps: number): Move {
  const from = spaces.findIndex((stack) => stack.includes(caravan));
  const stack = spaces[from];
  if (stack === undefined) throw new Error(`không thấy đoàn ${caravan}`);
  const moved = stack.splice(stack.indexOf(caravan));
  let to = clampSpace(from + steps);
  const mark = marks.find((entry) => entry.space === to)?.type ?? null;
  if (mark !== null) to = clampSpace(to + (mark === 'oasis' ? 1 : -1));
  spaces[to]!.push(...moved);
  return { from, to, moved, mark };
}

/** Thứ hạng: ô xa hơn đứng trước; cùng ô thì đoàn nằm trên đứng trước. */
export function standings(spaces: Spaces): Standing[] {
  const result: Standing[] = [];
  for (let space = spaces.length - 1; space >= 0; space--) {
    const stack = spaces[space]!;
    for (let layer = stack.length - 1; layer >= 0; layer--) result.push({ caravan: stack[layer]!, space, layer });
  }
  return result;
}

export const copySpaces = (spaces: Spaces): CaravanId[][] => spaces.map((stack) => [...stack]);

export const raceFinished = (spaces: Spaces) => spaces[RULES.finish]!.length > 0;

/** Tiền thưởng của một hợp đồng theo thứ hạng đoàn (0 là dẫn đầu). */
export const payoutAt = (payouts: readonly number[], rank: number) => payouts[rank] ?? 0;
