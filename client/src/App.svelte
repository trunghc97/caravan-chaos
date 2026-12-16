<script lang="ts">
  import { App as NativeApp } from '@capacitor/app';
  import { Capacitor } from '@capacitor/core';
  import { roomCodeSchema } from '@caravan/protocol';
  import Game from './Game.svelte';
  import Home from './Home.svelte';
  import { locale, t } from './i18n.svelte.js';
  import Online from './Online.svelte';
  import { savedTicket } from './online/online-room.svelte.js';
  import { savedGame, SoloMatch, type SoloConfig } from './solo-match.svelte.js';

  /** Lời mời dạng `?room=MÃ`. */
  const invitedCode = roomCodeSchema.safeParse(new URLSearchParams(location.search).get('room')).data ?? null;

  let screen = $state<'home' | 'solo' | 'online'>(invitedCode === null ? 'home' : 'online');
  let resumeRoom = $state(false);
  let solo = $state.raw<SoloMatch | null>(null);

  document.documentElement.lang = locale();
  if (invitedCode !== null) history.replaceState(null, '', location.pathname);

  function play(match: SoloMatch) {
    solo?.dispose();
    solo = match;
    screen = 'solo';
  }

  function goOnline(resume: boolean) {
    resumeRoom = resume;
    screen = 'online';
  }

  /** Ván solo đã lưu sau mỗi nước và ghế online vẫn được giữ, nên về trang chủ không mất gì. */
  function goHome() {
    solo?.dispose();
    solo = null;
    screen = 'home';
  }

  if (Capacitor.isNativePlatform()) {
    // Nút Back của Android: đóng bảng đang mở, rồi về trang chủ, rồi mới thoát.
    void NativeApp.addListener('backButton', () => {
      const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
      if (dialog !== null) dialog.close();
      else if (screen !== 'home') goHome();
      else void NativeApp.exitApp();
    });
  }
</script>

{#if screen === 'solo' && solo !== null}
  {#key solo}
    <Game match={solo} onexit={goHome}>
      {#snippet after()}
        <button class="button quiet" onclick={goHome}>{t('home')}</button>
        <button class="button primary" onclick={() => play(SoloMatch.start(solo!.config))}>{t('play_again')}</button>
      {/snippet}
    </Game>
  {/key}
{:else if screen === 'online'}
  <Online resume={resumeRoom} {invitedCode} onexit={goHome} />
{:else}
  <Home
    savedDay={savedGame()?.state.day ?? null}
    roomCode={savedTicket()?.code ?? null}
    onresume={() => play(SoloMatch.resume(savedGame()!))}
    onsolo={(config: SoloConfig) => play(SoloMatch.start(config))}
    ononline={() => goOnline(false)}
    onroom={() => goOnline(true)}
  />
{/if}

<!-- Trình duyệt điện thoại không khóa xoay được; app iOS/Android thì khóa ở tầng hệ điều hành. -->
<div class="turn-phone">
  <svg viewBox="0 0 24 24" width="56" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2" /><path d="M10.5 18.5h3" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
  <p>{t('turn_phone')}</p>
</div>
