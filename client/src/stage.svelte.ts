import { RULES, type CaravanId, type GameEvent, type PlayerView, type Spaces } from '@caravan/rules-engine';

export interface LogEntry {
  readonly id: number;
  readonly event: GameEvent;
}

/** Việc lớn (ngày mới, trả hợp đồng) hiện trên bàn đấu rồi tự tắt; việc nhỏ được kể ở thanh dưới, không che đường đua. */
export type Toast = LogEntry;

export interface Dice {
  readonly caravan: CaravanId;
  readonly steps: number;
  readonly rolling: boolean;
}

const LOG_SIZE = 80;
/** Thời gian xe đi một ô; khớp với `TRAVEL` của sa bàn. */
const STEP_MS = 300;
const TOAST_MS = 4_200;

/**
 * Diễn lại từng sự kiện cho người xem. Luật không nằm ở đây: `push` nhận kết quả đã có (từ engine hoặc server) và chỉ
 * quyết định hiện nó nhanh hay chậm. `speed` 0 bỏ mọi chờ đợi (test).
 */
export class Stage {
  /** Trạng thái đang hiện; chậm hơn trạng thái thật trong lúc diễn. */
  view: PlayerView = $state.raw()!;
  spaces: Spaces = $state.raw()!;
  dice = $state.raw<Dice | null>(null);
  toast = $state.raw<Toast | null>(null);
  log = $state.raw<readonly LogEntry[]>([]);
  playing = $state(false);

  private readonly queue: { view: PlayerView; events: readonly GameEvent[] }[] = [];
  private nextId = 0;
  private disposed = false;
  private idleWaiters: (() => void)[] = [];
  private skipping = false;
  private wake: (() => void) | null = null;

  constructor(view: PlayerView, private readonly you: number, private readonly speed = 1) {
    this.view = view;
    this.spaces = view.spaces;
  }

  push(view: PlayerView, events: readonly GameEvent[]): void {
    this.queue.push({ view, events });
    if (!this.playing) void this.run();
  }

  /** Xong khi không còn gì để diễn. */
  idle(): Promise<void> {
    return this.playing ? new Promise((resolve) => this.idleWaiters.push(resolve)) : Promise.resolve();
  }

  /**
   * Bỏ qua phần diễn cho tới lượt mình. Dừng lại ở lúc trả hợp đồng: tiền đổi thì người chơi phải được thấy.
   * Chỉ đổi nhịp hiện, không đổi kết quả.
   */
  skip(): void {
    if (!this.playing) return;
    this.skipping = true;
    this.wake?.();
  }

  dispose(): void {
    this.disposed = true;
    this.wake?.();
  }

  private async run(): Promise<void> {
    this.playing = true;
    for (let next = this.queue.shift(); next !== undefined && !this.disposed; next = this.queue.shift()) {
      for (const event of next.events) {
        const entry = { id: this.nextId++, event };
        this.log = [entry, ...this.log].slice(0, LOG_SIZE);
        // Tụt lại quá xa (vừa quay lại ứng dụng) thì hiện thẳng kết quả.
        if (this.queue.length < 3) await this.show(entry);
      }
      this.view = next.view;
      this.spaces = next.view.spaces;
      if (next.view.active === this.you || next.view.winners !== null) this.skipping = false;
    }
    this.playing = false;
    for (const resolve of this.idleWaiters.splice(0)) resolve();
  }

  private async show(entry: LogEntry): Promise<void> {
    const { event } = entry;
    switch (event.type) {
      case 'wind':
        return this.showWind(event);
      case 'leg_settled':
      case 'final_settled':
        this.skipping = false;
        this.announce(entry);
        return this.wait(2_800);
      case 'day_started':
        this.announce(entry);
        return this.wait(2_000);
      case 'leg_contract':
      case 'final_contract':
      case 'route_mark':
        // Nước của chính mình thì người chơi đã biết, không bắt chờ.
        return event.seat === this.you ? undefined : this.wait(1_200);
      default:
        return undefined;
    }
  }

  private async showWind(event: Extract<GameEvent, { type: 'wind' }>): Promise<void> {
    this.dice = { caravan: event.caravan, steps: event.steps, rolling: true };
    await this.wait(650);
    this.dice = { ...this.dice, rolling: false };
    await this.wait(350);
    const landing = Math.min(RULES.finish, event.from + event.steps);
    this.moveGroup(event.moved, landing);
    // Xe cùng nhóm nối đuôi nhau nên xe cuối tới sau.
    await this.wait((landing - event.from) * STEP_MS + 250 + (event.moved.length - 1) * 150);
    if (event.to !== landing) {
      await this.wait(300);
      this.moveGroup(event.moved, event.to);
      await this.wait(STEP_MS);
    }
    await this.wait(450);
    this.dice = null;
  }

  /** Người chơi đã đọc xong: tắt thông báo và diễn tiếp ngay. */
  dismiss(): void {
    this.toast = null;
    this.wake?.();
  }

  private announce(entry: Toast): void {
    if (this.speed === 0 || this.disposed) return;
    this.toast = entry;
    setTimeout(() => {
      if (this.toast?.id === entry.id) this.toast = null;
    }, TOAST_MS * this.speed);
  }

  private moveGroup(group: readonly CaravanId[], to: number): void {
    this.spaces = this.spaces.map((stack, space) => {
      const rest = stack.filter((caravan) => !group.includes(caravan));
      return space === to ? [...rest, ...group] : rest;
    });
  }

  private wait(ms: number): Promise<void> {
    if (this.speed === 0 || this.disposed || this.skipping) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.wake = null;
        resolve();
      };
      const timer = setTimeout(done, ms * this.speed);
      this.wake = done;
    });
  }
}
