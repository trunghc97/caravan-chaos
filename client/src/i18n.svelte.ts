import { load, store } from './storage.js';
import en from './strings/en.json';
import vi from './strings/vi.json';

export type Locale = 'vi' | 'en';
export type StringKey = keyof typeof vi;

const STRINGS: Record<Locale, Record<StringKey, string>> = { vi, en };
let current = $state<Locale>(load<Locale>('locale') === 'en' ? 'en' : 'vi');

export const locale = () => current;

export function setLocale(next: Locale): void {
  current = next;
  store('locale', next);
  document.documentElement.lang = next;
}

/** Chuỗi theo ngôn ngữ hiện tại; `{tên}` được thay bằng `params.tên`. */
export function t(key: StringKey, params: Readonly<Record<string, string | number>> = {}): string {
  return STRINGS[current][key].replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
}
