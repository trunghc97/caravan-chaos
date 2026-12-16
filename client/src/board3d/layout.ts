import { RULES } from '@caravan/rules-engine';

/** Tọa độ sa bàn: x sang phải, z về phía người xem, y lên trên. Một ô lát đá rộng đúng 1 đơn vị. */
export interface Point { readonly x: number; readonly z: number }

export const STEP_X = 1.32;
export const STEP_Z = 1.12;

/** Số ô trên một hàng ngang mà con đường có thể uốn; khung càng cao càng hợp số nhỏ. */
export const ROW_LENGTHS = [3, 4, 5] as const;

/** Tâm từng ô. Đường uốn từ dưới lên: hết một hàng thì lên một ô nối rồi quay ngược lại. Tâm sa bàn ở gốc tọa độ. */
export function layout(rowLength: number): Point[] {
  const cells: { col: number; row: number }[] = [];
  let col = 0;
  let row = 0;
  let direction = 1;
  while (cells.length < RULES.trackSize) {
    cells.push({ col, row });
    const next = col + direction;
    if (next >= 0 && next < rowLength && row % 2 === 0) col = next;
    else {
      if (row % 2 === 0) direction = -direction;
      row += 1;
    }
  }
  const rows = Math.max(...cells.map((cell) => cell.row));
  return cells.map((cell) => ({ x: (cell.col - (rowLength - 1) / 2) * STEP_X, z: (rows / 2 - cell.row) * STEP_Z }));
}

/** Chỗ đậu của một xe so với tâm ô: `ahead` về phía trước, `side` sang phải hướng đi. Xe dẫn đầu ở chỗ đầu tiên. */
export interface Slot { readonly ahead: number; readonly side: number }
export interface Parking { readonly scale: number; readonly slots: readonly Slot[] }

const park = (scale: number, ...slots: readonly (readonly [number, number])[]): Parking => ({ scale, slots: slots.map(([ahead, side]) => ({ ahead, side })) });

/** Đoạn đường ngang rộng chỗ theo chiều đi: xe nối đuôi, từ ba xe thì so le. Chỉ số là số xe trừ một. */
const ACROSS = [
  park(0.94, [0, 0]),
  park(0.8, [0.31, 0], [-0.31, 0]),
  park(0.68, [0.36, 0], [-0.02, 0.23], [-0.34, -0.21]),
  park(0.62, [0.36, 0.22], [0.12, -0.22], [-0.14, 0.22], [-0.38, -0.22]),
  park(0.58, [0.44, -0.22], [0.22, 0.22], [0, -0.22], [-0.22, 0.22], [-0.44, -0.22]),
];
/** Đoạn đi lên ngắn hơn nên xe đậu thành hai hàng ngang. */
const UPWARD = [
  park(0.88, [0, 0]),
  park(0.68, [0.27, 0], [-0.27, 0]),
  park(0.64, [0.26, 0], [-0.26, -0.22], [-0.26, 0.22]),
  park(0.62, [0.26, -0.23], [0.26, 0.23], [-0.26, -0.23], [-0.26, 0.23]),
  park(0.56, [0.25, -0.2], [0.25, 0.2], [-0.25, -0.38], [-0.25, 0], [-0.25, 0.38]),
];

/** Mọi xe trong một ô quay cùng hướng: hướng rời ô đó, riêng ô đích là hướng đi vào. */
export function parking(cells: readonly Point[], space: number, count: number): Parking & { readonly heading: Point } {
  const from = cells[Math.min(space, cells.length - 2)]!;
  const to = cells[Math.min(space + 1, cells.length - 1)]!;
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const heading = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  return { ...(Math.abs(heading.x) > 0.5 ? ACROSS : UPWARD)[count - 1]!, heading };
}

/** Khoảng cách từ một điểm tới đường đi (các đoạn nối tâm ô). */
export function distanceToRoad(cells: readonly Point[], x: number, z: number): number {
  let best = Infinity;
  for (let index = 1; index < cells.length; index++) {
    const a = cells[index - 1]!;
    const b = cells[index]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - dx * along, z - a.z - dz * along));
  }
  return best;
}

/** Dãy ngẫu nhiên cố định để cảnh vật luôn như nhau (mulberry32). */
export function sequence(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}
