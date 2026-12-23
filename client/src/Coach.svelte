<script lang="ts" module>
  export type CoachStep = 'goal' | 'verbs' | 'confirm';
</script>

<script lang="ts">
  import { t } from './i18n.svelte.js';

  const STEPS: readonly CoachStep[] = ['goal', 'verbs', 'confirm'];

  /** Ba thẻ ngắn cho ván đầu tiên. `step` để màn hình ngoài làm sáng đúng chỗ đang nói tới. */
  let { step = $bindable(), ondone }: { step: CoachStep; ondone: () => void } = $props();
  const index = $derived(STEPS.indexOf(step));
  const next = () => (index === STEPS.length - 1 ? ondone() : (step = STEPS[index + 1]!));
</script>

<div class="coach" role="dialog" aria-label={t(`coach_${step}_title`)}>
  <div aria-live="polite">
    <h2>{t(`coach_${step}_title`)}</h2>
    <p>{t(`coach_${step}`)}</p>
  </div>
  <footer>
    <span class="dots" aria-hidden="true">{#each STEPS as entry (entry)}<i class:on={entry === step}></i>{/each}</span>
    {#if index < STEPS.length - 1}<button class="later" onclick={ondone}>{t('skip_guide')}</button>{/if}
    <button class="button primary" onclick={next}>{t(index === STEPS.length - 1 ? 'got_it' : 'next')}</button>
  </footer>
</div>

<style>
  .coach { display: grid; gap: 10px; padding: 14px 16px 12px; border-radius: 18px; background: #fffaf0; color: var(--ink); box-shadow: 0 10px 30px rgb(60 32 10 / 45%); animation: rise 0.25s ease-out; }
  @keyframes rise { from { transform: translateY(12px); opacity: 0; } }
  h2 { font-size: 20px; line-height: 1.15; }
  p { margin-top: 3px; font-size: 16px; line-height: 1.3; }
  footer { display: flex; align-items: center; gap: 10px; }
  .dots { display: flex; gap: 5px; margin-right: auto; }
  .dots i { width: 8px; height: 8px; border-radius: 50%; background: #dcc597; }
  .dots .on { background: var(--teal); }
  .later { min-height: 44px; padding: 0 6px; font-size: 14.5px; font-weight: 600; color: var(--muted); }
  footer .button { min-height: 44px; }
</style>
