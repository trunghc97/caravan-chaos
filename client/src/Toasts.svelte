<script lang="ts">
  import type { CaravanId, GameEvent } from '@caravan/rules-engine';
  import { CARAVAN_LOOKS } from './caravans.js';
  import { describe } from './describe.js';
  import Dice from './Dice.svelte';
  import { t } from './i18n.svelte.js';
  import MarkIcon from './MarkIcon.svelte';
  import { isMajor, type Stage } from './stage.svelte.js';
  import CaravanIcon from './CaravanIcon.svelte';

  const { stage, you, name }: { stage: Stage; you: number; name: (seat: number) => string } = $props();
  const newest = $derived(stage.toasts.at(-1)?.id);

  const riders = (event: GameEvent): readonly CaravanId[] => {
    switch (event.type) {
      case 'wind': case 'leg_contract': case 'final_contract': return [event.caravan];
      case 'leg_settled': return event.ranking.slice(0, 2);
      case 'final_settled': return event.ranking.slice(0, 3);
      default: return [];
    }
  };
  const title = (event: GameEvent) => (event.type === 'leg_settled' ? t('day_over', { day: event.day })
    : event.type === 'final_settled' ? t('race_over')
    : event.type === 'day_started' ? `${t('day', { day: event.day })} · ${t(`title_${event.event.kind}`)}` : null);
</script>

<div class="toasts" aria-live="polite">
  {#each stage.toasts as { id, event } (id)}
    {@const rolling = event.type === 'wind' && id === newest && stage.dice?.rolling === true}
    <div class="toast" class:major={isMajor(event)}>
      {#if isMajor(event)}
        <h2>{title(event)}</h2>
        {#if event.type === 'day_started'}
          <span class="mark {event.event.mark}"><MarkIcon mark={event.event.mark} /></span>
          <p>{describe(event, name)}</p>
        {:else if event.type === 'leg_settled' || event.type === 'final_settled'}
          <ol>
            {#each riders(event) as caravan, index (caravan)}<li><i><CaravanIcon {caravan} /></i><b>{index + 1}</b> {CARAVAN_LOOKS[caravan].name}</li>{/each}
          </ol>
          <p class="payouts">
            {#each event.payouts.map((amount, seat) => ({ amount, seat })).filter(({ amount }) => amount > 0) as { amount, seat } (seat)}
              <span class:you={seat === you}>{name(seat)} <b>+{amount}</b></span>
            {:else}{t('nobody_paid')}{/each}
          </p>
        {/if}
      {:else}
        {#each riders(event) as caravan (caravan)}<i><CaravanIcon {caravan} /></i>{/each}
        {#if event.type === 'wind'}<span class="die"><Dice value={event.steps} {rolling} /></span>{/if}
        {#if event.type === 'route_mark'}<span class="mark {event.mark}"><MarkIcon mark={event.mark} /></span>{/if}
        <p>{rolling && event.type === 'wind' ? t('ev_rolling', { name: name(event.seat), caravan: CARAVAN_LOOKS[event.caravan].name }) : describe(event, name)}</p>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toasts { display: grid; justify-items: center; align-content: start; gap: 6px; pointer-events: none; }
  .toast {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    padding: 4px 16px 4px 10px;
    min-height: 48px;
    border: 2px solid #8b6236;
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 3px 0 #5b3b1f, 0 8px 16px rgb(44 24 8 / 35%);
    font-size: 15.5px;
    font-weight: 600;
    line-height: 1.2;
    animation: drop 0.22s ease-out;
  }
  @keyframes drop { from { transform: translateY(-14px); opacity: 0; } }
  .toast p { text-wrap: balance; }
  .toast i { width: 46px; flex: none; }
  .die { width: 30px; flex: none; }
  .mark { display: grid; place-items: center; width: 34px; height: 34px; padding: 5px; flex: none; border-radius: 50%; color: var(--cream); }
  .mark.oasis { background: var(--oasis); }
  .mark.mirage { background: var(--mirage); }

  .major { flex-direction: column; gap: 6px; width: min(100%, 340px); padding: 10px 16px 14px; border-width: 3px; text-align: center; }
  .major h2 { font-size: 23px; line-height: 1.1; }
  ol { display: flex; justify-content: center; gap: 18px; padding: 0; list-style: none; font-size: 15px; }
  ol i { display: block; width: 72px !important; margin: 0 auto -4px; }
  .payouts { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 6px; }
  .payouts span { padding: 2px 10px; border-radius: 4px; background: #dfc795; }
  .payouts .you { background: var(--oasis); color: var(--cream); }
  /* Màn ngang thấp: chỉ giữ thông báo mới nhất để không che nửa bàn. */
</style>
