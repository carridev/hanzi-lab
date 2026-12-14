<script lang="ts">
  import HanziWriter from 'hanzi-writer';
  import { MediaQuery } from 'svelte/reactivity';
  import { loadStrokes } from '../lib/chars';
  import { settings } from '../lib/settings.svelte';
  import Icon from './Icon.svelte';

  let { char, strokes }: { char: string; strokes: number } = $props();

  const SIZE = 200; // unidades internas: el SVG se escala por CSS
  const systemDark = new MediaQuery('(prefers-color-scheme: dark)');

  let box = $state<HTMLElement>();
  let writer: HanziWriter | undefined;
  let mode = $state<'idle' | 'play' | 'loop' | 'step'>('idle');
  let step = $state(0); // trazos mostrados en el paso a paso
  let queued = 0; // pulsaciones de "Paso" aún sin animar
  let failed = $state(false);
  let attempt = $state(0);

  $effect(() => {
    if (!box) return;
    void [settings.theme, systemDark.current, attempt]; // recrear con los colores del tema
    const css = getComputedStyle(document.documentElement);
    const el = box;
    el.replaceChildren();
    mode = 'idle';
    step = queued = 0;
    failed = false;
    const created = HanziWriter.create(el, char, {
      width: SIZE,
      height: SIZE,
      padding: 14,
      strokeColor: css.getPropertyValue('--ink').trim(),
      outlineColor: css.getPropertyValue('--line').trim(),
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 220,
      delayBetweenLoops: 1400,
      charDataLoader: (c) => loadStrokes(c),
      onLoadCharDataError: () => {
        failed = true;
      },
    });
    const svg = el.querySelector('svg');
    svg?.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
    writer = created;
    return () => {
      void created.pauseAnimation();
      if (writer === created) writer = undefined;
    };
  });

  async function play() {
    if (!writer) return;
    const current = writer;
    queued = 0;
    mode = 'play';
    const result = await current.animateCharacter();
    if (writer === current && !result?.canceled) mode = 'idle';
  }

  async function loop() {
    if (!writer) return;
    queued = 0;
    if (mode === 'loop') {
      mode = 'idle';
      await writer.showCharacter(); // cancela el bucle
    } else {
      mode = 'loop';
      void writer.loopCharacterAnimation();
    }
  }

  async function next() {
    if (!writer) return;
    if (mode !== 'step' || step + queued >= strokes) {
      mode = 'step';
      step = 0;
      queued = 0;
      await writer.hideCharacter({ duration: 0 });
    }
    // Las pulsaciones rápidas hacen cola: cortar un trazo lo dejaría a medias.
    if (++queued > 1) return;
    const current = writer;
    while (queued > 0 && writer === current && mode === 'step') {
      step++;
      await current.animateStroke(step - 1);
      queued = Math.max(0, queued - 1);
    }
  }
</script>

<div class="strokes">
  <div class="box" bind:this={box} role="img" aria-label="Orden de trazos de {char}"></div>
  {#if failed}
    <div class="failed" role="alert">
      <p>No se han podido cargar los trazos.</p>
      <button class="button" onclick={() => attempt++}>Reintentar</button>
    </div>
  {:else}
    <div class="controls" role="group" aria-label="Animación de los trazos">
      <button class:on={mode === 'play'} onclick={play} aria-label="Reproducir" title="Reproducir"><Icon name="play" /></button>
      <button class:on={mode === 'step'} onclick={next} aria-label="Paso a paso" title="Paso a paso"><Icon name="step" /></button>
      <button class:on={mode === 'loop'} onclick={loop} aria-pressed={mode === 'loop'} aria-label="Repetir en bucle" title="Repetir en bucle"><Icon name="loop" /></button>
    </div>
    <p class="count" aria-live="polite">
      {mode === 'step' ? `Trazo ${step} de ${strokes}` : `${strokes} ${strokes === 1 ? 'trazo' : 'trazos'}`}
    </p>
  {/if}
</div>

<style>
  .strokes {
    width: 180px;
  }
  .box {
    width: 100%;
    aspect-ratio: 1;
    border: 1px solid var(--grid);
    border-radius: 4px;
    background:
      repeating-linear-gradient(to right, var(--grid) 0 5px, transparent 5px 10px) 0 50% / 100% 1px no-repeat,
      repeating-linear-gradient(to bottom, var(--grid) 0 5px, transparent 5px 10px) 50% 0 / 1px 100% no-repeat,
      var(--surface);
  }
  .box :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .controls {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }
  .controls button {
    display: grid;
    flex: 1;
    place-items: center;
    height: 44px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .controls button:hover {
    background: var(--hover);
  }
  .controls button.on {
    border-color: var(--ink);
    background: var(--hover);
  }
  .count {
    margin-top: 6px;
    color: var(--muted);
    font-size: 0.88rem;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .failed {
    display: grid;
    gap: 8px;
    margin-top: 8px;
    font-size: 0.88rem;
  }
</style>
