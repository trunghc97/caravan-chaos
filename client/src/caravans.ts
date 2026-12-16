import type { CaravanId } from '@caravan/rules-engine';

export interface CaravanLook {
  readonly name: string;
  /** Màu mui xe, và màu nhấn cho dấu hiệu trên mui. */
  readonly color: string;
  readonly accent: string;
  /** Đường vẽ dấu hiệu (khung 24×24), để phân biệt đoàn mà không cần nhìn màu. */
  readonly emblem: string;
}

export const CARAVAN_LOOKS: Readonly<Record<CaravanId, CaravanLook>> = {
  saffron: { name: 'Saffron', color: '#b93f28', accent: '#e8bb5c', emblem: 'M12 3c3 4 3 7 0 10-3-3-3-6 0-10Zm-8 6c5 0 7 2 8 6-5 0-8-2-8-6Zm16 0c-5 0-7 2-8 6 5 0 8-2 8-6Zm-9 7h2v5h-2Z' },
  glassback: { name: 'Glassback', color: '#3d95a0', accent: '#e6efe4', emblem: 'M7 4h10l4 6-9 11L3 10Z' },
  manta: { name: 'Manta', color: '#35589c', accent: '#ecd08a', emblem: 'M2 13c5-9 15-9 20 0-4 0-7 2-9 5l-1 4-1-4c-2-3-5-5-9-5Z' },
  brasswing: { name: 'Brasswing', color: '#42794f', accent: '#e8bb5c', emblem: 'M12 2l2.2 4.2 4.7-.8-.8 4.7L22 12l-3.9 1.9.8 4.7-4.7-.8L12 22l-2.2-4.2-4.7.8.8-4.7L2 12l3.9-1.9-.8-4.7 4.7.8Z' },
  onyx: { name: 'Onyx', color: '#5b4580', accent: '#e6b48c', emblem: 'M16 3a9 9 0 1 0 5 13A8 8 0 0 1 16 3Z' },
};
