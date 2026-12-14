<script lang="ts">
  import Icon from './components/Icon.svelte';
  import { dictionary } from './lib/dictionary.svelte';
  import './lib/offline.svelte';
  import { pwa } from './lib/pwa.svelte';
  import { router } from './lib/router.svelte';
  import CharCard from './routes/CharCard.svelte';
  import Credits from './routes/Credits.svelte';
  import Search from './routes/Search.svelte';
  import Settings from './routes/Settings.svelte';
  import WordCard from './routes/WordCard.svelte';

  const route = $derived(router.route);
  const isCard = $derived(route.name === 'word' || route.name === 'char');
  const isFull = $derived(route.name === 'settings' || route.name === 'credits');

  $effect(() => {
    const title = { search: '', word: '', char: '', settings: 'Ajustes', credits: 'Créditos' }[route.name];
    const label = route.name === 'word' ? route.simp : route.name === 'char' ? route.char : title;
    document.title = label ? `${label} · Hanzi Lab` : 'Hanzi Lab';
  });
</script>

{#snippet backBar()}
  <div class="bar">
    <button onclick={router.back}><Icon name="back" /> Atrás</button>
  </div>
{/snippet}

<!-- El buscador sigue montado detrás de la ficha para conservar la consulta y el scroll. -->
<main class:card={isCard} class:full={isFull}>
  <div class="pane search" inert={isFull}><Search /></div>
  <div class="pane detail">
    {#if isCard || route.name === 'credits'}{@render backBar()}{/if}
    {#key route}
      <div class="scroll">
        {#if route.name === 'settings'}<Settings />
        {:else if route.name === 'credits'}<Credits />
        {:else if isCard && dictionary.status === 'loading'}<p class="empty" role="status">Cargando el diccionario…</p>
        {:else if isCard && dictionary.status === 'error'}
          <div class="empty" role="alert">
            <p>No se ha podido cargar el diccionario.</p>
            <button class="button" onclick={dictionary.retry}>Reintentar</button>
          </div>
        {:else if route.name === 'word'}<WordCard simp={route.simp} pinyinNum={route.pinyinNum} />
        {:else if route.name === 'char'}<CharCard char={route.char} />
        {:else}<p class="empty">Busca una palabra y ábrela para ver aquí su ficha.</p>{/if}
      </div>
    {/key}
  </div>
</main>

{#if pwa.updateReady}
  <div class="update" role="status">
    Hay una versión nueva. <button class="button" onclick={pwa.update}>Actualizar</button>
  </div>
{/if}

<nav aria-label="Principal">
  <a href="#/" aria-current={isFull ? undefined : 'page'}><Icon name="search" /> Buscar</a>
  <a href="#/ajustes" aria-current={isFull ? 'page' : undefined}><Icon name="settings" /> Ajustes</a>
</nav>

<style>
  :global(#app) {
    display: flex;
    flex-direction: column;
  }
  main {
    position: relative;
    flex: 1;
    min-height: 0;
    padding-top: env(safe-area-inset-top, 0px);
  }
  .pane {
    position: absolute;
    inset: env(safe-area-inset-top, 0px) 0 0;
    display: flex;
    flex-direction: column;
    visibility: hidden; /* y no display:none, que perdería el scroll */
  }
  main:not(.card, .full) .search,
  main:is(.card, .full) .detail {
    visibility: visible;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .bar {
    flex: none;
    padding: 4px 8px 0;
  }
  .bar button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    padding: 0 12px 0 6px;
    border: 0;
    border-radius: 8px;
    background: none;
  }
  .bar button:hover {
    background: var(--hover);
  }
  .empty {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    height: 100%;
    padding: 24px;
    color: var(--muted);
    text-align: center;
  }

  .update {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 8px 16px;
    border-top: 1px solid var(--line);
    background: var(--surface);
  }
  nav {
    display: flex;
    flex: none;
    justify-content: center;
    padding-bottom: var(--safe-bottom);
    border-top: 1px solid var(--line);
    background: var(--surface);
  }
  nav a {
    display: grid;
    justify-items: center;
    flex: 0 1 140px;
    padding: 7px 0 5px;
    color: var(--muted);
    font-size: 0.76rem;
    text-decoration: none;
  }
  nav a[aria-current] {
    color: var(--ink);
    font-weight: 600;
  }
  nav a:focus-visible {
    outline-offset: -3px;
  }

  /* iPad en horizontal y Mac: buscador a la izquierda, ficha a la derecha. */
  @media (min-width: 900px) {
    main:not(.full) .pane {
      visibility: visible;
    }
    main:not(.full) .search {
      right: auto;
      width: 380px;
      border-right: 1px solid var(--line);
    }
    main:not(.full) .detail {
      left: 380px;
    }
  }
</style>
