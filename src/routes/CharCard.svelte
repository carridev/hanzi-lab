<script lang="ts">
  import AudioButtons from '../components/AudioButtons.svelte';
  import CharPanel from '../components/CharPanel.svelte';
  import HskTag from '../components/HskTag.svelte';
  import Meanings from '../components/Meanings.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import { dictionary } from '../lib/dictionary.svelte';

  let { char }: { char: string } = $props();
  const readings = $derived(dictionary.readings(char));
</script>

<article class="page">
  <h1 lang="zh-Hans">{char}</h1>
  {#if readings.length}<AudioButtons text={char} />{/if}
  {#each readings as word (word.id)}
    <section>
      <p class="reading">
        <span class="pinyin"><Pinyin num={word.pinyinNum} /></span>
        {#if word.hsk}<HskTag hsk={word.hsk} />{/if}
        {#if word.pos}<span class="pos">{word.pos.join(', ')}</span>{/if}
      </p>
      <Meanings {word} />
    </section>
  {/each}
  <section><CharPanel {char} openFirst /></section>
</article>

<style>
  h1 {
    margin-bottom: 12px;
    font-size: 5rem;
    font-weight: 400;
    line-height: 1.15;
  }
  section {
    margin-top: 28px;
  }
  .reading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 14px;
    margin-bottom: 6px;
  }
  .pinyin {
    font-size: 1.5rem;
  }
  .pos {
    color: var(--muted);
  }
</style>
