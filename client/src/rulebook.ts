import { RULES } from '@caravan/rules-engine';
import type { Locale } from './i18n.svelte.js';

export interface RuleSection {
  readonly title: string;
  readonly lines: readonly string[];
}

const { leg, final, startingCoins, minSteps, maxSteps, finish, marksPerDay } = RULES;

/** Sách luật trong game. Số lấy từ RULES để không lệch với engine; bản đặc tả đầy đủ: docs/RULES.md. */
export const RULEBOOK: Readonly<Record<Locale, readonly RuleSection[]>> = {
  vi: [
    { title: 'Mục tiêu', lines: [
      `Năm đoàn buôn đua trên thương lộ tới ô ${finish}. Không ai sở hữu đoàn nào: bạn cược vào chúng.`,
      `Mỗi người có ${startingCoins} dinar. Khi cuộc đua kết thúc, ai nhiều dinar nhất thắng.`,
    ] },
    { title: 'Lượt của bạn: chọn một việc', lines: [
      `Thúc xe: chọn một đoàn chưa đi hôm nay, xúc xắc cho nó chạy ${minSteps} đến ${maxSteps} ô.`,
      `Hợp đồng chặng (${leg.cost} dinar): đoán đoàn dẫn đầu khi hết ngày. Nhất được ${leg.payouts[0]}, nhì được ${leg.payouts[1]}. Tối đa ${leg.max} hợp đồng mỗi ngày, mỗi đoàn một.`,
      `Hợp đồng chung cuộc (${final.cost} dinar): đoán thứ hạng cuối cùng. Nhất ${final.payouts[0]}, nhì ${final.payouts[1]}, ba ${final.payouts[2]}. Tối đa ${final.max} hợp đồng cả ván, mỗi đoàn một.`,
      `Đặt dấu đường: ${marksPerDay} lần mỗi ngày, miễn phí, ở ô từ 1 đến ${finish - 1} chưa có dấu. Chạm một ô trên bàn, chọn dấu rồi xác nhận.`,
    ] },
    { title: 'Xếp hàng', lines: [
      'Đoàn tới sau chen lên đầu hàng của ô đó. Số trên xe là thứ hạng hiện tại.',
      'Khi một đoàn đi, nó đẩy mọi đoàn đứng trước trong ô đi cùng. Đoàn đứng sau ở lại.',
      'Cùng một ô thì đoàn đứng trước xếp hạng cao hơn.',
    ] },
    { title: 'Ốc đảo và ảo ảnh', lines: [
      'Đoàn dừng đúng ô ốc đảo đi thêm 1 ô; dừng ở ảo ảnh thì lùi 1 ô. Chỉ đi ngang qua thì không sao.',
      'Mỗi lần thúc xe chỉ tính một dấu. Dấu tác động tới mọi đoàn, không riêng đoàn của người đặt.',
    ] },
    { title: 'Hết ngày', lines: [
      'Khi cả năm đoàn đã đi, hợp đồng chặng được trả rồi bỏ. Mọi dấu đường bị xóa.',
      'Ngày mới mở đầu bằng một sự kiện đặt sẵn một ốc đảo hoặc ảo ảnh.',
      'Hợp đồng chung cuộc được giữ tới cuối ván.',
    ] },
    { title: 'Về đích', lines: [
      `Ván dừng ngay khi có đoàn tới ô ${finish}. Hợp đồng chặng của ngày đó và mọi hợp đồng chung cuộc được trả.`,
      'Bằng dinar thì cùng thắng.',
    ] },
    { title: 'Mẹo', lines: [
      'Đoàn đang ở cuối hàng có thể đẩy đoàn bạn cược đi xa.',
      'Thúc xe không được thưởng, nhưng chọn đoàn nào đi trước có thể đổi cả thứ hạng.',
      'Ký hợp đồng chung cuộc muộn thì chắc hơn, nhưng cuộc đua có thể dừng trước khi bạn kịp ký.',
    ] },
  ],
  en: [
    { title: 'Goal', lines: [
      `Five caravans race along the trade route to space ${finish}. Nobody owns a caravan: you bet on them.`,
      `Everyone starts with ${startingCoins} dinars. When the race ends, the richest player wins.`,
    ] },
    { title: 'Your turn: do one thing', lines: [
      `Drive: pick a caravan that has not moved today; a die sends it ${minSteps} to ${maxSteps} spaces.`,
      `Leg contract (${leg.cost} dinars): guess who leads when the day ends. First pays ${leg.payouts[0]}, second pays ${leg.payouts[1]}. Up to ${leg.max} a day, one per caravan.`,
      `Final contract (${final.cost} dinar): guess the final ranking. First ${final.payouts[0]}, second ${final.payouts[1]}, third ${final.payouts[2]}. Up to ${final.max} a game, one per caravan.`,
      `Route mark: once a day (${marksPerDay}), free, on an unmarked space from 1 to ${finish - 1}. Tap a space on the board, choose the mark, then confirm.`,
    ] },
    { title: 'Lining up', lines: [
      'A caravan that arrives later cuts to the front of the line on that space. The number on each wagon is its current rank.',
      'When a caravan moves, it pushes every caravan ahead of it on that space along. Those behind stay.',
      'On the same space, the caravan further forward ranks ahead.',
    ] },
    { title: 'Oasis and mirage', lines: [
      'A caravan that stops exactly on an oasis moves 1 further; on a mirage, 1 back. Passing over does nothing.',
      'Only one mark counts per drive. Marks affect every caravan, not just the ones you bet on.',
    ] },
    { title: 'End of the day', lines: [
      'Once all five caravans have moved, leg contracts pay out and are discarded. All route marks are cleared.',
      'Each new day opens with an event that places one oasis or mirage.',
      'Final contracts stay until the end of the game.',
    ] },
    { title: 'The finish', lines: [
      `The game stops as soon as a caravan reaches space ${finish}. That day's leg contracts and all final contracts pay out.`,
      'Players tied on dinars share the win.',
    ] },
    { title: 'Tips', lines: [
      'A caravan at the back of a line can push your pick a long way.',
      'Driving pays nothing, but choosing who moves first can flip the ranking.',
      'A late final contract is safer, but the race may end before you sign it.',
    ] },
  ],
};
