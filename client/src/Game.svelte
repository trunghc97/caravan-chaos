<script lang="ts">
  import { CARAVANS, legalActions, RULES, type Action, type CaravanId, type MarkType } from '@caravan/rules-engine';
  import type { Snippet } from 'svelte';
  import type { BoardState, Spot } from './board3d/scene.js';
  import { CARAVAN_LOOKS } from './caravans.js';
  import Diorama from './Diorama.svelte';
  import { t } from './i18n.svelte.js';
  import Ledger from './Ledger.svelte';
  import MarkIcon from './MarkIcon.svelte';
  import type { Match } from './match.js';
  import Rulebook from './Rulebook.svelte';
  import Sheet from './Sheet.svelte';
  import Toasts from './Toasts.svelte';
  import CaravanIcon from './CaravanIcon.svelte';

  interface Props {
    match: Match;
    onexit: () => void;
    /** Nút hiện khi ván xong. */
    after: Snippet;
    banner?: string | null;
  }
  const { match, onexit, after, banner = null }: Props = $props();

  const stage = $derived(match.stage);
  const view = $derived(stage.view);
  const me = $derived(view.players[match.you]!);
  const name = (seat: number) => (seat === match.you ? t('you') : match.seats[seat]?.name ?? '');
  const legal = $derived(stage.playing ? [] : legalActions(view, match.you));
  const can = (type: Action['type'], caravan: CaravanId) => legal.some((action) => action.type === type && 'caravan' in action && action.caravan === caravan);
  const over = $derived(view.winners !== null && !stage.playing);

  let sheet = $state<'ledger' | 'rules' | null>(null);
  let game: HTMLElement;
  let field = $state<HTMLElement | null>(null);

  /** Đang chọn một đoàn hoặc một ô, không bao giờ cả hai. */
  let caravan = $state<CaravanId | null>(null);
  let space = $state<number | null>(null);
  const pickCaravan = (next: CaravanId) => { caravan = caravan === next ? null : next; space = null; };
  const pickSpace = (next: number) => { space = space === next ? null : next; caravan = null; };
  const clear = () => { caravan = null; space = null; };

  // Đổi ngày là bàn cờ đổi; bỏ lựa chọn để không đi nhầm theo thế cờ cũ.
  $effect(() => {
    void view.day;
    clear();
  });

  function act(action: Action) {
    match.act(action);
    clear();
  }

  const canMark = (mark: MarkType) => legal.some((action) => action.type === 'route_mark' && action.space === space && action.mark === mark);
  const markProblem = $derived(space === null || canMark('oasis') ? null
    : view.marks.some((mark) => mark.space === space) ? t('mark_taken')
    : me.marksUsed >= RULES.marksPerDay ? t('mark_used') : t('mark_wait'));

  const board = $derived.by((): BoardState => {
    const from = caravan === null ? -1 : stage.spaces.findIndex((stack) => stack.includes(caravan!));
    const reach = caravan === null || stage.playing || !view.bag.includes(caravan) ? []
      : Array.from({ length: RULES.maxSteps - RULES.minSteps + 1 }, (_, index) => Math.min(RULES.finish, from + RULES.minSteps + index));
    return { spaces: stage.spaces, marks: view.marks, caravan: stage.playing ? stage.dice?.caravan ?? null : caravan, space, hints: [...new Set(reach)], ranks: true };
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
  const mine = $derived(legal.length > 0);
  const status = $derived(banner ?? (view.winners !== null ? t('game_over') : view.active === match.you ? t('your_turn') : t('turn_of', { name: name(view.active) })));
  const spaceName = (index: number) => (index === 0 ? t('start_space') : index === RULES.finish ? t('finish_space') : t('space_label', { space: index }));
</script>

{#snippet spaces(spots: readonly Spot[])}
  {#each spots as spot, index (index)}
    {@const mark = view.marks.find((entry) => entry.space === index)}
    <button
      class="space"
      style:left="{spot.x}px" style:top="{spot.y}px" style:width="{spot.width}px" style:height="{spot.height}px"
      disabled={index === 0 || index === RULES.finish || over}
      aria-pressed={space === index}
      aria-label={[spaceName(index), ...(mark ? [t(mark.type)] : []), ...stage.spaces[index]!.map((id) => CARAVAN_LOOKS[id].name)].join(', ')}
      onclick={() => pickSpace(index)}
    ></button>
  {/each}
{/snippet}

<main class="game" bind:this={game}>
  {#if field !== null}<Diorama {board} {frame} watch={field} overlay={spaces} />{/if}

  <header>
    <button class="icon-button" aria-label={t('back')} onclick={onexit}>
      <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <div class="status" class:mine>
      <small>{t('day', { day: view.day })}</small>
      <strong>{status}</strong>
      {#if secondsLeft !== null && banner === null}<span class="clock" class:hurry={secondsLeft <= 10}>{secondsLeft}</span>{/if}
    </div>
    <button class="icon-button" aria-label={t('how_to_play')} onclick={() => (sheet = 'rules')}>?</button>
    <button class="icon-button" aria-label={t('ledger')} onclick={() => (sheet = 'ledger')}>
      <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M5 4h14v16H5zM9 9h6M9 13h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
  </header>

  <button class="players" aria-label={t('ledger')} onclick={() => (sheet = 'ledger')}>
    {#each view.order as seat (seat)}
      <span class="player" class:active={view.winners === null && view.active === seat} class:offline={match.seats[seat]?.kind === 'human' && !match.seats[seat].connected}>
        <span>{name(seat)}</span>
        <b>{view.players[seat]!.coins}</b>
      </span>
    {/each}
  </button>

  <div class="track" bind:this={field}></div>
  <div class="messages"><Toasts {stage} you={match.you} {name} /></div>

  <section class="dock">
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
      <div class="actions">
        {#if space !== null}
          {#if markProblem !== null}
            <p>{markProblem}</p>
          {:else}
            <button class="plank oasis" onclick={() => act({ type: 'route_mark', space: space!, mark: 'oasis' })}><i><MarkIcon mark="oasis" /></i><span>{t('oasis')}<small>+1 · {t('space_label', { space })}</small></span></button>
            <button class="plank mirage" onclick={() => act({ type: 'route_mark', space: space!, mark: 'mirage' })}><i><MarkIcon mark="mirage" /></i><span>{t('mirage')}<small>−1 · {t('space_label', { space })}</small></span></button>
          {/if}
          <button class="plank cancel" aria-label={t('cancel')} onclick={clear}>✕</button>
        {:else if caravan !== null}
          {@const look = CARAVAN_LOOKS[caravan]}
          <button class="plank wind" disabled={!can('draw_wind', caravan)} aria-label={t('draw_for', { caravan: look.name })} onclick={() => act({ type: 'draw_wind', caravan: caravan! })}>
            <span>{t('wind')}<small>{t('wind_range', { min: RULES.minSteps, max: RULES.maxSteps })}</small></span>
          </button>
          <button class="plank" disabled={!can('leg_contract', caravan)} aria-label={t('leg_for', { caravan: look.name, cost: RULES.leg.cost })} onclick={() => act({ type: 'leg_contract', caravan: caravan! })}>
            <span>{t('leg')} <em>−{RULES.leg.cost}</em><small>{me.legContracts.includes(caravan) ? '✓' : t('leg_pays', { first: RULES.leg.payouts[0], second: RULES.leg.payouts[1] })}</small></span>
          </button>
          <button class="plank" disabled={!can('final_contract', caravan)} aria-label={t('final_for', { caravan: look.name, cost: RULES.final.cost })} onclick={() => act({ type: 'final_contract', caravan: caravan! })}>
            <span>{t('final')} <em>−{RULES.final.cost}</em><small>{me.finalContracts.includes(caravan) ? '✓' : t('final_pays', { first: RULES.final.payouts[0], second: RULES.final.payouts[1], third: RULES.final.payouts[2] })}</small></span>
          </button>
        {:else}
          <p>{mine ? (me.marksUsed < RULES.marksPerDay ? t('pick_hint') : t('pick_hint_no_mark')) : view.active === match.you ? '' : t('wait_hint', { name: name(view.active) })}</p>
        {/if}
      </div>
      <div class="caravans">
        {#each CARAVANS as id (id)}
          <button class="caravan" class:moved={!view.bag.includes(id)} aria-pressed={caravan === id} aria-label={t('select_caravan', { caravan: CARAVAN_LOOKS[id].name })} style:--color={CARAVAN_LOOKS[id].color} onclick={() => pickCaravan(id)}>
            <i><CaravanIcon caravan={id} /></i>
            <span>{CARAVAN_LOOKS[id].name}</span>
            {#if me.legContracts.includes(id)}<b class="seal leg" title={t('leg_contracts')}></b>{/if}
            {#if me.finalContracts.includes(id)}<b class="seal final" title={t('final_contracts')}></b>{/if}
          </button>
        {/each}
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
  header .icon-button { width: 44px; height: 44px; border-radius: 8px; background: var(--wood); box-shadow: inset 0 2px 0 rgb(255 226 170 / 22%), 0 3px 0 #3b2414; }
  .status { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 2px 12px; border-radius: 8px; background: rgb(42 27 17 / 88%); line-height: 1.1; }
  .status small { padding-right: 9px; border-right: 1px solid rgb(248 233 200 / 30%); font-size: 13.5px; white-space: nowrap; }
  .status strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16.5px; }
  .status.mine strong { color: var(--gold); }
  .clock { min-width: 32px; padding: 3px 6px; border-radius: 5px; background: rgb(248 233 200 / 16%); text-align: center; font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .clock.hurry { background: var(--spice); }

  .players { grid-area: players; display: flex; gap: 5px; text-align: left; }
  .player { flex: 1; min-width: 0; display: flex; justify-content: space-between; gap: 4px; padding: 4px 9px; border-radius: 6px; background: rgb(42 27 17 / 80%); font-size: 14.5px; border: 2px solid transparent; }
  .player span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .player b { color: var(--gold); font-variant-numeric: tabular-nums; }
  .player.active { border-color: var(--gold); }
  .player.offline { opacity: 0.55; }

  .track { grid-area: field; margin: 4px 2px; }
  .messages { grid-area: field; z-index: 2; padding-top: 4px; }

  .dock { grid-area: dock; width: 100%; max-width: 560px; margin: 0 auto; padding: 8px; border-radius: 12px; background: #4a2f1b; border: 2px solid #7d5734; box-shadow: 0 -2px 14px rgb(44 24 8 / 35%); }
  .actions { display: flex; align-items: stretch; gap: 6px; min-height: 54px; margin-bottom: 8px; }
  .actions p { flex: 1; align-self: center; text-align: center; text-wrap: balance; font-size: 15px; font-weight: 600; line-height: 1.25; }
  .plank { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 0; padding: 3px 4px 6px; border-radius: 7px; background: #d9b87c; color: var(--ink); box-shadow: inset 0 2px 0 rgb(255 244 214 / 55%), inset 0 -4px 0 rgb(84 50 20 / 38%); font-size: 15.5px; font-weight: 800; line-height: 1.1; }
  .plank small { display: block; margin-top: 2px; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
  .plank em { font-style: normal; color: #8f2f1c; }
  .plank i { width: 24px; flex: none; }
  .plank.wind { background: var(--gold); }
  .plank.oasis { background: #5c8450; color: #fff8e4; }
  .plank.mirage { background: #a9452f; color: #fff8e4; }
  .plank.cancel { flex: 0 0 48px; background: #7d5734; color: var(--cream); }
  .plank:active:not(:disabled) { transform: translateY(2px); box-shadow: inset 0 3px 0 rgb(84 50 20 / 30%); }
  .plank:disabled { background: #6b4c30; color: rgb(248 233 200 / 62%); box-shadow: none; }
  .plank:disabled em { color: inherit; }

  .caravans { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
  .caravan { position: relative; display: grid; justify-items: center; padding: 2px 0 4px; border-radius: 7px; background: #67452a; border: 2px solid transparent; border-bottom: 4px solid var(--color); font-size: clamp(11px, 3.2cqw, 12.5px); font-weight: 700; line-height: 1.1; }
  .caravan span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .caravan i { width: min(100%, 62px); margin-bottom: -3px; }
  .caravan[aria-pressed='true'] { background: #8d6440; border-color: var(--gold); }
  .caravan.moved i { opacity: 0.55; filter: grayscale(0.6); }
  .caravan.moved span { opacity: 0.7; }
  /* Con dấu sáp: hợp đồng bạn đang giữ. */
  .seal { position: absolute; top: 3px; width: 13px; height: 13px; border-radius: 50%; border: 2px solid #2a1b11; }
  .seal.leg { left: 4px; background: var(--cream); }
  .seal.final { right: 4px; background: #c9452c; }

  .result { display: grid; gap: 10px; padding: 12px 16px; border-radius: 8px; background: var(--paper); color: var(--ink); }
  .result h2 { font-size: 25px; text-align: center; line-height: 1.1; }
  .result ol { list-style: none; padding: 0; font-size: 17px; }
  .result li { display: flex; justify-content: space-between; padding: 3px 10px; border-radius: 5px; }
  .result .winner { background: #f0c873; font-weight: 700; }
  .after { display: flex; gap: 8px; }
  .after :global(> *) { flex: 1; }
  .after :global(.quiet) { background: #d8c08e; color: var(--ink); }
</style>
