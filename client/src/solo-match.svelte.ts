import { BOT_NAMES, chooseAction, type BotLevel } from '@caravan/bots';
import { RELEASE, type SeatView } from '@caravan/protocol';
import { applyAction, createGame, legalActions, playerView, Rng, rngFromSeed, type Action, type GameState, type Step } from '@caravan/rules-engine';
import type { Match } from './match.js';
import { Stage } from './stage.svelte.js';
import { load, store } from './storage.js';

export interface SoloConfig {
  readonly opponents: number;
  readonly level: BotLevel;
}

interface SavedGame {
  readonly release: string;
  readonly config: SoloConfig;
  readonly seed: string;
  readonly state: GameState;
}

/** Ván đang dở; bản lưu của release khác bị bỏ vì luật có thể đã đổi. */
export function savedGame(): SavedGame | null {
  const saved = load<SavedGame>('solo');
  return saved?.release === RELEASE ? saved : null;
}

const newSeed = () => crypto.getRandomValues(new Uint32Array(2)).join('-');

/** Ván một người với bot, chạy trọn trên máy, không cần mạng. */
export class SoloMatch implements Match {
  readonly you = 0;
  readonly turnEndsAt = null;
  readonly seats: readonly SeatView[];
  readonly stage: Stage;
  private state: GameState;
  private disposed = false;

  private constructor(private readonly game: SavedGame, opening: Step['events'], speed: number) {
    this.state = game.state;
    this.seats = [
      { name: '', kind: 'human', connected: true },
      ...BOT_NAMES.slice(0, game.config.opponents).map((name): SeatView => ({ name, kind: 'bot', connected: true })),
    ];
    this.stage = new Stage(playerView(this.state), this.you, speed);
    if (opening.length > 0) this.stage.push(playerView(this.state), opening);
    this.save();
    void this.runBots();
  }

  static start(config: SoloConfig, options: { seed?: string; speed?: number } = {}): SoloMatch {
    const seed = options.seed ?? newSeed();
    const { state, events } = createGame(config.opponents + 1, rngFromSeed(seed));
    return new SoloMatch({ release: RELEASE, config, seed, state }, events, options.speed ?? 1);
  }

  static resume(saved: SavedGame): SoloMatch {
    return new SoloMatch(saved, [], 1);
  }

  get config(): SoloConfig {
    return this.game.config;
  }

  act(action: Action): void {
    if (this.disposed || this.stage.playing || legalActions(this.state, this.you).length === 0) return;
    this.apply(action);
    void this.runBots();
  }

  /** Gợi ý là nước mà bot Khó sẽ chọn, tính từ đúng những gì người chơi thấy. */
  suggest(): Action | null {
    if (this.disposed || this.stage.playing || legalActions(this.state, this.you).length === 0) return null;
    const random = new Rng(rngFromSeed(`${this.game.seed}:${this.state.version}:hint`)).random;
    return chooseAction(playerView(this.state), this.you, 'hard', random);
  }

  dispose(): void {
    this.disposed = true;
    this.stage.dispose();
  }

  private apply(action: Action): void {
    const { state, events } = applyAction(this.state, this.state.active, action);
    this.state = state;
    this.save();
    this.stage.push(playerView(state), events);
  }

  private async runBots(): Promise<void> {
    while (true) {
      await this.stage.idle();
      const { active, version, winners } = this.state;
      if (this.disposed || winners !== null || active === this.you) return;
      // Ngẫu nhiên của bot suy từ seed và số thứ tự nước đi, nên mở lại ván đang dở bot vẫn đi như cũ.
      const random = new Rng(rngFromSeed(`${this.game.seed}:${version}`)).random;
      this.apply(chooseAction(playerView(this.state), active, this.config.level, random));
    }
  }

  private save(): void {
    store('solo', this.state.winners === null ? { ...this.game, state: this.state } satisfies SavedGame : null);
  }
}
