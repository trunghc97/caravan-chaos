<script lang="ts">
  import {
    canDrawWind, canPlaceMark, canSignFinal, canSignLeg, CARAVANS, legalActions, RULES, standings, type Action, type CaravanId, type MarkType,
  } from '@caravan/rules-engine';
  import type { Snippet } from 'svelte';
  import type { BoardState, Spot } from './board3d/scene.js';
  import { CARAVAN_LOOKS } from './caravans.js';
  import CaravanIcon from './CaravanIcon.svelte';
  import { describe } from './describe.js';
  import Coach, { type CoachStep } from './Coach.svelte';
  import Diorama from './Diorama.svelte';
  import { t } from './i18n.svelte.js';
  import Ledger from './Ledger.svelte';
  import MarkIcon from './MarkIcon.svelte';
  import type { Match } from './match.js';
  import Rulebook from './Rulebook.svelte';
  import Seal from './Seal.svelte';
  import Sheet from './Sheet.svelte';
  import { load, store } from './storage.js';
  import Toasts from './Toasts.svelte';
  import VerbIcon, { type Verb } from './VerbIcon.svelte';

  interface Props {
    match: Match;
    onexit: () => void;
    /** Nút hiện khi ván xong. */
    after: Snippet;
    banner?: string | null;
  }
  const { match, onexit, after, banner = null }: Props = $props();

  const VERBS: readonly Verb[] = ['drive', 'leg', 'final', 'mark'];
  const ACTION_TYPES = { drive: 'draw_wind', leg: 'leg_contract', final: 'final_contract' } as const;

  const stage = $derived(match.stage);
  const view = $derived(stage.view);
  const me = $derived(view.players[match.you]!);
  const name = (seat: number) => (seat === match.you ? t('you') : match.seats[seat]?.name ?? '');
  const legal = $derived(stage.playing ? [] : legalActions(view, match.you));
  const mine = $derived(legal.length > 0);
  const over = $derived(view.winners !== null && !stage.playing);

  let sheet = $state<'ledger' | 'rules' | null>(null);
  let game: HTMLElement;
  let field = $state<HTMLElement | null>(null);

  /** Một lượt: chọn việc, chọn đích (đoàn hoặc ô), xem trước, rồi xác nhận. Chưa xác nhận thì chưa có gì xảy ra. */
  let verb = $state<Verb>('drive');
  let caravan = $state<CaravanId | null>(null);
  let space = $state<number | null>(null);
  let mark = $state<MarkType>('oasis');

  const pickVerb = (next: Verb) => {
    verb = next;
    if (next === 'mark') caravan = null;
    else space = null;
  };
  const pickCaravan = (next: CaravanId) => {
    if (verb === 'mark') pickVerb('drive');
    caravan = caravan === next ? null : next;
  };
  const pickSpace = (next: number) => {
    pickVerb('mark');
    space = space === next ? null : next;
  };
  const clear = () => { verb = 'drive'; caravan = null; space = null; };

  // Đổi ngày là bàn cờ đổi; bỏ lựa chọn để không đi nhầm theo thế cờ cũ.
  $effect(() => {
    void view.day;
    clear();
  });

  const allowed = (which: Verb, id: CaravanId) => (which === 'drive' ? canDrawWind(view, id) : which === 'leg' ? canSignLeg(view, match.you, id) : canSignFinal(view, match.you, id));
  const openSpaces = $derived(stage.spaces.flatMap((_, index) => (canPlaceMark(view, match.you, index) ? [index] : [])));
  const usable = (which: Verb) => (which === 'mark' ? openSpaces.length > 0 : CARAVANS.some((id) => allowed(which, id)));
  const left = (which: Verb) => (which === 'leg' ? RULES.leg.max - me.legContracts.length : which === 'final' ? RULES.final.max - me.finalContracts.length : RULES.marksPerDay - me.marksUsed);

  const action = $derived.by((): Action | null => {
    if (verb === 'mark') return space === null ? null : { type: 'route_mark', space, mark };
    return caravan === null ? null : { type: ACTION_TYPES[verb], caravan };
  });
  const ready = $derived(mine && action !== null && (action.type === 'route_mark' ? openSpaces.includes(action.space) : allowed(verb, action.caravan)));

  /** Vì sao lựa chọn hiện tại không dùng được; `null` khi dùng được hoặc chưa chọn gì. */
  const problem = $derived.by((): string | null => {
    if (verb === 'mark') {
      if (me.marksUsed >= RULES.marksPerDay) return t('mark_used');
      return space === null || openSpaces.includes(space) ? null : t('mark_taken');
    }
    if (caravan !== null && allowed(verb, caravan)) return null;
    if (verb === 'drive') return caravan === null ? null : t('no_moved', { caravan: CARAVAN_LOOKS[caravan].name });
    if (caravan !== null && (verb === 'leg' ? me.legContracts : me.finalContracts).includes(caravan)) return t('no_signed', { caravan: CARAVAN_LOOKS[caravan].name });
    if (left(verb) <= 0) return t('no_bets_left');
    return me.coins < RULES[verb].cost ? t('no_coins') : null;
  });

  /** Điều sẽ xảy ra nếu xác nhận, nói bằng lời. */
  const preview = $derived.by((): string => {
    if (problem !== null) return problem;
    if (action === null) return t(`ask_${verb}`);
    if (action.type === 'route_mark') return t(`tell_${action.mark}`, { space: action.space });
    if (action.type === 'leg_contract') return t('tell_leg', { first: RULES.leg.payouts[0], second: RULES.leg.payouts[1] });
    if (action.type === 'final_contract') return t('tell_final', { first: RULES.final.payouts[0], second: RULES.final.payouts[1], third: RULES.final.payouts[2] });
    const queue = stage.spaces.find((stack) => stack.includes(action.caravan))!;
    const pushed = queue.slice(queue.indexOf(action.caravan) + 1).map((id) => CARAVAN_LOOKS[id].name);
    const run = t('tell_drive', { caravan: CARAVAN_LOOKS[action.caravan].name, min: RULES.minSteps, max: RULES.maxSteps });
    return pushed.length === 0 ? run : `${run} ${t('tell_push', { names: pushed.join(', ') })}`;
  });
  /** Thanh dưới kể lại việc đang diễn ra; chưa lộ số khi xúc xắc còn lăn. */
  const story = $derived.by((): string => {
    const event = stage.log[0]?.event;
    if (event === undefined) return '';
    if (event.type === 'wind' && stage.dice?.rolling) return t('ev_rolling', { name: name(event.seat), caravan: CARAVAN_LOOKS[event.caravan].name });
    return describe(event, name);
  });
  const confirmLabel = $derived(verb === 'drive' ? t('do_drive') : verb === 'mark' ? t('do_mark') : t('do_bet', { cost: RULES[verb].cost }));

  function confirm() {
    if (!ready || action === null) return;
    match.act(action);
    clear();
    if (coach !== null) endCoach();
  }

  function suggest() {
    const next = match.suggest?.() ?? null;
    if (next === null) return;
    if (next.type === 'route_mark') {
      pickVerb('mark');
      ({ space, mark } = next);
    } else {
      pickVerb(VERBS.find((entry) => entry !== 'mark' && ACTION_TYPES[entry] === next.type)!);
      caravan = next.caravan;
    }
  }

  // Hướng dẫn chỉ hiện ở lượt đầu tiên của ván đầu tiên.
  let coach = $state<CoachStep | null>(null);
  let coached = load<boolean>('coached') === true;
  $effect(() => {
    if (!mine || coached) return;
    coached = true;
    coach = 'goal';
  });
  function endCoach() {
    coach = null;
    store('coached', true);
  }

  const ranks = $derived(new Map(standings(stage.spaces).map((entry, index) => [entry.caravan, index + 1])));
  const board = $derived.by((): BoardState => {
    const { dice, playing, spaces } = stage;
    let hints: readonly number[] = [];
    if (!playing && !over && verb === 'mark') hints = mine ? openSpaces.filter((index) => index !== space) : [];
    else if (!playing && verb === 'drive' && caravan !== null && allowed('drive', caravan)) {
      const from = spaces.findIndex((stack) => stack.includes(caravan!));
      hints = [...new Set(Array.from({ length: RULES.maxSteps - RULES.minSteps + 1 }, (_, index) => Math.min(RULES.finish, from + RULES.minSteps + index)))];
    }
    return {
      spaces, marks: view.marks, hints, ranks: true,
      caravan: playing ? dice?.caravan ?? null : caravan,
      space: playing ? null : space,
      ghost: !playing && action?.type === 'route_mark' && problem === null ? { space: action.space, type: action.mark } : null,
      die: dice === null ? null : { caravan: dice.caravan, value: dice.steps, rolling: dice.rolling },
    };
  });

  const frame = () => {
    const outer = game.getBoundingClientRect();
    const inner = field!.getBoundingClientRect();
    return { x: inner.x - outer.x, y: inner.y - outer.y, width: inner.width, height: inner.height };
  };

  let now = $state(Date.now());
  $effect(() => {
    if (match.turnEndsAt === null) return;
    now = Date.now();
    const timer = setInterval(() => (now = Date.now()), 500);
    return () => clearInterval(timer);
  });
  const secondsLeft = $derived(match.turnEndsAt === null || over || match.seats[view.active]?.kind === 'bot' ? null : Math.max(0, Math.ceil((match.turnEndsAt - now) / 1000)));
  const status = $derived(banner ?? (view.winners !== null ? t('game_over') : view.active === match.you ? t('your_turn') : t('turn_of', { name: name(view.active) })));
  const spaceName = (index: number) => (index === 0 ? t('start_space') : index === RULES.finish ? t('finish_space') : t('space_label', { space: index }));
</script>

{#snippet touch(spots: readonly Spot[], wagons: Partial<Record<CaravanId, Spot>>)}
  {#each spots as spot, index (index)}
    {@const placed = view.marks.find((entry) => entry.space === index)}
    <button
      class="space"
      style:left="{spot.x}px" style:top="{spot.y}px" style:width="{spot.width}px" style:height="{spot.height}px"
      disabled={index === 0 || index === RULES.finish || over}
      aria-pressed={space === index}
      aria-label={[spaceName(index), ...(placed ? [t(placed.type)] : []), ...stage.spaces[index]!.map((id) => CARAVAN_LOOKS[id].name)].join(', ')}
      onclick={() => pickSpace(index)}
    ></button>
  {/each}
  {#if !over && verb !== 'mark'}
    <!-- Lối tắt cho ngón tay; bàn phím và trình đọc màn hình dùng khay đoàn xe bên dưới. -->
    {#each CARAVANS as id (id)}
      {@const spot = wagons[id]}
      {#if spot}<button class="space" tabindex="-1" aria-hidden="true" style:left="{spot.x}px" style:top="{spot.y}px" style:width="{spot.width}px" style:height="{spot.height}px" onclick={() => pickCaravan(id)}></button>{/if}
    {/each}
  {/if}
{/snippet}

<main class="game" bind:this={game}>
  {#if field !== null}<Diorama {board} {frame} watch={field} overlay={touch} />{/if}

  <header>
    <button class="icon-button" aria-label={t('back')} onclick={onexit}>
      <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <div class="status" class:mine={mine && banner === null} aria-live="polite">
      <small>{t('day', { day: view.day })}</small>
      <strong>{status}</strong>
      {#if secondsLeft !== null && banner === null}<span class="clock" class:hurry={secondsLeft <= 10} aria-hidden="true">{secondsLeft}</span>{/if}
    </div>
    <button class="icon-button" aria-label={t('how_to_play')} onclick={() => (sheet = 'rules')}>?</button>
    <button class="icon-button" aria-label={t('ledger')} onclick={() => (sheet = 'ledger')}>
      <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M5 4h14v16H5zM9 9h6M9 13h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
  </header>

  <div class="players" class:lit={coach === 'goal'}>
    {#each view.order as seat (seat)}
      {@const player = view.players[seat]!}
      <button
        class="player" class:you={seat === match.you} class:active={view.winners === null && view.active === seat}
        class:offline={match.seats[seat]?.kind === 'human' && !match.seats[seat].connected}
        aria-label={t('player_summary', { name: name(seat), coins: player.coins })} onclick={() => (sheet = 'ledger')}
      >
        <span class="who"><span>{name(seat)}</span><b>{player.coins}</b></span>
        <span class="seals">
          {#each player.legContracts as id (id)}<i><Seal caravan={id} kind="leg" /></i>{/each}
          {#each player.finalContracts as id (id)}<i><Seal caravan={id} kind="final" /></i>{/each}
        </span>
      </button>
    {/each}
  </div>

  <div class="track" bind:this={field}></div>
  <div class="messages"><Toasts {stage} you={match.you} {name} /></div>
  {#if coach !== null && !over}<div class="guide"><Coach bind:step={coach} ondone={endCoach} /></div>{/if}

  <section class="dock" class:mine>
    {#if over}
      <div class="result">
        <h2>{view.winners!.length === 1 && view.winners![0] === match.you ? t('win_you') : t('win_other', { names: view.winners!.map(name).join(', ') })}</h2>
        <ol>
          {#each view.players.map((player, seat) => ({ seat, coins: player.coins })).sort((a, b) => b.coins - a.coins) as { seat, coins } (seat)}
            <li class:winner={view.winners!.includes(seat)}><span>{name(seat)}</span><b>{t('dinar', { coins })}</b></li>
          {/each}
        </ol>
        <div class="after">{@render after()}</div>
      </div>
    {:else}
      <div class="verbs" role="group" aria-label={t('choose_action')} class:lit={coach === 'verbs'}>
        {#each VERBS as entry (entry)}
          <button class="verb" class:spent={!usable(entry)} aria-pressed={verb === entry} onclick={() => pickVerb(entry)}>
            <i><VerbIcon verb={entry} /></i>
            <span>{t(`verb_${entry}`)}</span>
            <small>{entry === 'drive' ? `${RULES.minSteps}–${RULES.maxSteps}` : left(entry) > 0 ? t('left_today', { count: left(entry) }) : t('none_left')}</small>
          </button>
        {/each}
      </div>

      <div class="targets">
        {#if verb === 'mark'}
          {#each ['oasis', 'mirage'] as const as kind (kind)}
            <button class="kind {kind}" aria-pressed={mark === kind} onclick={() => (mark = kind)}>
              <i><MarkIcon mark={kind} /></i><span>{t(kind)}</span><b>{kind === 'oasis' ? '+1' : '−1'}</b>
            </button>
          {/each}
        {:else}
          {#each CARAVANS as id (id)}
            {@const fine = allowed(verb, id)}
            <button
              class="caravan" class:dim={!fine} aria-pressed={caravan === id} style:--color={CARAVAN_LOOKS[id].color}
              aria-label={[t('select_caravan', { caravan: CARAVAN_LOOKS[id].name }), t('rank_label', { rank: ranks.get(id)! }), ...(view.bag.includes(id) ? [] : [t('tag_moved')])].join(', ')}
              onclick={() => pickCaravan(id)}
            >
              <b class="rank" class:first={ranks.get(id) === 1}>{ranks.get(id)}</b>
              <i><CaravanIcon caravan={id} /></i>
              <span>{CARAVAN_LOOKS[id].name}</span>
              {#if verb === 'drive' && !fine}<em>{t('tag_moved')}</em>{/if}
              {#if verb !== 'drive' && (verb === 'leg' ? me.legContracts : me.finalContracts).includes(id)}<u><Seal caravan={id} kind={verb} /></u>{/if}
            </button>
          {/each}
        {/if}
      </div>

      <div class="confirm" class:lit={coach === 'confirm'}>
        <p class:problem={problem !== null && action !== null} aria-live="polite">{stage.playing ? story : !mine && action === null ? t('wait_hint', { name: name(view.active) }) : preview}</p>
        {#if stage.playing}
          <button class="button quiet" onclick={() => stage.skip()}>{t('skip')}
            <svg viewBox="0 0 24 24" width="18" aria-hidden="true"><path d="m4 5 8 7-8 7ZM13 5l8 7-8 7Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
          </button>
        {:else if action !== null}
          <button class="button primary" disabled={!ready} onclick={confirm}>{confirmLabel}</button>
        {:else if mine && match.suggest}
          <button class="button quiet" onclick={suggest}>
            <svg viewBox="0 0 24 24" width="19" aria-hidden="true"><path d="M9 17c0-2.5-3-3.5-3-7.5a6 6 0 0 1 12 0c0 4-3 5-3 7.5ZM10 21h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
            {t('suggest')}
          </button>
        {/if}
      </div>
    {/if}
  </section>
</main>

{#if sheet === 'ledger'}
  <Sheet title={t('ledger')} onclose={() => (sheet = null)}><Ledger {match} {name} /></Sheet>
{:else if sheet === 'rules'}
  <Sheet title={t('how_to_play')} onclose={() => (sheet = null)}><Rulebook /></Sheet>
{/if}

<style>
  .game {
    position: relative;
    display: grid;
    grid-template: 'header' auto 'players' auto 'field' minmax(0, 1fr) 'dock' auto / minmax(0, 1fr);
    gap: 6px;
    height: 100dvh;
    overflow: hidden;
    padding: calc(var(--safe-top) + 6px) calc(var(--safe-right) + 8px) calc(var(--safe-bottom) + 8px) calc(var(--safe-left) + 8px);
  }
  /* HUD nổi trên sa bàn; chỗ trống để chạm xuyên xuống các ô. */
  .game > :global(:not(.diorama)) { position: relative; }
  .track, .messages { pointer-events: none; }
  .space { position: absolute; border-radius: 14%; }

  header { grid-area: header; display: flex; align-items: center; gap: 6px; }
  header .icon-button { background: var(--paper); color: var(--ink); box-shadow: var(--lift); }
  .status { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 2px 8px 2px 14px; border-radius: 14px; background: var(--paper); color: var(--ink); box-shadow: var(--lift); line-height: 1.1; transition: background 0.2s; }
  .status small { font-size: 14px; font-weight: 600; color: var(--muted); white-space: nowrap; }
  .status strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 17px; }
  .status.mine { background: var(--gold); }
  .status.mine small { color: var(--ink); }
  .clock { min-width: 34px; padding: 4px 6px; border-radius: 9px; background: rgb(45 29 17 / 12%); text-align: center; font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .clock.hurry { background: var(--spice); color: var(--cream); }

  .players { grid-area: players; display: flex; gap: 5px; border-radius: 12px; }
  .player { flex: 1; min-width: 0; display: grid; gap: 2px; align-content: start; min-height: 44px; padding: 3px 7px 4px; border-radius: 12px; background: rgb(255 246 226 / 88%); color: var(--ink); font-size: 14px; line-height: 1.25; text-align: left; box-shadow: var(--lift); border: 2px solid transparent; }
  .who { display: flex; justify-content: space-between; gap: 4px; font-weight: 600; }
  .who span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who b { font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .you .who span { font-weight: 800; }
  .seals { display: flex; gap: 2px; min-height: 14px; }
  .seals i { flex: 0 1 14px; min-width: 0; }
  .player.active { border-color: var(--teal); background: #fffaf0; }
  .player.offline { opacity: 0.6; }

  .track { grid-area: field; margin: 4px 2px; }
  .messages { grid-area: field; z-index: 2; padding-top: 2px; }
  .guide { grid-area: field; z-index: 3; align-self: end; justify-self: center; width: min(100%, 440px); }

  .dock { grid-area: dock; display: grid; gap: 7px; width: 100%; max-width: 560px; margin: 0 auto; padding: 8px; border-radius: 20px; background: var(--paper); color: var(--ink); box-shadow: 0 -2px 0 #fffaf0 inset, 0 6px 20px rgb(70 38 12 / 38%); }
  .lit { outline: 4px solid var(--teal); outline-offset: 2px; border-radius: 14px; }

  .verbs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; padding: 3px; border-radius: 14px; background: #e6cfa2; }
  .verb { display: grid; justify-items: center; align-content: center; min-height: 54px; padding: 3px 1px; border-radius: 11px; font-size: 13.5px; font-weight: 700; line-height: 1.1; white-space: nowrap; }
  .verb i { width: 21px; }
  .verb small { font-size: 12px; font-weight: 600; color: var(--muted); }
  .verb[aria-pressed='true'] { background: var(--teal); color: #fffaf0; box-shadow: 0 2px 0 #1f5653; }
  .verb[aria-pressed='true'] small { color: inherit; }
  .verb.spent:not([aria-pressed='true']) { opacity: 0.6; }

  .targets { display: flex; gap: 5px; height: 76px; }
  .caravan { position: relative; flex: 1 1 0; min-width: 0; display: grid; justify-items: center; align-content: end; padding: 0 0 4px; border-radius: 12px; background: #fffaf0; border: 2px solid #e6cfa2; font-size: clamp(11.5px, 3.3cqw, 13px); font-weight: 700; line-height: 1.1; transition: transform 0.12s; }
  .caravan span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .caravan i { width: min(100%, 72px); margin-bottom: -3px; }
  .caravan[aria-pressed='true'] { border-color: var(--color); box-shadow: 0 0 0 2px var(--color), 0 5px 10px rgb(70 38 12 / 25%); transform: translateY(-3px); }
  .caravan.dim { background: none; }
  .caravan.dim i { opacity: 0.45; filter: grayscale(0.7); }
  .caravan.dim span { color: var(--muted); }
  .rank { position: absolute; z-index: 1; top: 2px; left: 3px; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #e6cfa2; font-size: 13px; line-height: 1; }
  .rank.first { background: var(--gold); }
  .caravan em { position: absolute; top: 26px; padding: 1px 7px; border-radius: 8px; background: var(--ink); color: var(--cream); font-size: 12px; font-style: normal; font-weight: 600; white-space: nowrap; }
  .caravan u { position: absolute; z-index: 1; top: 2px; right: 3px; width: 20px; }

  .kind { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; border-radius: 12px; border: 2px solid #e6cfa2; background: #fffaf0; font-size: 17px; font-weight: 700; }
  .kind i { width: 28px; }
  .kind b { font-size: 21px; }
  .kind.oasis { --color: var(--oasis); color: var(--oasis); }
  .kind.mirage { --color: var(--mirage); color: var(--mirage); }
  .kind[aria-pressed='true'] { border-color: var(--color); background: var(--color); color: #fffaf0; }

  .confirm { display: flex; align-items: center; gap: 10px; height: 50px; padding-left: 6px; }
  .confirm p { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; line-height: 1.2; text-wrap: pretty; }
  .confirm .problem { color: var(--mirage); }
  .confirm .button { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 112px; flex: none; }
  .confirm .quiet { min-width: 0; padding-inline: 14px; }

  .result { display: grid; gap: 10px; padding: 8px 10px; }
  .result h2 { font-size: 27px; text-align: center; line-height: 1.1; }
  .result ol { list-style: none; padding: 0; font-size: 17px; }
  .result li { display: flex; justify-content: space-between; padding: 4px 12px; border-radius: 10px; }
  .result .winner { background: var(--gold); font-weight: 700; }
  .after { display: flex; align-items: center; gap: 8px; }
  .after :global(> *) { flex: 1; }

  /* Màn thấp (360×640): nhường chỗ cho sa bàn. */
  @media (max-height: 700px) {
    .game { gap: 4px; }
    .dock { gap: 5px; padding: 6px; }
    .verb { min-height: 48px; }
    .verb i { width: 18px; }
    .targets { height: 68px; }
    .confirm { height: 46px; }
    .confirm .button { min-height: 44px; }
  }
</style>
