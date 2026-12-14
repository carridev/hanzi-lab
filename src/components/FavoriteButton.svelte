<script lang="ts">
  import { FAVORITES, type WordRef } from '../lib/lists';
  import { lists } from '../lib/lists.svelte';
  import { saving } from '../lib/toast.svelte';
  import Icon from './Icon.svelte';

  let { word, label = false }: { word: WordRef; label?: boolean } = $props();
  const on = $derived(lists.has(FAVORITES, word));
</script>

<button
  class:button={label}
  class:icon={!label}
  class:on
  aria-pressed={on}
  aria-label={label ? undefined : `Favorito: ${word.simp}`}
  disabled={lists.status !== 'ready'}
  onclick={() => saving(lists.toggle(FAVORITES, word))}
>
  <Icon name="star" />{#if label} Favorito{/if}
</button>

<style>
  .icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--muted);
  }
  .icon:hover {
    background: var(--hover);
  }
  .on {
    color: var(--ink);
  }
  .on :global(svg) {
    fill: #e0a100;
    stroke: #b88400;
  }
</style>
