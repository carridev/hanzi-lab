<script lang="ts">
  import HanziWriter, { type CharacterJson } from 'hanzi-writer';
  import { untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { loadStrokes } from '../lib/chars';
  import { StrokeInput, type PenEvent, type Point } from '../lib/pen-input';
  import type { StrokeResult } from '../lib/practice';
  import { settings } from '../lib/settings.svelte';

  /** Cuadro donde se traza un carácter. Cambiar `run` lo empieza de nuevo. */
  let {
    char,
    data,
    run,
    outline,
    oncomplete,
  }: { char: string; data: CharacterJson; run: number; /** Si falta, lo que diga Ajustes. */ outline?: boolean; oncomplete: (strokes: StrokeResult[]) => void } = $props();

  const SIZE = 400; // unidades internas: el SVG se escala por CSS
  const systemDark = new MediaQuery('(prefers-color-scheme: dark)');
  const showOutline = $derived(outline ?? settings.practiceOutline);
  const total = $derived(data.strokes.length);

  let box = $state<HTMLElement>();
  let writer: HanziWriter | undefined;
  let strokes: StrokeResult[] = [];
  let done = $state(0);
  let feedback = $state<string | null>(null);
  let discarding = false;

  const colors = () => {
    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue(name).trim();
    return {
      strokeColor: color('--ink'),
      drawingColor: color('--ink'),
      outlineColor: color('--line'),
      highlightColor: color('--hint'),
    };
  };

  function hint() {
    const stroke = strokes[done];
    if (!stroke) return;
    stroke.hint = true;
    void writer?.highlightStroke(done);
  }

  $effect(() => {
    if (!box) return;
    const el = box;
    const created = HanziWriter.create(el, untrack(() => char), {
      ...colors(),
      width: SIZE,
      height: SIZE,
      padding: 24,
      showCharacter: false,
      showOutline: false,
      drawingWidth: 12,
      drawingFadeDuration: 200,
      strokeFadeDuration: 150,
      strokeHighlightSpeed: 1.2,
      highlightOnComplete: false,
      showHintAfterMisses: false, // las pistas las gestiona hint()
      charDataLoader: (c) => loadStrokes(c),
    });
    el.querySelector('svg')?.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
    writer = created;
    return () => {
      created.cancelQuiz();
      writer = undefined;
      el.replaceChildren();
    };
  });

  // Empezar (o volver a empezar) un carácter.
  $effect(() => {
    if (!box) return;
    void run;
    const symbol = char;
    const current = writer!;
    strokes = data.strokes.map(() => ({ mistakes: 0, hint: false }));
    done = 0;
    feedback = null;
    let stale = false;
    void (async () => {
      await current.setCharacter(symbol);
      if (stale) return;
      if (untrack(() => showOutline)) void current.showOutline({ duration: 0 });
      await current.quiz({
        onMistake: ({ isBackwards }) => {
          const stroke = strokes[done];
          if (discarding || !stroke) return;
          stroke.mistakes++;
          feedback = isBackwards ? 'Empieza por el otro extremo.' : 'Prueba otra vez.';
          const limit = settings.practiceHintAfter;
          if (limit && stroke.mistakes >= limit) hint();
        },
        onCorrectStroke: () => {
          done++;
          feedback = null;
        },
        onComplete: () => oncomplete(strokes),
      });
    })();
    return () => {
      stale = true;
      current.cancelQuiz();
    };
  });

  $effect(() => {
    void (showOutline ? writer?.showOutline({ duration: 0 }) : writer?.hideOutline({ duration: 0 }));
  });

  // Un cambio de tema a mitad de carácter solo cambia los colores.
  $effect(() => {
    void [settings.theme, systemDark.current];
    for (const [name, value] of Object.entries(colors())) {
      void writer?.updateColor(name as keyof ReturnType<typeof colors>, value, { duration: 0 });
    }
  });

  /*
   * Hanzi Writer escucha ratón y dedos directamente, y cualquier contacto (la palma
   * junto al Pencil) corta el trazo. Aquí una capa recibe los punteros, StrokeInput
   * decide cuáles dibujan y a la librería solo le llegan esos, como eventos de ratón.
   */
  const send = (type: 'mousedown' | 'mousemove', { x, y }: Point) =>
    box?.querySelector('svg')?.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, cancelable: true }));
  const finish = () => document.dispatchEvent(new MouseEvent('mouseup'));
  const input = new StrokeInput({
    start: (p) => send('mousedown', p),
    move: (p) => send('mousemove', p),
    end: finish,
    discard: () => {
      discarding = true;
      finish();
      discarding = false;
    },
  });
  const toPen = (e: PointerEvent): PenEvent => ({
    id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, time: e.timeStamp,
  });

  function down(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (e.button !== 0 || !input.down(toPen(e))) return;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  /** Mientras se dibuja, los toques reales de otra parte de la pantalla no llegan a la librería. */
  const shield = (e: Event) => {
    if (e.isTrusted && input.drawing) e.stopImmediatePropagation();
  };
  // Sin esto, Safari puede abrir la lupa o seleccionar texto al mantener el dedo.
  const noDefault = (node: HTMLElement) => {
    const stop = (e: Event) => e.preventDefault();
    node.addEventListener('touchstart', stop, { passive: false });
    return { destroy: () => node.removeEventListener('touchstart', stop) };
  };
</script>

<svelte:window ontouchendcapture={shield} onmouseupcapture={shield} />

<div class="frame" class:grid={settings.practiceGrid}>
  <div class="box" bind:this={box} aria-hidden="true"></div>
  <div
    class="surface"
    role="img"
    aria-label={showOutline ? `Traza el carácter ${char}` : 'Traza el carácter'}
    use:noDefault
    onpointerdown={down}
    onpointermove={(e) => input.move(toPen(e))}
    onpointerup={(e) => input.up(e.pointerId)}
    onpointercancel={(e) => input.cancel(e.pointerId)}
  ></div>
</div>
<div class="under">
  <p role="status">{feedback ?? `Trazo ${Math.min(done + 1, total)} de ${total}`}</p>
  <button class="button" onclick={hint}>Pista</button>
</div>

<style>
  .frame {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    border: 1px solid var(--grid);
    border-radius: 6px;
    background: var(--surface);
  }
  .grid {
    background:
      repeating-linear-gradient(to right, var(--grid) 0 8px, transparent 8px 16px) 0 50% / 100% 1px no-repeat,
      repeating-linear-gradient(to bottom, var(--grid) 0 8px, transparent 8px 16px) 50% 0 / 1px 100% no-repeat,
      var(--surface);
  }
  .box,
  .surface {
    position: absolute;
    inset: 0;
  }
  .box :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .surface {
    cursor: crosshair;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .under {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 12px;
    font-variant-numeric: tabular-nums;
  }
</style>
