<script lang="ts">
  import { BOT_LEVELS } from '@caravan/bots';
  import { RULES } from '@caravan/rules-engine';
  import type { BoardState } from './board3d/scene.js';
  import Diorama from './Diorama.svelte';
  import { locale, setLocale, t } from './i18n.svelte.js';
  import Rulebook from './Rulebook.svelte';
  import Sheet from './Sheet.svelte';
  import type { SoloConfig } from './solo-match.svelte.js';
  import { load, store } from './storage.js';

  interface Props {
    /** Ngày của ván đang dở, hoặc `null`. */
    savedDay: number | null;
    roomCode: string | null;
    onresume: () => void;
    onsolo: (config: SoloConfig) => void;
    ononline: () => void;
    onroom: () => void;
  }
  const { savedDay, roomCode, onresume, onsolo, ononline, onroom }: Props = $props();

  let sheet = $state<'solo' | 'rules' | null>(null);
  // Chưa chơi bao giờ thì bắt đầu với bot Dễ.
  let config = $state<SoloConfig>(load<SoloConfig>('solo-config') ?? { opponents: 3, level: 'easy' });
  const busy = $derived(savedDay !== null || roomCode !== null);

  /** Cảnh nền: phiên chợ vừa mở, năm đoàn rời bến trên chính sa bàn của game. */
  const board: BoardState = {
    spaces: Array.from({ length: RULES.trackSize }, (_, space) => (space === 3 ? ['glassback'] : space === 4 ? ['saffron'] : space === 5 ? ['manta'] : space === 6 ? ['onyx'] : space === 9 ? ['brasswing'] : [])),
    marks: [{ space: 8, type: 'oasis', owner: null }], caravan: null, space: null, hints: [], ghost: null, die: null, ranks: false,
  };

  function start() {
    store('solo-config', config);
    onsolo($state.snapshot(config));
  }
</script>

<main>
  <Diorama {board} shot="hero" />
  <div class="language segmented">
    {#each ['vi', 'en'] as const as option (option)}
      <button aria-pressed={locale() === option} aria-label={option === 'vi' ? 'Tiếng Việt' : 'English'} onclick={() => setLocale(option)}>{option.toUpperCase()}</button>
    {/each}
  </div>
  <div class="brand">
    <h1>Caravan<br /><em>Chaos</em></h1>
    <p>{t('tagline')}</p>
  </div>
  <nav>
    {#if roomCode !== null}<button class="button primary" onclick={onroom}>{t('back_to_room', { code: roomCode })}</button>{/if}
    {#if savedDay !== null}<button class="button primary" onclick={onresume}>{t('resume', { day: savedDay })}</button>{/if}
    {#if busy}
      <button class="button" onclick={() => (sheet = 'solo')}>{t('new_game')}</button>
    {:else}
      <!-- Một chạm là vào ván; muốn đổi bot thì bấm nút bên cạnh. -->
      <div class="play">
        <button class="button primary" onclick={start}>{t('play_now')}<small>{t('solo_summary', { count: config.opponents, level: t(`level_${config.level}`) })}</small></button>
        <button class="button setup-button" aria-label={t('change_setup')} onclick={() => (sheet = 'solo')}>
          <svg viewBox="0 0 24 24" width="24" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h2M11 17h9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /><circle cx="15.5" cy="7" r="2.6" fill="none" stroke="currentColor" stroke-width="2.4" /><circle cx="8.5" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="2.4" /></svg>
        </button>
      </div>
    {/if}
    <div class="more">
      <button class="button" onclick={ononline}>{t('play_online')}</button>
      <button class="button" onclick={() => (sheet = 'rules')}>{t('how_to_play')}</button>
    </div>
  </nav>
</main>

{#if sheet === 'rules'}
  <Sheet title={t('how_to_play')} onclose={() => (sheet = null)}><Rulebook /></Sheet>
{:else if sheet === 'solo'}
  <Sheet title={t('new_game')} onclose={() => (sheet = null)}>
    <div class="setup">
      <h3>{t('opponents')}</h3>
      <div class="segmented">
        {#each Array.from({ length: RULES.maxPlayers - 1 }, (_, index) => index + 1) as count (count)}
          <button aria-pressed={config.opponents === count} onclick={() => (config = { ...config, opponents: count })}>{count}</button>
        {/each}
      </div>
      <h3>{t('bot_level')}</h3>
      <div class="segmented">
        {#each BOT_LEVELS as level (level)}
          <button aria-pressed={config.level === level} onclick={() => (config = { ...config, level })}>{t(`level_${level}`)}</button>
        {/each}
      </div>
      <p>{t(`level_${config.level}_hint`)}</p>
      {#if savedDay !== null}<p class="replaces">{t('replaces_game', { day: savedDay })}</p>{/if}
      <button class="button primary" onclick={start}>{t('start')}</button>
    </div>
  </Sheet>
{/if}

<style>
  main {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 100dvh;
    padding: calc(var(--safe-top) + 20px) calc(var(--safe-right) + 22px) calc(var(--safe-bottom) + 22px) calc(var(--safe-left) + 22px);
    overflow: hidden;
  }
  .brand, nav { position: relative; }
  .language { position: absolute; z-index: 1; top: calc(var(--safe-top) + 12px); right: calc(var(--safe-right) + 12px); }
  .language button { min-width: 44px; font-size: 14px; }
  .brand { margin-top: 46px; text-align: center; }
  h1 { font-size: clamp(56px, 18cqw, 92px); line-height: 0.82; font-weight: 800; letter-spacing: -0.02em; color: #fff6df; -webkit-text-stroke: 10px #4a2a17; paint-order: stroke fill; }
  h1 em { font-style: normal; color: var(--gold); }
  .brand p { margin: 14px auto 0; width: fit-content; max-width: 100%; padding: 3px 14px; border-radius: 12px; background: rgb(255 250 240 / 88%); color: var(--ink); font-size: clamp(14px, 4cqw, 16px); font-weight: 700; text-wrap: balance; }
  nav { display: grid; gap: 10px; width: 100%; max-width: 420px; margin: 0 auto; }
  .play { display: flex; gap: 10px; }
  .play .primary { flex: 1; min-height: 62px; font-size: 23px; font-weight: 800; line-height: 1.05; }
  .play small { display: block; font-size: 14px; font-weight: 600; }
  .setup-button { display: grid; place-items: center; width: 62px; padding: 0; }
  .more { display: grid; grid-template-columns: 1.4fr 1fr; gap: 10px; }
  .more .button { padding-inline: 8px; }
  .replaces { min-height: 0 !important; font-weight: 700; color: var(--mirage) !important; }
  .setup { display: grid; gap: 10px; }
  .setup h3 { font-size: 17px; }
  .setup p { min-height: 2.7em; color: var(--muted); }
</style>
