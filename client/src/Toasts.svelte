<script lang="ts">
  import { CARAVAN_LOOKS } from './caravans.js';
  import CaravanIcon from './CaravanIcon.svelte';
  import { describe } from './describe.js';
  import { t } from './i18n.svelte.js';
  import MarkIcon from './MarkIcon.svelte';
  import type { Stage } from './stage.svelte.js';

  const { stage, you, name }: { stage: Stage; you: number; name: (seat: number) => string } = $props();
</script>

<div class="toasts" aria-live="polite">
  {#if stage.toast !== null}
    {@const { id, event } = stage.toast}
    {#key id}
      <!-- Chạm để tắt sớm. -->
      <button class="toast" class:payout={event.type !== 'day_started'} onclick={() => stage.dismiss()}>
        {#if event.type === 'day_started'}
          <span class="mark {event.event.mark}"><MarkIcon mark={event.event.mark} /></span>
          <span><strong>{t('day', { day: event.day })}</strong><br />{describe(event, name)}</span>
        {:else if event.type === 'leg_settled' || event.type === 'final_settled'}
          <strong>{event.type === 'leg_settled' ? t('day_over', { day: event.day }) : t('race_over')}</strong>
          <span class="podium">
            {#each event.ranking.slice(0, event.type === 'leg_settled' ? 2 : 3) as caravan, index (caravan)}
              <span><i><CaravanIcon {caravan} /></i><b>{index + 1}</b> {CARAVAN_LOOKS[caravan].name}</span>
            {/each}
          </span>
          <span class="payouts">
            {#each event.payouts.map((amount, seat) => ({ amount, seat })).filter(({ amount }) => amount > 0) as { amount, seat } (seat)}
              <span class:you={seat === you}>{name(seat)} <b>+{amount}</b></span>
            {:else}{t('nobody_paid')}{/each}
          </span>
        {/if}
      </button>
    {/key}
  {/if}
</div>

<style>
  .toasts { display: grid; justify-items: center; }
  .toast {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 100%;
    padding: 6px 16px 6px 10px;
    border-radius: 16px;
    background: #fffaf0;
    color: var(--ink);
    box-shadow: var(--lift);
    font-size: 15.5px;
    font-weight: 600;
    line-height: 1.2;
    text-align: left;
    text-wrap: pretty;
    pointer-events: auto;
    animation: drop 0.22s ease-out;
  }
  @keyframes drop { from { transform: translateY(-14px); opacity: 0; } }
  .mark { display: grid; place-items: center; width: 36px; height: 36px; padding: 6px; flex: none; border-radius: 50%; color: var(--cream); }
  .mark.oasis { background: var(--oasis); }
  .mark.mirage { background: var(--mirage); }

  .payout { flex-direction: column; gap: 6px; width: min(100%, 350px); padding: 10px 16px 14px; text-align: center; }
  .payout strong { font-size: 22px; line-height: 1.1; }
  .podium { display: flex; justify-content: center; gap: 18px; }
  .podium i { display: block; width: 72px; margin: 0 auto -2px; }
  .payouts { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 6px; }
  .payouts span { padding: 3px 10px; border-radius: 9px; background: #ecd6ab; }
  .payouts .you { background: var(--teal); color: #fffaf0; }
</style>
