<script lang="ts">
  import { standings, type CaravanId } from '@caravan/rules-engine';
  import { CARAVAN_LOOKS } from './caravans.js';
  import { describe } from './describe.js';
  import { t } from './i18n.svelte.js';
  import type { Match } from './match.js';
  import CaravanIcon from './CaravanIcon.svelte';

  const { match, name }: { match: Match; name: (seat: number) => string } = $props();
  const view = $derived(match.stage.view);
  const ranked = $derived(view.players.map((player, seat) => ({ seat, ...player })).sort((a, b) => b.coins - a.coins));
</script>

{#snippet contracts(label: string, caravans: readonly CaravanId[])}
  <div class="contracts">
    <span>{label}</span>
    {#each caravans as caravan (caravan)}<i><CaravanIcon {caravan} /></i>{:else}<em>{t('no_contracts')}</em>{/each}
  </div>
{/snippet}

<ul class="players">
  {#each ranked as { seat, coins, legContracts, finalContracts } (seat)}
    <li class:you={seat === match.you}>
      <strong>{name(seat)}</strong><b>{t('dinar', { coins })}</b>
      {@render contracts(t('leg_contracts'), legContracts)}
      {@render contracts(t('final_contracts'), finalContracts)}
    </li>
  {/each}
</ul>
<h3>{t('standings')}</h3>
<ol class="ranks">
  {#each standings(match.stage.spaces) as { caravan, space }, index (caravan)}
    <li><b>{index + 1}</b><i><CaravanIcon {caravan} /></i><span>{CARAVAN_LOOKS[caravan].name}</span><small>{space === 0 ? t('start_space') : t('position', { space })}</small></li>
  {/each}
</ol>
<h3>{t('diary')}</h3>
<ol class="log">
  {#each match.stage.log as { id, event } (id)}
    <li class:major={event.type === 'day_started' || event.type.endsWith('settled')}>{describe(event, name)}</li>
  {/each}
</ol>

<style>
  ul, ol { list-style: none; padding: 0; }
  .players { display: grid; gap: 8px; }
  .players li { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 10px 14px; border-radius: 14px; background: #e9d5aa; font-size: 17px; }
  .players .you { background: #f0c873; }
  .contracts { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; min-height: 28px; font-size: 14px; }
  .contracts span { width: 88px; color: var(--muted); }
  .contracts i { width: 34px; }
  .contracts em { font-style: normal; color: var(--muted); }
  h3 { margin: 18px 0 6px; }
  .ranks li { display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 600; }
  .ranks b { width: 12px; }
  .ranks i { width: 48px; }
  .ranks small { margin-left: auto; font-size: 14px; font-weight: 500; color: var(--muted); }
  .log li { padding: 5px 0; font-size: 15px; border-bottom: 1px solid #dcc597; }
  .log .major { font-weight: 700; }
</style>
