/** Mọi con số của luật nằm ở đây; nơi khác chỉ đọc, không chép lại số. Mô tả bằng lời: docs/RULES.md. */

export const CARAVANS = ['saffron', 'glassback', 'manta', 'brasswing', 'onyx'] as const;
export type CaravanId = (typeof CARAVANS)[number];

export const RULES = {
  /** Số ô trên thương lộ, đánh số 0 … trackSize − 1. */
  trackSize: 16,
  /** Ô đích: có đoàn tới đây là cuộc đua kết thúc. */
  finish: 15,
  minPlayers: 2,
  maxPlayers: 4,
  startingCoins: 24,
  minSteps: 1,
  maxSteps: 3,
  leg: { cost: 2, max: 2, payouts: [8, 4] },
  final: { cost: 1, max: 3, payouts: [14, 7, 3] },
  /** Số dấu đường mỗi người được đặt trong một ngày. */
  marksPerDay: 1,
} as const;
