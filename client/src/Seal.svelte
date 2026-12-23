<script lang="ts">
  import type { CaravanId } from '@caravan/rules-engine';
  import { CARAVAN_LOOKS } from './caravans.js';

  /** Con dấu hợp đồng: tròn là chặng, vuông là chung cuộc. Có dấu hiệu của đoàn nên không cần phân biệt bằng màu. */
  const { caravan, kind }: { caravan: CaravanId; kind: 'leg' | 'final' } = $props();
  const look = $derived(CARAVAN_LOOKS[caravan]);
</script>

<svg viewBox="0 0 32 32" aria-hidden="true">
  {#if kind === 'leg'}<circle cx="16" cy="16" r="14.5" fill={look.color} stroke="#fff6df" stroke-width="2.5" />
  {:else}<rect x="1.5" y="1.5" width="29" height="29" rx="6" fill={look.color} stroke="#f2b63c" stroke-width="3" />{/if}
  <path d={look.emblem} fill={look.accent} transform="translate(7 7) scale(0.75)" />
</svg>

<style>
  svg { display: block; width: 100%; height: auto; }
</style>
