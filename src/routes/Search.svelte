<script lang="ts">
  import { untrack } from 'svelte';
  import FavoriteButton from '../components/FavoriteButton.svelte';
  import HskTag from '../components/HskTag.svelte';
  import Icon from '../components/Icon.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import { dictionary } from '../lib/dictionary.svelte';
  import { recent } from '../lib/history.svelte';
  import { router } from '../lib/router.svelte';

  const PAGE = 40;
  const DEBOUNCE_MS = 60;

  let query = $state('');
  let searched = $state(''); // consulta a la que corresponden los resultados
  let results = $state.raw<number[]>([]);
  let shown = $state(PAGE);
  let list = $state<HTMLElement>();
  let input = $state<HTMLInputElement>();

  function run(q: string) {
    results = dictionary.search(q);
    searched = q.trim();
    shown = PAGE;
    list?.scrollTo(0, 0);
  }

  $effect(() => {
    const q = query;
    if (dictionary.status !== 'ready') return;
    const timer = setTimeout(() => untrack(() => run(q)), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  });

  const visible = $derived(results.slice(0, shown).map(dictionary.word));

  // Al abrir una ficha se guarda la búsqueda que llevó a ella.
  const remember = () => recent.add(searched);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    run(query); // sin esperar al debounce
    const first = results[0];
    if (first === undefined) return;
    const word = dictionary.word(first);
    remember();
    input?.blur(); // oculta el teclado del iPad
    location.hash = dictionary.href(word);
  }

  function loadMore(node: HTMLElement) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) shown += PAGE;
      },
      { root: list, rootMargin: '600px' },
    );
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    if (router.side.name !== 'search' || router.route.name === 'settings' || router.route.name === 'credits') return;
    event.preventDefault();
    input?.focus();
    input?.select();
  }

  const isCurrent = (simp: string, pinyinNum: string) => {
    const r = router.route;
    return r.name === 'word' && r.simp === simp && (!r.pinyinNum || r.pinyinNum === pinyinNum);
  };
</script>

<svelte:window {onkeydown} />

<form role="search" onsubmit={submit}>
  <label>
    <Icon name="search" />
    <input
      bind:this={input}
      bind:value={query}
      type="text"
      inputmode="search"
      enterkeyhint="search"
      aria-label="Buscar por hanzi, pinyin o inglés"
      placeholder="Hanzi, pinyin o inglés"
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
    />
    {#if query}
      <button type="button" aria-label="Borrar la búsqueda" onclick={() => { query = ''; input?.focus(); }}>
        <Icon name="close" />
      </button>
    {/if}
  </label>
</form>

<div class="scroll" bind:this={list}>
  {#if dictionary.status === 'loading'}
    <p class="message" role="status">Cargando el diccionario…</p>
  {:else if dictionary.status === 'error'}
    <div class="message" role="alert">
      <p>No se ha podido cargar el diccionario. Comprueba la conexión.</p>
      <button class="button" onclick={dictionary.retry}>Reintentar</button>
    </div>
  {:else if !searched}
    {#if recent.items.length}
      <div class="recent-head">
        <h2>Búsquedas recientes</h2>
        <button class="clear" onclick={recent.clear}>Borrar</button>
      </div>
      <ul class="recent">
        {#each recent.items as item (item)}
          <li><button class="button" onclick={() => (query = item)}>{item}</button></li>
        {/each}
      </ul>
    {:else}
      <div class="message">
        <p>Puedes escribir el pinyin con tonos o sin ellos.</p>
        <ul class="recent">
          {#each ['nihao', 'zhong1', 'nǚ', '学习', 'friend'] as item}
            <li><button class="button" onclick={() => (query = item)}>{item}</button></li>
          {/each}
        </ul>
      </div>
    {/if}
  {:else if !results.length}
    <p class="message" role="status">Sin resultados para «{searched}». Prueba sin tonos o con menos letras.</p>
  {:else}
    <ul class="results">
      {#each visible as word (word.id)}
        <li>
          <a
            href={dictionary.href(word)}
            onclick={remember}
            aria-current={isCurrent(word.simp, word.pinyinNum) ? 'true' : undefined}
          >
            <span class="top">
              <span class="hanzi" lang="zh-Hans">{word.simp}</span>
              <span class="pinyin"><Pinyin num={word.pinyinNum} /></span>
              {#if word.hsk}<HskTag hsk={word.hsk} />{/if}
            </span>
            <span class="def">{word.defs[0]}</span>
          </a>
          <FavoriteButton {word} />
        </li>
      {/each}
    </ul>
    {#if shown < results.length}
      {#key shown}<div use:loadMore></div>{/key}
    {/if}
  {/if}
</div>

<style>
  form {
    padding: 16px 16px 12px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 52px;
    padding: 0 4px 0 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--muted);
  }
  label:focus-within {
    border-color: var(--ink);
    box-shadow: 0 0 0 1px var(--ink);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
    font-family: system-ui, var(--hanzi);
    font-size: 1.12rem;
  }
  input::placeholder {
    color: var(--muted);
    opacity: 1;
  }
  label button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 8px;
    background: none;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: 24px;
  }
  .message {
    display: grid;
    justify-items: start;
    gap: 14px;
    padding: 12px 20px;
    color: var(--muted);
  }
  .message .recent {
    padding: 0;
    color: var(--ink);
  }
  .recent-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 8px 0 20px;
  }
  .clear {
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    background: none;
    color: var(--muted);
  }
  .recent {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 4px 20px;
    list-style: none;
  }
  .results {
    list-style: none;
  }
  .results li {
    display: flex;
    padding: 0 8px;
    content-visibility: auto;
    contain-intrinsic-size: auto 78px;
  }
  .results a {
    flex: 1;
    min-width: 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    text-decoration: none;
  }
  .results a:hover {
    background: var(--hover);
  }
  .results a[aria-current] {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .results a:focus-visible {
    outline-offset: -2px;
  }
  .top {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }
  .hanzi {
    font-size: 1.6rem;
    line-height: 1.3;
  }
  .pinyin {
    flex: 1;
    min-width: 0;
  }
  .def {
    display: block;
    overflow: hidden;
    color: var(--muted);
    font-size: 0.94rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
