<script lang="ts">
  import { dictionary } from '../lib/dictionary.svelte';
  import { hskLabel } from '../lib/types';
  import Icon from './Icon.svelte';
  import Pinyin from './Pinyin.svelte';

  let { char, levels, openFirst = false }: { char: string; levels: Record<string, number[]>; openFirst?: boolean } = $props();

  const MAX_NON_HSK = 50; // límite del build
  const groups = $derived(
    ['1', '2', '3', '4', '5', '6', '7', 'none']
      .filter((key) => levels[key]?.length)
      .map((key) => ({
        key,
        ids: levels[key]!,
        title: key === 'none' ? 'Fuera del HSK' : `HSK ${hskLabel(Number(key))}`,
        note: key === 'none' && levels[key]!.length >= MAX_NON_HSK ? 'las 50 más frecuentes' : String(levels[key]!.length),
      })),
  );

  // Las palabras solo se pintan al desplegar: 不 tiene más de cien en HSK 7–9.
  let open = $state<Record<string, boolean>>({});
  const isOpen = (key: string, i: number) => open[key] ?? (openFirst && i === 0);
</script>

{#if groups.length}
  <h3>Palabras con <span lang="zh-Hans">{char}</span></h3>
  {#each groups as group, i (group.key)}
    <details
      open={isOpen(group.key, i)}
      ontoggle={(e) => (open[group.key] = e.currentTarget.open)}
    >
      <summary><Icon name="chevron" /> {group.title} <span class="note">{group.note}</span></summary>
      {#if isOpen(group.key, i)}
        <ul>
          {#each group.ids.map(dictionary.word) as word (word.id)}
            <li>
              <a href={dictionary.href(word)}>
                <span class="hanzi" lang="zh-Hans">{word.simp}</span>
                <span class="pinyin"><Pinyin num={word.pinyinNum} /></span>
                <span class="def">{word.defs[0]}</span>
              </a>
            </li>
          {/each}
        </ul>
      {/if}
    </details>
  {/each}
{/if}

<style>
  h3 {
    margin: 20px 0 4px;
    font-size: 1rem;
    font-weight: 600;
  }
  details {
    border-bottom: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary :global(svg) {
    width: 18px;
    color: var(--muted);
    transition: transform 0.15s;
  }
  details[open] > summary :global(svg) {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    summary :global(svg) {
      transition: none;
    }
  }
  .note {
    margin-left: auto;
    color: var(--muted);
    font-size: 0.88rem;
    font-variant-numeric: tabular-nums;
  }
  ul {
    padding-bottom: 10px;
    list-style: none;
  }
  a {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
    padding: 8px 8px 8px 24px;
    border-radius: 8px;
    text-decoration: none;
  }
  a:hover {
    background: var(--hover);
  }
  .hanzi {
    font-size: 1.35rem;
    line-height: 1.4;
  }
  .def {
    flex: 1 1 12em;
    color: var(--muted);
    font-size: 0.94rem;
  }
</style>
