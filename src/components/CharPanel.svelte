<script lang="ts">
  import { loadChar } from '../lib/chars';
  import { dictionary } from '../lib/dictionary.svelte';
  import { charHref, practiceHref } from '../lib/route';
  import { layoutOf, originOf } from '../lib/structure';
  import Pinyin from './Pinyin.svelte';
  import Strokes from './Strokes.svelte';
  import WordsByLevel from './WordsByLevel.svelte';

  /** Trazos, desglose, origen y palabras de un carácter. `heading` añade su lectura en la palabra. */
  let {
    char,
    heading = null,
    openFirst = false,
  }: { char: string; heading?: { pinyinNum?: string; def?: string } | null; openFirst?: boolean } = $props();

  let attempt = $state(0);
  const info = $derived.by(() => {
    void attempt;
    return loadChar(char);
  });

  /** Lectura de un componente: antes la tónica que la de sufijo (子 zǐ, no zi). */
  const part = (c: string) => {
    const readings = dictionary.readings(c);
    return readings.find((r) => !r.pinyinNum.endsWith('5')) ?? readings[0];
  };
</script>

{#snippet link(c: string)}<a class="inline" lang="zh-Hans" href={charHref(c)}>{c}</a>{/snippet}

<div class="panel">
  {#await info}
    <p class="muted" role="status">Cargando {char}…</p>
  {:then data}
    {@const origin = originOf(data)}
    {@const layout = layoutOf(data.decomposition)}
    <div class="top">
      {#if data.strokes}
        <div>
          <Strokes {char} strokes={data.strokes} />
          <a class="button practice" href={practiceHref(char, heading?.pinyinNum)}>Practicar</a>
        </div>
      {:else}
        <div class="static">
          <span lang="zh-Hans">{char}</span>
          <p class="muted">Sin datos de trazos.</p>
        </div>
      {/if}
      <div class="facts">
        {#if heading}
          <p class="heading">
            <a lang="zh-Hans" href={charHref(char)}>{char}</a>
            {#if heading.pinyinNum}<span class="pinyin"><Pinyin num={heading.pinyinNum} /></span>{/if}
            {#if heading.def}<span class="muted">{heading.def}</span>{/if}
          </p>
        {/if}
        {#if data.gloss}<p lang="en">{data.gloss}</p>{/if}
        {#if data.radical}
          <p>Radical: {#if data.radical === char}el propio carácter{:else}{@render link(data.radical)}{/if}</p>
        {/if}
        {#if data.components.length}
          <div>
            <p>Componentes{layout ? `, ${layout}` : ''}:</p>
            <ul>
              {#each data.components as c}
                {@const word = part(c)}
                <li>
                  <a class="part" href={charHref(c)}>
                    <span class="glyph" lang="zh-Hans">{c}</span>
                    {#if word}<span class="what"><Pinyin num={word.pinyinNum} /><span class="muted">{word.defs[0]}</span></span>
                    {:else}
                      {#await loadChar(c) then partData}
                        {#if partData.gloss}<span class="what muted">{partData.gloss}</span>{/if}
                      {:catch}{''}{/await}
                    {/if}
                  </a>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        {#if origin}
          <p>
            Origen: {origin.type.toLowerCase()}.
            {#if origin.semantic}{@render link(origin.semantic)} aporta el significado{#if origin.hint}&nbsp;(<span lang="en">{origin.hint}</span>){/if}{/if}{#if origin.semantic && origin.phonetic}{' '}y {/if}{#if origin.phonetic}{@render link(origin.phonetic)} aporta el sonido{/if}{#if origin.semantic || origin.phonetic}.{/if}
            {#if origin.hint && !origin.semantic}<span lang="en">{origin.hint}.</span>{/if}
          </p>
        {/if}
      </div>
    </div>
    <WordsByLevel {char} levels={data.wordsByLevel} {openFirst} />
  {:catch}
    <div class="notice" role="alert">
      <p>No se han podido cargar los datos de {char}.</p>
      <button class="button" onclick={() => attempt++}>Reintentar</button>
    </div>
  {/await}
</div>

<style>
  .practice {
    width: 100%;
    margin-top: 8px;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 20px 24px;
  }
  .facts {
    display: grid;
    flex: 1 1 260px;
    align-content: start;
    gap: 12px;
    min-width: 0;
  }
  .heading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 12px;
  }
  .heading a {
    font-size: 1.7rem;
    line-height: 1.2;
    text-decoration: none;
  }
  .pinyin {
    font-size: 1.2rem;
  }
  .muted {
    color: var(--muted);
  }
  .inline {
    padding: 8px 4px;
    font-size: 1.15rem;
    line-height: 1;
    text-decoration-color: var(--muted);
    text-underline-offset: 4px;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
    list-style: none;
  }
  .part {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    max-width: 260px;
    padding: 4px 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    text-decoration: none;
  }
  .part:hover {
    background: var(--hover);
  }
  .glyph {
    font-size: 1.6rem;
    line-height: 1.2;
  }
  .what {
    display: grid;
    min-width: 0;
    font-size: 0.88rem;
    line-height: 1.35;
  }
  .what .muted,
  .what.muted {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .static {
    width: 180px;
    text-align: center;
  }
  .static span {
    font-size: 7rem;
    line-height: 1.2;
  }
  .notice {
    display: grid;
    justify-items: start;
    gap: 10px;
  }
</style>
