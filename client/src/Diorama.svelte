<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import type { BoardScene, BoardState, Frame, Shot, Spot } from './board3d/scene.js';
  import { t } from './i18n.svelte.js';
  import { portraits } from './portraits.svelte.js';
  import { CARAVANS, RULES, type CaravanId } from '@caravan/rules-engine';

  interface Props {
    board: BoardState;
    /** Khung phải chứa trọn đường đua, theo kích thước của sa bàn. */
    frame?: (width: number, height: number) => Frame;
    shot?: Shot;
    /** Phần tử có kích thước ảnh hưởng tới `frame`. */
    watch?: HTMLElement | null;
    /** Lớp nút trong suốt: khung của từng ô và từng xe. */
    overlay?: Snippet<[readonly Spot[], Partial<Record<CaravanId, Spot>>]>;
  }
  const { board, frame = (width, height) => ({ x: 0, y: 0, width, height }), shot = 'board', watch = null, overlay }: Props = $props();

  let canvas: HTMLCanvasElement;
  let root: HTMLDivElement;
  let scene = $state.raw<BoardScene | null>(null);
  let spots = $state.raw<readonly Spot[]>([]);
  let wagons = $state.raw<Partial<Record<CaravanId, Spot>>>({});
  let failed = $state(false);

  function fit() {
    if (scene !== null && root.clientWidth > 0 && root.clientHeight > 0) scene.resize(root.clientWidth, root.clientHeight, frame(root.clientWidth, root.clientHeight));
  }

  onMount(() => {
    let gone = false;
    void (async () => {
      try {
        // Số trên đá được vẽ vào ảnh một lần nên phải có phông trước.
        const [module] = await Promise.all([import('./board3d/scene.js'), document.fonts.load("800 64px 'Baloo 2 Variable'", '0123456789+−').catch(() => [])]);
        if (gone) return;
        const created = new module.BoardScene(canvas, shot);
        portraits.current ??= created.portraits();
        created.update(board);
        scene = created;
        fit();
        created.start(() => measure(created));
        measure(created);
      } catch (error) {
        console.error(error);
        failed = true;
      }
    })();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    if (watch !== null) observer.observe(watch);
    return () => {
      gone = true;
      observer.disconnect();
      scene?.dispose();
    };
  });

  const measure = (from: BoardScene) => {
    if (!from.laidOut) return;
    spots = Array.from({ length: RULES.trackSize }, (_, space) => from.spot(space));
    wagons = Object.fromEntries(CARAVANS.map((caravan) => [caravan, from.wagonSpot(caravan)]));
  };

  $effect(() => scene?.update(board));
</script>

<div class="diorama" class:ready={scene !== null} bind:this={root}>
  <canvas bind:this={canvas}></canvas>
  {#if failed}<p>{t('no_webgl')}</p>{/if}
  {@render overlay?.(spots, wagons)}
</div>

<style>
  .diorama { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(#5f9fa6, #a9c4b0 24%, #f3cf98 42%, #dba765 60%); }
  canvas { display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 0.35s; }
  .ready canvas { opacity: 1; }
  p { position: absolute; inset: 40% 24px auto; text-align: center; color: var(--ink); font-weight: 700; }
</style>
