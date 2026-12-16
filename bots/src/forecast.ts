import {
  CARAVANS, copySpaces, moveChain, payoutAt, raceFinished, RULES, standings,
  type CaravanId, type PlayerView, type RouteMark, type Spaces,
} from '@caravan/rules-engine';

export type Random = () => number;

/** Những gì cần để đi tiếp từ một thế cờ. */
export interface Position {
  readonly spaces: Spaces;
  readonly bag: readonly CaravanId[];
  readonly marks: readonly RouteMark[];
}

export interface Forecast {
  /** Tiền thưởng kỳ vọng của một hợp đồng chặng hôm nay, theo đoàn (chưa trừ giá). */
  readonly leg: Readonly<Record<CaravanId, number>>;
  /** Tiền thưởng kỳ vọng của một hợp đồng chung cuộc, theo đoàn (chưa trừ giá). */
  readonly final: Readonly<Record<CaravanId, number>>;
  /** Xác suất cuộc đua kết thúc ngay hôm nay. */
  readonly endsToday: number;
}

const zero = () => Object.fromEntries(CARAVANS.map((caravan) => [caravan, 0])) as Record<CaravanId, number>;

/**
 * Đi thử `samples` lần tới hết cuộc đua với gió ngẫu nhiên rồi lấy trung bình. Chỉ dùng thông tin công khai.
 * Các ngày sau coi như không có dấu đường, vì chưa ai biết dấu sẽ nằm đâu.
 */
export function forecast(position: Position, samples: number, random: Random): Forecast {
  const leg = zero();
  const final = zero();
  let endsToday = 0;
  for (let sample = 0; sample < samples; sample++) {
    const spaces = copySpaces(position.spaces);
    let bag = [...position.bag];
    let marks = position.marks;
    for (let today = true; ; today = false) {
      while (bag.length > 0 && !raceFinished(spaces)) {
        const caravan = bag.splice(Math.floor(random() * bag.length), 1)[0]!;
        moveChain(spaces, marks, caravan, RULES.minSteps + Math.floor(random() * (RULES.maxSteps - RULES.minSteps + 1)));
      }
      const done = raceFinished(spaces);
      if (today || done) {
        standings(spaces).forEach(({ caravan }, rank) => {
          if (today) leg[caravan] += payoutAt(RULES.leg.payouts, rank) / samples;
          if (done) final[caravan] += payoutAt(RULES.final.payouts, rank) / samples;
        });
      }
      if (today && done) endsToday += 1 / samples;
      if (done) break;
      bag = [...CARAVANS];
      marks = [];
    }
  }
  return { leg, final, endsToday };
}

/** Giá trị kỳ vọng của mọi hợp đồng `seat` đang giữ. */
export function holdings(view: PlayerView, seat: number, expected: Forecast): number {
  const player = view.players[seat]!;
  return player.legContracts.reduce((sum, caravan) => sum + expected.leg[caravan], 0)
    + player.finalContracts.reduce((sum, caravan) => sum + expected.final[caravan], 0);
}
