<script lang="ts">
  import { dictionary } from '../lib/dictionary.svelte';
  import { wordHref } from '../lib/route';

  /** Significado con las palabras chinas que menciona enlazadas a su ficha. */
  let { text }: { text: string } = $props();
  const parts = $derived(text.split(/(\p{Script=Han}+)/u).map((t, i) => ({ t, link: i % 2 === 1 && dictionary.has(t) })));
</script>

{#each parts as { t, link }}{#if link}<a lang="zh-Hans" href={wordHref(t)}>{t}</a>{:else}{t}{/if}{/each}

<style>
  a {
    padding: 8px 2px;
    text-decoration-color: var(--muted);
    text-underline-offset: 4px;
  }
</style>
