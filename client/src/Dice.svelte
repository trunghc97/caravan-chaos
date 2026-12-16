<script lang="ts">
  const { value, rolling = false }: { value: number; rolling?: boolean } = $props();
  const PIPS: Record<number, readonly (readonly [number, number])[]> = {
    1: [[20, 20]],
    2: [[12, 12], [28, 28]],
    3: [[10, 10], [20, 20], [30, 30]],
  };
</script>

<svg viewBox="0 0 40 40" class:rolling aria-hidden="true">
  <rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#f7ecd2" stroke="#8a5a22" stroke-width="2" />
  {#if !rolling}
    {#each PIPS[value] ?? [] as [cx, cy] (cx)}<circle {cx} {cy} r="4.5" fill="#3a2213" />{/each}
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: auto; }
  .rolling { animation: roll 0.28s linear infinite; }
  @keyframes roll { to { transform: rotate(360deg); } }
</style>
