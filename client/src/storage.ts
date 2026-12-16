/** localStorage có thể bị chặn (chế độ riêng tư) hoặc hỏng; khi đó coi như chưa lưu gì. */
export function load<T>(key: string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(`caravan.${key}`);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
}

export function store(key: string, value: unknown): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(`caravan.${key}`);
    else globalThis.localStorage?.setItem(`caravan.${key}`, JSON.stringify(value));
  } catch {
    // Không lưu được thì chỉ mất khả năng chơi tiếp sau khi đóng.
  }
}
