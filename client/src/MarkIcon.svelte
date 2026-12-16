<script lang="ts">
  import type { MarkType } from '@caravan/rules-engine';

  const { mark }: { mark: MarkType } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if mark === 'oasis'}
    <path d="M12 21c0-5 .5-8 1-11M13 10c-3-4-7-4-9-1 3-1 6-1 9 1Zm0 0c2-5 6-5 8-2-3 0-6 0-8 2Zm0 0c-2-4-1-7 2-8 0 3 0 5-2 8Z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
  {:else}
    <path d="M3 8c3-3 6-3 9 0s6 3 9 0M3 13c3-3 6-3 9 0s6 3 9 0M3 18c3-3 6-3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: auto; }
</style>
