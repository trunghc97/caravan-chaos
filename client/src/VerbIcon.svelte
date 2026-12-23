<script lang="ts" module>
  export type Verb = 'drive' | 'leg' | 'final' | 'mark';
</script>

<script lang="ts">
  const { verb }: { verb: Verb } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
  {#if verb === 'drive'}
    <rect x="4" y="4" width="16" height="16" rx="4" /><g fill="currentColor" stroke="none"><circle cx="8.6" cy="15.4" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="15.4" cy="8.6" r="1.7" /></g>
  {:else if verb === 'leg'}
    <circle cx="12" cy="13" r="4" /><path d="M3 20h18M12 3.5v2.2M4.6 7l1.6 1.6M19.4 7l-1.6 1.6M2.5 14h2.2M19.3 14h2.2" />
  {:else if verb === 'final'}
    <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0ZM7.5 5.5H4c0 3.4 1.4 5 4 5.2M16.5 5.5H20c0 3.4-1.4 5-4 5.2M12 14v3.5M8 20h8" />
  {:else}
    <path d="M7 21V4M7 5h11l-3 3.7 3 3.8H7" />
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: auto; }
</style>
