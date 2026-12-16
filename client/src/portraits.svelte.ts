import type { CaravanId } from '@caravan/rules-engine';

/** Ảnh từng xe chụp từ mô hình trên sa bàn; trống cho tới khi sa bàn dựng xong. */
export const portraits: { current: Readonly<Record<CaravanId, string>> | null } = $state({ current: null });
