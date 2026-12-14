<script lang="ts">
  import { settings } from '../lib/settings.svelte';
  import type { Word } from '../lib/types';
  import Definition from './Definition.svelte';

  let { word }: { word: Word } = $props();
  const spanish = $derived(settings.showSpanish ? word.defsEs : undefined);
</script>

<!-- El inglés va primero: el español es en parte traducción automática y tiene errores. -->
<ol lang="en">
  {#each word.defs as def}<li><Definition text={def} /></li>{/each}
</ol>
{#if spanish}
  <p class="language">En español (traducción orientativa)</p>
  <ol lang="es" class="secondary">
    {#each spanish as def}<li><Definition text={def} /></li>{/each}
  </ol>
{/if}

<style>
  ol {
    padding-left: 1.7rem;
    max-width: 62ch;
  }
  li {
    padding: 3px 0 3px 4px;
  }
  li::marker {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .language {
    margin: 16px 0 4px;
    color: var(--muted);
    font-size: 0.88rem;
  }
  .secondary {
    font-size: 0.94rem;
  }
</style>
