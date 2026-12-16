<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from './i18n.svelte.js';

  const { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    dialog.showModal();
    // Không để nút Đóng nhận focus đầu tiên: trên iOS nó hiện viền như đang được chọn.
    dialog.focus();
  });
</script>

<!-- `dialog` gốc lo sẵn phím Esc và giữ focus bên trong. Chạm ra ngoài khung cũng đóng. -->
<dialog bind:this={dialog} tabindex="-1" {onclose} onclick={(event) => event.target === dialog && dialog.close()} aria-label={title}>
  <div class="frame">
    <header>
      <h2>{title}</h2>
      <button class="icon-button" aria-label={t('close')} onclick={() => dialog.close()}>✕</button>
    </header>
    <div class="content">{@render children()}</div>
  </div>
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: 560px;
    max-height: calc(100dvh - var(--safe-top) - 24px);
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-radius: 22px 22px 0 0;
    background: var(--paper);
    color: var(--ink);
    animation: rise 0.22s ease-out;
  }
  dialog:focus { outline: none; }
  dialog::backdrop { background: rgb(26 16 10 / 65%); }
  @keyframes rise { from { transform: translateY(40px); opacity: 0; } }
  .frame { display: flex; flex-direction: column; max-height: inherit; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 4px 20px; }
  h2 { font-size: 22px; }
  .content { overflow-y: auto; padding: 4px 20px calc(20px + var(--safe-bottom)); overscroll-behavior: contain; }
  @media (min-width: 620px) and (min-height: 560px) {
    dialog { margin: auto; border-radius: 22px; }
  }
</style>
