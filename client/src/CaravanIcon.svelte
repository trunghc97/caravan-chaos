<script lang="ts">
  import type { CaravanId } from '@caravan/rules-engine';
  import { CARAVAN_LOOKS } from './caravans.js';
  import { portraits } from './portraits.svelte.js';

  const { caravan }: { caravan: CaravanId } = $props();
  const look = $derived(CARAVAN_LOOKS[caravan]);
</script>

{#if portraits.current !== null}
  <img src={portraits.current[caravan]} alt={look.name} width="192" height="144" draggable="false" />
{:else}
  <svg viewBox="0 0 24 18" role="img" aria-label={look.name}><path d="M3 12C3 5 8 3 12 3s9 2 9 9Z" fill={look.color} /><path d="M2 12h20v2H2Z" fill="#543720" /></svg>
{/if}

<style>
  svg, img { display: block; width: 100%; height: auto; }
</style>
