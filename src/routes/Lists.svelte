<script lang="ts">
  import ExportDialog from '../components/ExportDialog.svelte';
  import FavoriteButton from '../components/FavoriteButton.svelte';
  import HskTag from '../components/HskTag.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';
  import NameForm from '../components/NameForm.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import { dictionary } from '../lib/dictionary.svelte';
  import { entriesOf, loadSort, saveSort } from '../lib/entries';
  import { FAVORITES, itemKey, type ListItem, type SortBy } from '../lib/lists';
  import { lists } from '../lib/lists.svelte';
  import { loadMore } from '../lib/load-more';
  import { hanziOf } from '../lib/practice';
  import { HSK_LEVELS, categoriesOf, parsePreset, posPlural, presetId, presetName } from '../lib/presets';
  import { pwa } from '../lib/pwa.svelte';
  import { listHref, practiceListHref, studyHref, wordHref } from '../lib/route';
  import { router } from '../lib/router.svelte';
  import { saving, toast } from '../lib/toast.svelte';

  /** Lista abierta; undefined = índice de listas. */
  let { id }: { id: string | undefined } = $props();

  let sortBy = $state<SortBy>(loadSort());
  $effect(() => saveSort(sortBy));

  let dialog = $state<'create' | 'rename' | 'delete' | 'export' | null>(null);

  const list = $derived(id ? lists.get(id) : undefined);
  const entries = $derived(id && dictionary.status === 'ready' ? entriesOf(id, sortBy) : []);

  const preset = $derived(id ? parsePreset(id) : undefined);
  const presetIsSaved = $derived(!!id && !!preset && lists.isSaved(id));

  const opened = $state<Record<number, boolean>>({}); // niveles desplegados, al volver siguen igual
  const PAGE = 60;
  let shown = $state(PAGE);
  let scroller = $state<HTMLElement>();
  $effect(() => {
    void [id, sortBy]; // otra lista u otro orden: desde el principio
    shown = PAGE;
    scroller?.scrollTo(0, 0);
  });

  const words = (n: number) => `${n.toLocaleString('es')} ${n === 1 ? 'palabra' : 'palabras'}`;

  /** Se añade a las del usuario para que los repasos salgan cada día en Estudiar. */
  async function studyPreset() {
    if (!id) return;
    await saving(lists.follow(id));
    location.hash = studyHref(id);
  }
  async function unfollow() {
    if (!id || !list) return;
    const copy = { id, name: list.name };
    await saving(lists.remove(id));
    toast.show(`«${copy.name}» ya no está en tus listas.`, { label: 'Deshacer', run: () => void saving(lists.follow(copy.id)) });
  }

  async function remove(item: ListItem) {
    await saving(lists.toggle(item.listId, item));
    toast.show(`${item.simp} ya no está en la lista.`, { label: 'Deshacer', run: () => void saving(lists.restore(item)) });
  }

  async function create(name: string) {
    const created = await saving(lists.create(name));
    dialog = null;
    if (created) location.hash = listHref(created);
  }

  async function deleteList() {
    if (!id) return;
    dialog = null;
    const name = list?.name;
    await saving(lists.remove(id));
    location.hash = '#/listas';
    toast.show(`Lista «${name}» borrada.`);
  }

  const isCurrent = (item: ListItem) => {
    const r = router.route;
    return r.name === 'word' && r.simp === item.simp && (!r.pinyinNum || r.pinyinNum === item.pinyinNum);
  };
</script>

{#if lists.status === 'error'}
  <div class="message" role="alert">
    <p>No se puede acceder a los datos guardados en este navegador. Si usas una ventana privada, ábrela en una normal.</p>
  </div>
{:else if !id}
  <div class="scroll">
    <header class="index">
      <h1>Listas</h1>
      <button class="button" onclick={() => (dialog = 'create')}>Nueva lista</button>
    </header>
    <ul>
      {#each lists.all as item (item.id)}
        <li>
          <a class="list" href={listHref(item.id)}>
            <span class="name">{item.name}</span>
            <span class="count">{words(lists.itemsOf(item.id).length)}</span>
          </a>
        </li>
      {/each}
    </ul>
    <h2>Vocabulario del HSK</h2>
    {#if dictionary.status === 'ready'}
      {#each HSK_LEVELS as level}
        <details bind:open={() => opened[level] ?? false, (value) => (opened[level] = value)}>
          <summary>
            <Icon name="chevron" /><span class="name">{presetName({ level })}</span>
            <span class="count">{words(lists.itemsOf(presetId(level)).length)}</span>
          </summary>
          <ul>
            <li>
              <a class="list" href={listHref(presetId(level))}>
                <span class="name">Todas</span><span class="count">{words(lists.itemsOf(presetId(level)).length)}</span>
              </a>
            </li>
            {#each categoriesOf(dictionary.presets, level) as { pos, id: category, count } (category)}
              <li>
                <a class="list" href={listHref(category)}>
                  <span class="name">{posPlural(pos)}</span><span class="count">{words(count)}</span>
                </a>
              </li>
            {/each}
          </ul>
        </details>
      {/each}
    {/if}
    {#if !pwa.installed && lists.total}
      <p class="hint">
        Tus listas se guardan solo en este navegador, y Safari puede borrarlas si pasas días sin abrir la web. Instala la
        app o haz una copia en <a href="#/ajustes">Ajustes</a>.
      </p>
    {/if}
  </div>
{:else if lists.status === 'ready' && !list}
  <div class="message">
    <p>Esta lista ya no existe.</p>
    <a class="button" href="#/listas">Ver todas las listas</a>
  </div>
{:else if list}
  <header class="open">
    <a class="back" href="#/listas"><Icon name="back" /> Listas</a>
    <h1>{list.name}</h1>
    <div class="tools">
      <select
        bind:value={() => (preset && sortBy === 'hsk' ? 'date' : sortBy), (by) => (sortBy = by)}
        aria-label="Ordenar por"
      >
        <option value="date">{preset ? 'Más frecuentes' : 'Últimas primero'}</option>
        {#if !preset}<option value="hsk">Por nivel HSK</option>{/if}
        <option value="pinyin">Por pinyin</option>
      </select>
      {#if preset && !presetIsSaved}
        <button class="button" disabled={lists.status !== 'ready'} onclick={studyPreset}>Estudiar</button>
      {:else if id && entries.length}<a class="button" href={studyHref(id)}>Estudiar</a>{/if}
      {#if id && entries.some(({ item }) => hanziOf(item.simp).length)}
        <a class="button" href={practiceListHref(id)}>Practicar trazos</a>
      {/if}
      <button class="button" disabled={!entries.length} onclick={() => (dialog = 'export')}>Exportar</button>
      {#if preset}
        {#if presetIsSaved}<button class="button" onclick={unfollow}>Quitar de mis listas</button>
        {:else}<button class="button" onclick={() => saving(lists.follow(id!))}>Añadir a mis listas</button>{/if}
      {:else if id !== FAVORITES}
        <button class="button" onclick={() => (dialog = 'rename')}>Renombrar</button>
        <button class="button" onclick={() => (dialog = 'delete')}>Borrar</button>
      {/if}
    </div>
  </header>
  <div class="scroll" bind:this={scroller}>
    {#if dictionary.status === 'loading'}
      <p class="message" role="status">Cargando el diccionario…</p>
    {:else if !entries.length}
      <p class="message">Aún no hay palabras. Guárdalas con la estrella del buscador o desde su ficha.</p>
    {:else}
      <p class="total">{words(entries.length)}</p>
      <ul>
        {#each entries.slice(0, shown) as { item, word } (itemKey(item))}
          <li class="word">
            <a href={wordHref(item.simp, item.pinyinNum)} aria-current={isCurrent(item) ? 'true' : undefined}>
              <span class="top">
                <span class="hanzi" lang="zh-Hans">{item.simp}</span>
                <span class="pinyin"><Pinyin num={item.pinyinNum} /></span>
                {#if word?.hsk && !preset}<HskTag hsk={word.hsk} />{/if}
              </span>
              <span class="def">{word?.defs[0] ?? 'Ya no está en el diccionario'}</span>
            </a>
            {#if preset}<FavoriteButton word={item} />
            {:else}
              <button class="remove" aria-label="Quitar {item.simp} de la lista" onclick={() => remove(item)}><Icon name="close" /></button>
            {/if}
          </li>
        {/each}
      </ul>
      {#if shown < entries.length}<div use:loadMore={() => (shown += PAGE)}></div>{/if}
    {/if}
  </div>
{/if}

{#if dialog === 'create'}
  <Modal title="Nueva lista" onclose={() => (dialog = null)}>
    <NameForm label="Nombre" submit="Crear" onsave={create} />
  </Modal>
{:else if dialog === 'export' && list}
  <ExportDialog title={list.name} {entries} onclose={() => (dialog = null)} />
{:else if dialog === 'rename' && list}
  <Modal title="Renombrar la lista" onclose={() => (dialog = null)}>
    <NameForm label="Nombre" value={list.name} submit="Guardar" onsave={(name) => { dialog = null; void saving(lists.rename(list.id, name)); }} />
  </Modal>
{:else if dialog === 'delete' && list}
  <Modal title="¿Borrar «{list.name}»?" onclose={() => (dialog = null)}>
    <p>Se borrará la lista con {words(entries.length)}. No se puede deshacer.</p>
    <div class="confirm">
      <button class="button" onclick={() => (dialog = null)}>Cancelar</button>
      <button class="button danger" onclick={deleteList}>Borrar la lista</button>
    </div>
  </Modal>
{/if}

<style>
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: 24px;
  }
  h1 {
    font-size: 1.5rem;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  ul {
    list-style: none;
  }
  .index {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px 12px;
  }
  h2 {
    padding: 28px 20px 4px;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 56px;
    margin: 0 20px 0 14px;
    border-bottom: 1px solid var(--line);
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    background: var(--hover);
  }
  summary .name {
    flex: 1;
  }
  summary :global(svg) {
    width: 18px;
    color: var(--muted);
  }
  details[open] > summary :global(svg) {
    transform: rotate(90deg);
  }
  details .list {
    min-height: 48px;
    margin-left: 46px;
  }
  .list {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 56px;
    margin: 0 20px;
    border-bottom: 1px solid var(--line);
    text-decoration: none;
  }
  .list:hover {
    background: var(--hover);
  }
  .name {
    overflow-wrap: anywhere;
  }
  .count,
  .total {
    flex: none;
    color: var(--muted);
    font-size: 0.94rem;
  }
  .total {
    padding: 8px 20px 4px;
  }
  .hint {
    padding: 16px 20px;
    color: var(--muted);
    font-size: 0.94rem;
  }
  .open {
    padding: 4px 20px 12px;
    border-bottom: 1px solid var(--line);
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    margin-left: -6px;
    text-decoration: none;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
  select {
    height: 44px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .button:disabled {
    opacity: 0.5;
  }
  .message {
    display: grid;
    justify-items: start;
    gap: 14px;
    padding: 20px;
    color: var(--muted);
  }
  .word {
    display: flex;
    padding: 0 8px;
    content-visibility: auto;
    contain-intrinsic-size: auto 78px;
  }
  .word a {
    flex: 1;
    min-width: 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    text-decoration: none;
  }
  .word a:hover {
    background: var(--hover);
  }
  .word a:focus-visible {
    outline-offset: -2px;
  }
  .word a[aria-current] {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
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
  .remove {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--muted);
  }
  .remove:hover {
    background: var(--hover);
  }
  .confirm {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 20px;
  }
  .danger {
    border-color: #b3261e;
    background: #b3261e;
    color: #fff;
  }
  .danger:hover {
    background: #8f1d17;
  }
</style>
