<script lang="ts">
  import Icon from './components/Icon.svelte';
  import { dictionary } from './lib/dictionary.svelte';
  import './lib/offline.svelte';
  import { entriesOf, loadSort } from './lib/entries';
  import { lists } from './lib/lists.svelte';
  import { pwa } from './lib/pwa.svelte';
  import { router } from './lib/router.svelte';
  import { toast } from './lib/toast.svelte';
  import CharCard from './routes/CharCard.svelte';
  import Credits from './routes/Credits.svelte';
  import Lists from './routes/Lists.svelte';
  import Practice from './routes/Practice.svelte';
  import Search from './routes/Search.svelte';
  import Settings from './routes/Settings.svelte';
  import Study from './routes/Study.svelte';
  import StudySession from './routes/StudySession.svelte';
  import WordCard from './routes/WordCard.svelte';

  const route = $derived(router.route);
  const isCard = $derived(route.name === 'word' || route.name === 'char');
  const side = $derived(router.side);
  const isPractice = $derived(route.name === 'practice' || route.name === 'practice-list');
  const isSettings = $derived(route.name === 'settings' || route.name === 'credits');
  const isStudy = $derived(route.name === 'study' || route.name === 'drill');
  const isFull = $derived(isSettings || isPractice || isStudy);
  const needsWords = $derived(isCard || isPractice || isStudy);
  const hasBack = $derived(isCard || isPractice || route.name === 'credits' || route.name === 'drill' || (route.name === 'study' && !!route.deck));

  $effect(() => {
    const title = { search: '', word: '', char: '', lists: 'Listas', study: 'Estudiar', drill: 'Practicar', practice: 'Práctica', 'practice-list': 'Práctica', settings: 'Ajustes', credits: 'Créditos' }[route.name];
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
  <div class="pane side" class:active={side.name === 'search'} inert={isFull || side.name !== 'search'}><Search /></div>
  <div class="pane side" class:active={side.name === 'lists'} inert={isFull || side.name !== 'lists'}>
    <Lists id={side.name === 'lists' ? side.id : undefined} />
  </div>
  <div class="pane detail">
    {#if hasBack}{@render backBar()}{/if}
    {#key route}
      <div class="scroll">
        {#if route.name === 'settings'}<Settings />
        {:else if route.name === 'credits'}<Credits />
        {:else if needsWords && dictionary.status === 'loading'}<p class="empty" role="status">Cargando el diccionario…</p>
        {:else if needsWords && dictionary.status === 'error'}
          <div class="empty" role="alert">
            <p>No se ha podido cargar el diccionario.</p>
            <button class="button" onclick={dictionary.retry}>Reintentar</button>
          </div>
        {:else if route.name === 'word'}<WordCard simp={route.simp} pinyinNum={route.pinyinNum} />
        {:else if route.name === 'char'}<CharCard char={route.char} />
        {:else if route.name === 'practice'}<Practice items={[route]} />
        {:else if route.name === 'practice-list' || isStudy}
          {#if lists.status === 'ready'}
            {#if route.name === 'study' && !route.deck}<Study />
            {:else if route.name === 'study'}<StudySession listIds={route.deck === 'todo' ? lists.all.map((l) => l.id) : [route.deck!]} />
            {:else if route.name === 'drill'}<StudySession listIds={[route.id]} drill={route.type} />
            {:else if route.name === 'practice-list'}<Practice items={entriesOf(route.id, loadSort()).map((e) => e.item)} />{/if}
          {:else if lists.status === 'error'}<p class="empty" role="alert">No se puede acceder a tus listas.</p>{/if}
        {:else}<p class="empty">{side.name === 'lists' ? 'Abre una palabra de tus listas para ver aquí su ficha.' : 'Busca una palabra y ábrela para ver aquí su ficha.'}</p>{/if}
      </div>
    {/key}
  </div>
</main>

{#if toast.current}
  <div class="toast" role="status">
    {toast.current.text}
    {#if toast.current.action}
      <button onclick={() => { toast.current?.action?.run(); toast.hide(); }}>{toast.current.action.label}</button>
    {/if}
  </div>
{/if}

{#if pwa.updateReady}
  <div class="update" role="status">
    Hay una versión nueva. <button class="button" onclick={pwa.update}>Actualizar</button>
  </div>
{/if}

<nav aria-label="Principal">
  <a href="#/" aria-current={!isSettings && !isStudy && side.name === 'search' ? 'page' : undefined}><Icon name="search" /> Buscar</a>
  <a href="#/listas" aria-current={!isSettings && !isStudy && side.name === 'lists' ? 'page' : undefined}><Icon name="list" /> Listas</a>
  <a href="#/estudiar" aria-current={isStudy ? 'page' : undefined}><Icon name="cards" /> Estudiar</a>
  <a href="#/ajustes" aria-current={isSettings ? 'page' : undefined}><Icon name="settings" /> Ajustes</a>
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
  main:not(.card, .full) .side.active,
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

  .toast {
    position: fixed;
    z-index: 1;
    bottom: calc(76px + var(--safe-bottom));
    left: 50%;
    display: flex;
    align-items: center;
    gap: 8px;
    width: max-content;
    max-width: calc(100vw - 32px);
    min-height: 48px;
    padding: 2px 16px;
    transform: translateX(-50%);
    border-radius: var(--radius);
    background: var(--ink);
    color: var(--bg);
  }
  .toast button {
    min-height: 44px;
    margin-right: -10px;
    padding: 0 10px;
    border: 0;
    background: none;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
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
    main:not(.full) :is(.side.active, .detail) {
      visibility: visible;
    }
    main:not(.full) .side {
      right: auto;
      width: 380px;
      border-right: 1px solid var(--line);
    }
    main:not(.full) .detail {
      left: 380px;
    }
  }
</style>
