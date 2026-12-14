<script lang="ts">
  import { untrack } from 'svelte';
  import AudioButtons from '../components/AudioButtons.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import StrokePad from '../components/StrokePad.svelte';
  import StrokeSummary from '../components/StrokeSummary.svelte';
  import { loadChar, loadStrokes } from '../lib/chars';
  import { dictionary } from '../lib/dictionary.svelte';
  import { hanziOf, mistakesLabel, totalMistakes, type StrokeResult } from '../lib/practice';
  import { router } from '../lib/router.svelte';
  import { settings } from '../lib/settings.svelte';

  type Item = { simp: string; pinyinNum?: string };
  let { items }: { items: Item[] } = $props();

  // Las palabras se fijan al entrar: si la lista cambia en otra ventana, no se mueven.
  const words = untrack(() => items.filter((i) => hanziOf(i.simp).length));
  let wordIndex = $state(0);
  let charIndex = $state(0);
  let run = $state(0);
  let attempt = $state(0);
  let results = $state<(StrokeResult[] | undefined)[]>([]);

  const item = $derived(words[wordIndex]);
  const word = $derived.by(() => {
    const readings = item ? dictionary.readings(item.simp) : [];
    return readings.find((r) => r.pinyinNum === item?.pinyinNum) ?? readings[0];
  });

  /** Los caracteres de la palabra que tienen trazos, ya cargados. */
  const prepare = async (simp: string) =>
    (
      await Promise.all(
        hanziOf(simp).map(async (char) => ((await loadChar(char)).strokes ? { char, data: await loadStrokes(char) } : null)),
      )
    ).filter((c) => c !== null);
  const loading = $derived.by(() => {
    void attempt;
    return prepare(item?.simp ?? '');
  });

  function goToWord(index: number) {
    wordIndex = index;
    charIndex = 0;
    results = [];
    run++;
  }
  function retry() {
    results[charIndex] = undefined;
    run++;
  }
  const isLastWord = $derived(wordIndex === words.length - 1);
</script>

<div class="page">
  {#if !item}
    <p>No hay caracteres chinos que practicar.</p>
  {:else}
    <header>
      {#if words.length > 1}
        <div class="position">
          <span>Palabra {wordIndex + 1} de {words.length}</span>
          <button class="button" disabled={wordIndex === 0} onclick={() => goToWord(wordIndex - 1)}>Anterior</button>
          <button class="button" disabled={isLastWord} onclick={() => goToWord(wordIndex + 1)}>Saltar</button>
        </div>
      {/if}
      {#if word}
        <p class="pinyin"><Pinyin num={word.pinyinNum} /></p>
        <p class="def" lang="en">{word.defs[0]}</p>
        <AudioButtons text={item.simp} />
      {/if}
    </header>

    {#await loading}
      <p class="work" role="status">Cargando los trazos…</p>
    {:then chars}
      {@const current = chars[charIndex]}
      {@const result = results[charIndex]}
      {@const next = chars.findIndex((_, i) => !results[i])}
      {#if !current}
        <div class="work">
          <p>No hay datos de trazos para <span lang="zh-Hans">{item.simp}</span>.</p>
        </div>
      {:else}
        <div class="work">
          <div hidden={!!result}>
            <StrokePad
              char={current.char}
              data={current.data}
              {run}
              oncomplete={(strokes) => (results[charIndex] = strokes)}
            />
          </div>
          {#if result}
            <StrokeSummary char={current.char} data={current.data} strokes={result} />
            {#if chars.length > 1 && next === -1}
              <p class="whole">
                Palabra completa: {mistakesLabel(results.reduce((sum, r) => sum + totalMistakes(r ?? []), 0)).toLowerCase()}.
              </p>
            {/if}
            <div class="actions">
              <button class="button" onclick={retry}>Otra vez</button>
              {#if next !== -1}
                <button class="button main" onclick={() => { charIndex = next; }}>Siguiente carácter</button>
              {:else}
                {#if chars.length > 1}<button class="button" onclick={() => goToWord(wordIndex)}>Repetir la palabra</button>{/if}
                {#if !isLastWord}<button class="button main" onclick={() => goToWord(wordIndex + 1)}>Siguiente palabra</button>
                {:else}<button class="button main" onclick={router.back}>Terminar</button>{/if}
              {/if}
            </div>
          {/if}
        </div>
      {/if}
      {#if chars.length > 1}
        <ol class="chars" aria-label="Caracteres de la palabra">
          {#each chars as { char }, i}
            {@const r = results[i]}
            {@const shown = settings.practiceOutline || r}
            <li>
              <button
                aria-current={i === charIndex ? 'step' : undefined}
                aria-label="{shown ? char : `Carácter ${i + 1}`}{r ? `, ${mistakesLabel(totalMistakes(r)).toLowerCase()}` : ''}"
                onclick={() => (charIndex = i)}
              >
                <span class="glyph" lang="zh-Hans">{shown ? char : i + 1}</span>
                <span class="score" class:bad={r && totalMistakes(r)}>{r ? totalMistakes(r) || '✓' : ''}</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
    {:catch}
      <div class="work" role="alert">
        <p>No se han podido cargar los trazos.</p>
        <button class="button" onclick={() => attempt++}>Reintentar</button>
      </div>
    {/await}

    <fieldset>
      <legend>Opciones</legend>
      <label>Contorno de guía <input type="checkbox" bind:checked={settings.practiceOutline} /></label>
      <label>Cuadrícula <input type="checkbox" bind:checked={settings.practiceGrid} /></label>
      <label>
        Mostrar el trazo
        <select bind:value={settings.practiceHintAfter}>
          <option value={1}>Tras 1 fallo</option>
          <option value={2}>Tras 2 fallos</option>
          <option value={3}>Tras 3 fallos</option>
          <option value={5}>Tras 5 fallos</option>
          <option value={0}>Nunca</option>
        </select>
      </label>
    </fieldset>
  {/if}
</div>

<style>
  .page {
    display: grid;
    justify-content: center;
    grid-template-columns: minmax(0, 560px);
    gap: 16px;
    max-width: none;
    padding-top: 4px;
    padding-bottom: 24px;
  }
  .position {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .position span {
    flex: 1;
  }
  .button:disabled {
    opacity: 0.5;
  }
  .pinyin {
    font-size: 1.7rem;
    line-height: 1.3;
  }
  .def {
    margin-bottom: 10px;
    color: var(--muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .main {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
  }
  .main:hover {
    background: var(--muted);
  }
  .whole {
    margin-top: 8px;
  }
  .chars {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
  }
  .chars button {
    position: relative;
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .chars button[aria-current] {
    border: 2px solid var(--ink);
  }
  .glyph {
    font-size: 1.8rem;
    line-height: 1;
  }
  .score {
    position: absolute;
    right: 4px;
    bottom: 1px;
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 700;
  }
  .score.bad {
    color: var(--wrong);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font-weight: 600;
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 48px;
    border-bottom: 1px solid var(--line);
  }
  input {
    width: 24px;
    height: 24px;
    accent-color: var(--ink);
  }
  select {
    height: 40px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }

  /* iPad en horizontal y Mac: el cuadro a la izquierda, entero y sin desplazar la página. */
  @media (min-width: 900px) {
    .page {
      grid-template-columns: min(640px, calc(100dvh - 250px)) 320px;
      grid-template-rows: auto auto 1fr;
      column-gap: 40px;
    }
    .work {
      grid-row: 1 / span 3;
      grid-column: 1;
    }
    header,
    .chars,
    fieldset {
      grid-column: 2;
    }
  }
</style>
