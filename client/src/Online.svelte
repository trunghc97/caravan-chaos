<script lang="ts">
  import { fillSchema, NAME_MAX, nameSchema, ROOM_CODE_LENGTH, type EnterRoomResponse } from '@caravan/protocol';
  import { onDestroy } from 'svelte';
  import Game from './Game.svelte';
  import { t, type StringKey } from './i18n.svelte.js';
  import { enterRoom, serverUrl } from './online/api.js';
  import { OnlineRoom, savedTicket, type ClosedReason } from './online/online-room.svelte.js';
  import { load, store } from './storage.js';

  const { resume, invitedCode, onexit }: { resume: boolean; invitedCode: string | null; onexit: () => void } = $props();

  let name = $state(load<string>('name') ?? '');
  // svelte-ignore state_referenced_locally
  let code = $state(invitedCode ?? '');
  let busy = $state(false);
  let error = $state<StringKey | null>(null);
  let copied = $state(false);
  let online = $state.raw<OnlineRoom | null>(null);

  const room = $derived(online?.room ?? null);
  const isHost = $derived(room !== null && room.host === room.you);
  const nameReady = $derived(nameSchema.safeParse(name).success);

  function open(ticket: EnterRoomResponse) {
    online = new OnlineRoom(ticket, (reason: ClosedReason) => {
      online?.dispose();
      online = null;
      if (reason !== 'left') error = `err_${reason}`;
      else onexit();
    });
  }

  // svelte-ignore state_referenced_locally
  const ticket = resume ? savedTicket() : null;
  if (ticket !== null) open(ticket);
  onDestroy(() => online?.dispose());

  async function enter(target: string | null) {
    busy = true;
    error = null;
    store('name', name);
    const result = await enterRoom(name, target);
    busy = false;
    if ('error' in result) error = `err_${result.error}` as StringKey;
    else open(result);
  }

  async function share() {
    const text = t('invite', { code: online!.code });
    const url = `${serverUrl()}/?room=${online!.code}`;
    if (navigator.share) return void navigator.share({ text, url }).catch(() => undefined);
    await navigator.clipboard.writeText(`${text} ${url}`).then(() => (copied = true), () => undefined);
  }
</script>

{#if online !== null && room?.game && online.stage}
  {#key online.stage}
    <Game match={online} onexit={onexit} banner={online.connected ? null : t('reconnecting')}>
      {#snippet after()}
        <button class="button quiet" onclick={() => online!.leave()}>{t('leave')}</button>
        {#if isHost}<button class="button primary" onclick={() => online!.start()}>{t('play_again')}</button>
        {:else}<p>{t('waiting_host_again')}</p>{/if}
      {/snippet}
    </Game>
  {/key}
{:else}
  <main>
    <header>
      <button class="icon-button" aria-label={t('back')} onclick={onexit}>
        <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <h1>{t('play_online')}</h1>
    </header>

    {#if online === null}
      <form onsubmit={(event) => { event.preventDefault(); if (code.length === ROOM_CODE_LENGTH) void enter(code); }}>
        <label>{t('your_name')}<input class="field" bind:value={name} maxlength={NAME_MAX} autocomplete="nickname" /></label>
        {#if invitedCode === null}
          <button type="button" class="button primary" disabled={busy || !nameReady} onclick={() => enter(null)}>{t('create_room')}</button>
          <p class="or">{t('or_join')}</p>
        {/if}
        <label>{t('room_code')}
          <input class="field code" bind:value={() => code, (value) => (code = value.toUpperCase().trim())} maxlength={ROOM_CODE_LENGTH} autocapitalize="characters" autocomplete="off" spellcheck="false" />
        </label>
        <button class="button" class:primary={invitedCode !== null} disabled={busy || !nameReady || code.length !== ROOM_CODE_LENGTH}>{t('join_room')}</button>
      </form>
    {:else if room === null}
      <p class="wait">{t('connecting')}</p>
    {:else}
      <div class="code-card">
        <small>{t('room_code')}</small>
        <strong>{room.code}</strong>
        <p>{t('share_hint')}</p>
        <button class="button quiet" onclick={share}>{copied ? t('copied') : t('share')}</button>
      </div>
      <ul>
        {#each room.seats as seat, index (index)}
          <li class:open={seat.kind === 'open'}>
            {#if seat.kind === 'open'}{room.fill === 'none' ? t('empty_seat') : `${t('bot')} (${t(`level_${room.fill}`).toLowerCase()})`}
            {:else}
              <span>{seat.name}{index === room.you ? ` (${t('you').toLowerCase()})` : ''}</span>
              <small>{!seat.connected ? t('offline') : index === room.host ? t('host') : ''}</small>
            {/if}
          </li>
        {/each}
      </ul>
      {#if isHost}
        <h2>{t('fill_seats')}</h2>
        <div class="segmented">
          {#each fillSchema.options as fill (fill)}
            <button aria-pressed={room.fill === fill} onclick={() => online!.setFill(fill)}>{t(`level_${fill}`)}</button>
          {/each}
        </div>
        <button class="button primary" disabled={!online.connected} onclick={() => online!.start()}>{t('start')}</button>
      {:else}
        <p class="wait">{t('waiting_host', { name: room.seats[room.host]?.name ?? '' })}</p>
      {/if}
      <button class="button quiet" onclick={() => online!.leave()}>{t('leave')}</button>
    {/if}

    {#if online !== null && !online.connected && room !== null}<p class="error" role="alert">{t('reconnecting')}</p>
    {:else if error !== null}<p class="error" role="alert">{t(error)}</p>
    {:else if online?.error === 'need_players'}<p class="error" role="alert">{t('err_need_players')}</p>{/if}
  </main>
{/if}

<style>
  main {
    display: grid;
    align-content: start;
    gap: 14px;
    width: 100%;
    min-height: 100dvh;
    margin: 0 auto;
    background: var(--paper);
    color: var(--ink);
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 18px) calc(var(--safe-bottom) + 20px) calc(var(--safe-left) + 18px);
  }
  header { display: flex; align-items: center; gap: 4px; margin-left: -10px; }
  h1 { font-size: 24px; }
  h2 { margin-top: 6px; font-size: 17px; }
  form { display: grid; gap: 14px; }
  label { display: grid; gap: 4px; font-weight: 600; }
  .code { text-transform: uppercase; letter-spacing: 0.3em; font-weight: 700; font-size: 22px; }
  .or { margin-top: 10px; opacity: 0.85; }
  .code-card { display: grid; justify-items: center; gap: 4px; padding: 16px; border-radius: 18px; background: #fffaf0; box-shadow: var(--lift); text-align: center; }
  .code-card strong { font-size: 46px; line-height: 1.1; letter-spacing: 0.14em; margin-right: -0.14em; color: var(--teal); }
  .code-card .button { margin-top: 8px; }
  ul { display: grid; gap: 6px; padding: 0; list-style: none; }
  li { display: flex; align-items: center; justify-content: space-between; min-height: 46px; padding: 6px 14px; border-radius: 12px; background: #fffaf0; font-weight: 700; font-size: 17px; }
  li small { font-weight: 500; opacity: 0.85; }
  li.open { background: none; border: 2px dashed #cfae78; font-weight: 500; }
  .wait { padding: 12px 0; text-align: center; }
  .error { padding: 10px 14px; border-radius: 12px; background: var(--mirage); color: #fffaf0; font-weight: 600; }
</style>
