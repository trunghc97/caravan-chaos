/**
 * RNG có seed (xoshiro128**), trạng thái 128 bit nằm trong GameState. Đủ lớn để người chơi không thể dò ra
 * trạng thái từ các lần đổ đã thấy rồi đoán lần sau, khác với RNG 32 bit.
 */
export type RngState = readonly [number, number, number, number];

const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;

/** Biến một chuỗi seed thành trạng thái RNG. Cùng chuỗi luôn cho cùng ván. */
export function rngFromSeed(seed: string): RngState {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const next = () => {
    h = (h + 0x9e3779b9) >>> 0;
    let z = h;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  return rngFromWords([next(), next(), next(), next()]);
}

/** Trạng thái từ 4 số 32 bit ngẫu nhiên thật (server dùng `crypto.getRandomValues`). */
export function rngFromWords(words: readonly [number, number, number, number]): RngState {
  const state = words.map((word) => word >>> 0) as [number, number, number, number];
  return state.every((word) => word === 0) ? [1, 2, 3, 4] : state;
}

export class Rng {
  private s: [number, number, number, number];

  constructor(state: RngState) {
    this.s = [...state];
  }

  get state(): RngState {
    return [...this.s];
  }

  private next(): number {
    const s = this.s;
    const result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] = (s[2] ^ s[0]) >>> 0;
    s[3] = (s[3] ^ s[1]) >>> 0;
    s[1] = (s[1] ^ s[2]) >>> 0;
    s[0] = (s[0] ^ s[3]) >>> 0;
    s[2] = (s[2] ^ t) >>> 0;
    s[3] = rotl(s[3], 11);
    return result;
  }

  /** Số trong [0, 1). */
  random = (): number => this.next() / 0x1_0000_0000;

  /** Số nguyên trong [0, n), không lệch. */
  int(n: number): number {
    const limit = Math.floor(0x1_0000_0000 / n) * n;
    let value = this.next();
    while (value >= limit) value = this.next();
    return value % n;
  }

  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  }
}
