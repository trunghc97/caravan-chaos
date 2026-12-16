<script lang="ts">
  import { locale } from './i18n.svelte.js';
  import { RULEBOOK } from './rulebook.js';
</script>

{#each RULEBOOK[locale()] as { title, lines } (title)}
  <h3>{title}</h3>
  <ul>{#each lines as line (line)}<li>{line}</li>{/each}</ul>
{/each}

<style>
  h3 { margin-top: 14px; font-size: 18px; }
  h3:first-child { margin-top: 0; }
  ul { padding-left: 20px; }
  li { margin: 4px 0; font-size: 16px; }
</style>
