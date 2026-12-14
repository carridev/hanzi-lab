<script lang="ts">
  import type { CharacterJson } from 'hanzi-writer';
  import { mistakesLabel, strokeNotes, totalMistakes, type StrokeResult } from '../lib/practice';

  /** El carácter terminado, con los trazos fallados en color y numerados. */
  let { char, data, strokes }: { char: string; data: CharacterJson; strokes: StrokeResult[] } = $props();
  const notes = $derived(strokeNotes(strokes));
  const kind = (s: StrokeResult | undefined) => (s?.mistakes ? 'wrong' : s?.hint ? 'hint' : '');
</script>

<!-- Los datos usan un cuadro de 1024 con el eje Y hacia arriba y la base en 900. -->
<svg viewBox="-66 -66 1156 1156" role="img" aria-label="{char}, terminado">
  <g transform="translate(0 900) scale(1 -1)">
    {#each data.strokes as d, i}<path {d} class={kind(strokes[i])} />{/each}
  </g>
  {#each data.medians as median, i}
    {#if kind(strokes[i])}
      {@const [x, y] = median[0] as [number, number]}
      <g class="number {kind(strokes[i])}" transform="translate({x} {900 - y})"><circle r="38" /><text dy="17">{i + 1}</text></g>
    {/if}
  {/each}
</svg>
<div role="status">
  <p class="total">{mistakesLabel(totalMistakes(strokes))}</p>
  {#if notes.length}
    <ul>{#each notes as note (note.stroke)}<li>{note.text}</li>{/each}</ul>
  {/if}
</div>

<style>
  svg {
    display: block;
    width: 100%;
    border: 1px solid var(--grid);
    border-radius: 6px;
    background: var(--surface);
  }
  path {
    fill: var(--ink);
  }
  path.wrong,
  .wrong circle {
    fill: var(--wrong);
  }
  path.hint,
  .hint circle {
    fill: var(--hint);
  }
  circle {
    stroke: var(--surface);
    stroke-width: 8;
  }
  text {
    fill: var(--surface);
    font-size: 48px;
    font-weight: 700;
    text-anchor: middle;
  }
  .total {
    margin-top: 12px;
    font-weight: 600;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 20px;
    color: var(--muted);
    list-style: none;
  }
</style>
