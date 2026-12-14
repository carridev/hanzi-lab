<script lang="ts">
  import AudioButtons from '../components/AudioButtons.svelte';
  import CharPanel from '../components/CharPanel.svelte';
  import FavoriteButton from '../components/FavoriteButton.svelte';
  import HskTag from '../components/HskTag.svelte';
  import ListPicker from '../components/ListPicker.svelte';
  import Meanings from '../components/Meanings.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import { dictionary } from '../lib/dictionary.svelte';
  import { lists } from '../lib/lists.svelte';
  import { charHref, practiceHref, wordHref } from '../lib/route';
  import { isHanzi } from '../lib/practice';
  import type { Word } from '../lib/types';

  let { simp, pinyinNum }: { simp: string; pinyinNum?: string } = $props();

  const readings = $derived(dictionary.readings(simp));
  const word = $derived(readings.find((r) => r.pinyinNum === pinyinNum) ?? readings[0]);
  const others = $derived(readings.filter((r) => r !== word));
  let picking = $state(false);
  const chars = $derived([...simp]);

  /** Cada hanzi con la lectura que tiene en esta palabra y su significado suelto. */
  const breakdown = $derived.by(() => {
    if (!word) return [];
    if (chars.length === 1) return isHanzi(simp) ? [{ char: simp, heading: null }] : [];
    const syllables = word.pinyinNum.split(' ');
    const aligned = syllables.length === chars.length;
    // Un carácter repetido sale una vez, con su primera lectura: 妹妹 mèi mei → mèi.
    return chars
      .map((char, i) => ({ char, syllable: aligned ? syllables[i]! : '' }))
      .filter(({ char }, i) => isHanzi(char) && chars.indexOf(char) === i)
      .map(({ char, syllable }) => {
        const own = dictionary.readings(char);
        const lower = syllable.toLowerCase();
        const entry: Word | undefined =
          own.find((r) => r.pinyinNum.toLowerCase() === lower) ??
          // El tono puede ser neutro dentro de la palabra: 朋友 peng2 you5 / 友 you3.
          own.find((r) => r.pinyinNum.toLowerCase().slice(0, -1) === lower.slice(0, -1)) ??
          own[0];
        const pinyinNum = syllable === 'r5' ? 'er2' : syllable || entry?.pinyinNum;
        return { char, heading: { ...(pinyinNum && { pinyinNum }), ...(entry && { def: entry.defs[0]! }) } };
      });
  });
</script>

{#if !word}
  <div class="page">
    <h1 class="missing" lang="zh-Hans">{simp}</h1>
    <p>Esta palabra no está en el diccionario.</p>
    {#if chars.some(isHanzi)}
      <ul class="others">
        {#each [...new Set(chars)].filter(isHanzi) as char}
          <li><a class="button" lang="zh-Hans" href={charHref(char)}>{char}</a></li>
        {/each}
      </ul>
    {/if}
  </div>
{:else}
  <article class="page">
    <header>
      <h1 lang="zh-Hans" aria-label={simp} style:--count={Math.max(chars.length, 2)}>
        {#each chars as char}
          {#if isHanzi(char)}<a class="cell" href={charHref(char)} aria-label="Ver el carácter {char}">{char}</a>
          {:else}<span class="plain">{char}</span>{/if}
        {/each}
      </h1>
      <p class="pinyin"><Pinyin num={word.pinyinNum} /></p>
      <p class="facts">
        {#if word.hsk}<HskTag hsk={word.hsk} />{/if}
        {#if word.pos}<span>{word.pos.join(', ')}</span>{/if}
        {#if word.trad}<span>Tradicional: <span lang="zh-Hant">{word.trad.replace(/\//g, ' / ')}</span></span>{/if}
        {#if word.classifiers}<span>Clasificador: <span lang="zh-Hans">{word.classifiers.join(' ')}</span></span>{/if}
      </p>
      <AudioButtons text={simp} />
      <div class="save">
        <FavoriteButton {word} label />
        <button class="button" disabled={lists.status !== 'ready'} onclick={() => (picking = true)}>
          Listas{lists.countFor(word) ? ` (${lists.countFor(word)})` : ''}
        </button>
        {#if chars.some(isHanzi)}<a class="button" href={practiceHref(simp, word.pinyinNum)}>Practicar</a>{/if}
      </div>
      {#if picking}<ListPicker {word} onclose={() => (picking = false)} />{/if}
      {#if others.length}
        <p class="hint">Se lee de varias formas y la voz del dispositivo elige una: puede no ser esta.</p>
      {/if}
    </header>

    <section>
      <h2>Significados</h2>
      <Meanings {word} />
    </section>

    {#if others.length}
      <section>
        <h2>Otras lecturas de <span lang="zh-Hans">{simp}</span></h2>
        <ul class="rows">
          {#each others as other (other.id)}
            <li>
              <a href={wordHref(simp, other.pinyinNum)}>
                <span class="row-pinyin"><Pinyin num={other.pinyinNum} /></span>
                <span class="row-def">{other.defs[0]}</span>
                {#if other.hsk}<HskTag hsk={other.hsk} />{/if}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if breakdown.length}
      <section>
        <h2>{breakdown.length > 1 ? 'Caracteres' : 'Carácter'}</h2>
        {#each breakdown as { char, heading } (char)}
          <div class="char"><CharPanel {char} {heading} openFirst={chars.length === 1} /></div>
        {/each}
      </section>
    {/if}
  </article>
{/if}

<style>
  .missing {
    font-size: 3rem;
    font-weight: 400;
  }
  header {
    display: grid;
    gap: 12px;
  }
  h1 {
    --cell: min(132px, calc((100% - (var(--count) - 1) * 6px) / var(--count)));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    container-type: inline-size;
    font-weight: 400;
  }
  /* Cuadrícula 田字格, la de los cuadernos de caligrafía. */
  .cell {
    display: grid;
    place-items: center;
    width: max(60px, var(--cell));
    aspect-ratio: 1;
    border: 1px solid var(--grid);
    border-radius: 4px;
    background:
      repeating-linear-gradient(to right, var(--grid) 0 5px, transparent 5px 10px) 0 50% / 100% 1px no-repeat,
      repeating-linear-gradient(to bottom, var(--grid) 0 5px, transparent 5px 10px) 50% 0 / 1px 100% no-repeat,
      var(--surface);
    font-size: clamp(42px, calc(78cqw / var(--count)), 100px);
    line-height: 1;
    text-decoration: none;
  }
  .cell:hover {
    border-color: var(--muted);
  }
  .plain {
    font-size: 2.4rem;
  }
  .pinyin {
    font-size: 1.7rem;
    line-height: 1.3;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 16px;
    color: var(--muted);
  }
  .facts:empty {
    display: none;
  }
  .save {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .hint {
    color: var(--muted);
    font-size: 0.88rem;
  }
  section {
    margin-top: 32px;
  }
  h2 {
    margin-bottom: 8px;
  }
  .others {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
    list-style: none;
  }
  .char {
    padding: 16px 0 28px;
  }
  .char + .char {
    padding-top: 28px;
    border-top: 1px solid var(--grid);
  }
  .rows {
    border-top: 1px solid var(--line);
    list-style: none;
  }
  .rows a {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 52px;
    padding: 6px 4px;
    border-bottom: 1px solid var(--line);
    text-decoration: none;
  }
  .rows a:hover {
    background: var(--hover);
  }
  .row-pinyin {
    min-width: 4em;
  }
  .row-def {
    flex: 1;
    min-width: 0;
    color: var(--muted);
    font-size: 0.94rem;
  }
</style>
