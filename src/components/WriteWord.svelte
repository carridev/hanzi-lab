<script lang="ts">
  import { loadPracticeChars } from '../lib/practice-chars';
  import { totalMistakes } from '../lib/practice';
  import StrokePad from './StrokePad.svelte';

  /** Escribir una palabra de memoria, carácter a carácter. */
  let { simp, oncomplete }: { simp: string; oncomplete: (mistakes: number) => void } = $props();
  let index = $state(0);
  let mistakes = 0;
  const loading = $derived(loadPracticeChars(simp));
</script>

{#await loading}
  <p role="status">Cargando los trazos…</p>
{:then chars}
  {@const current = chars[index]}
  {#if current}
    {#if chars.length > 1}
      <p class="written">
        Carácter {index + 1} de {chars.length}
        <span lang="zh-Hans">{chars.slice(0, index).map((c) => c.char).join('')}</span>
      </p>
    {/if}
    <StrokePad
      char={current.char}
      data={current.data}
      run={index}
      outline={false}
      oncomplete={(strokes) => {
        mistakes += totalMistakes(strokes);
        if (index + 1 < chars.length) index++;
        else oncomplete(mistakes);
      }}
    />
  {:else}<p>No hay datos de trazos: escríbelo en papel y muestra la respuesta.</p>{/if}
{:catch}
  <p role="alert">No se han podido cargar los trazos: escríbelo en papel y muestra la respuesta.</p>
{/await}

<style>
  .written {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    color: var(--muted);
  }
  span {
    color: var(--ink);
    font-size: 1.6rem;
    line-height: 1;
  }
</style>
