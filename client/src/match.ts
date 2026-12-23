import type { SeatView } from '@caravan/protocol';
import type { Action } from '@caravan/rules-engine';
import type { Stage } from './stage.svelte.js';

/** Thứ màn hình chơi cần, giống nhau cho ván với bot và ván online. */
export interface Match {
  readonly stage: Stage;
  readonly you: number;
  readonly seats: readonly SeatView[];
  /** Mốc `Date.now()` mà lượt này hết giờ; `null` khi không đếm giờ. */
  readonly turnEndsAt: number | null;
  act(action: Action): void;
  /** Một nước nên thử cho người mới; chỉ ván với bot có, để ván với bạn bè công bằng. */
  suggest?(): Action | null;
}
