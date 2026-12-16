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
  let config = $state<SoloConfig>(load<SoloConfig>('solo-config') ?? { opponents: 3, level: 'normal' });

  /** Cảnh nền: một cuộc đua đang dở trên chính sa bàn của game. */
  const board: BoardState = {
    spaces: Array.from({ length: RULES.trackSize }, (_, space) => (space === 5 ? ['onyx', 'saffron'] : space === 7 ? ['manta'] : space === 9 ? ['brasswing', 'glassback'] : [])),
    marks: [{ space: 8, type: 'oasis', owner: null }, { space: 4, type: 'mirage', owner: null }], caravan: null, space: null, hints: [], ranks: false,
  };
  // Kéo sa bàn lại gần: khung rộng hơn màn hình.
  const frame = (width: number, height: number) => (width > height
    ? { x: width * 0.22, y: -height * 0.35, width: width * 1.1, height: height * 1.7 }
    : { x: -width * 0.22, y: -height * 0.12, width: width * 1.44, height: height * 1.2 });

  function start() {
    store('solo-config', config);
    onsolo($state.snapshot(config));
  }
</script>

<main>
  <Diorama {board} {frame} />
  <div class="shade"></div>
  <div class="language segmented">
    {#each ['vi', 'en'] as const as option (option)}
      <button aria-pressed={locale() === option} aria-label={option === 'vi' ? 'Tiếng Việt' : 'English'} onclick={() => setLocale(option)}>{option.toUpperCase()}</button>
    {/each}
  </div>
  <div class="brand">
    <h1>Caravan<br />Chaos</h1>
    <p>{t('tagline')}</p>
  </div>
  <nav>
    {#if roomCode !== null}<button class="button primary" onclick={onroom}>{t('back_to_room', { code: roomCode })}</button>{/if}
    {#if savedDay !== null}<button class="button primary" onclick={onresume}>{t('resume', { day: savedDay })}</button>{/if}
    <button class="button" class:primary={savedDay === null && roomCode === null} onclick={() => (sheet = 'solo')}>{t('play_bots')}</button>
    <button class="button" onclick={ononline}>{t('play_online')}</button>
    <button class="button" onclick={() => (sheet = 'rules')}>{t('how_to_play')}</button>
  </nav>
</main>

{#if sheet === 'rules'}
  <Sheet title={t('how_to_play')} onclose={() => (sheet = null)}><Rulebook /></Sheet>
{:else if sheet === 'solo'}
  <Sheet title={t('play_bots')} onclose={() => (sheet = null)}>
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
  .shade { position: absolute; inset: 0; background: linear-gradient(rgb(26 16 10 / 62%), transparent 34%, transparent 52%, rgb(26 16 10 / 82%)); }
  .brand, nav { position: relative; }
  .language { position: absolute; z-index: 1; top: calc(var(--safe-top) + 14px); right: calc(var(--safe-right) + 14px); background: rgb(26 16 10 / 60%); }
  .language button { min-width: 44px; min-height: 36px; font-size: 14px; }
  .brand { text-shadow: 0 2px 10px rgb(26 16 10 / 80%); }
  h1 { font-size: clamp(52px, 17cqw, 84px); line-height: 0.86; font-weight: 800; letter-spacing: -0.02em; color: var(--gold); }
  .brand p { margin-top: 12px; font-size: 18px; font-weight: 600; max-width: 22ch; text-wrap: balance; }
  nav { display: grid; gap: 10px; width: 100%; max-width: 420px; }
  .setup { display: grid; gap: 10px; }
  .setup .segmented { color: var(--cream); }
  .setup h3 { font-size: 17px; }
  .setup p { min-height: 2.7em; color: var(--muted); }
</style>
