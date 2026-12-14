<script lang="ts">
  import Modal from '../components/Modal.svelte';
  import { lists } from '../lib/lists.svelte';
  import { drillHref, studyHref } from '../lib/route';
  import { settings } from '../lib/settings.svelte';
  import { CARD_LABELS, CARD_TYPES, queueSize, type CardType } from '../lib/srs';
  import { study, typesOf } from '../lib/study.svelte';
  import { saving } from '../lib/toast.svelte';

  let now = $state(Date.now());
  const refresh = () => {
    if (!document.hidden) now = Date.now(); // al volver a la app puede ser otro día
  };

  const all = $derived(study.queue(lists.all.map((l) => l.id), now));
  const pending = $derived(all.learning.length + all.due.length);
  const streak = $derived(study.streak(now));
  const today = $derived(study.today(now));

  let editing = $state<string | null>(null);
  /** Guarda lo que muestran las casillas: con dos toques seguidos, lo guardado aún no incluye el primero. */
  const saveTypes = (id: string, form: HTMLFormElement) =>
    void saving(lists.setCards(id, new FormData(form).getAll('type') as CardType[]));
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const typesLabel = (n: number) => (n ? `${n} ${n === 1 ? 'tipo' : 'tipos'} de ejercicio` : 'No se estudia');
</script>

<svelte:document onvisibilitychange={refresh} />

<div class="page">
  <h1>Estudiar</h1>

  <dl>
    <div><dt>Pendientes hoy</dt><dd>{pending}</dd></div>
    <div><dt>Nuevas</dt><dd>{all.fresh.length}</dd></div>
    <div><dt>{streak === 1 ? 'Día seguido' : 'Días seguidos'}</dt><dd>{streak}</dd></div>
  </dl>

  {#if queueSize(all)}
    <a class="button start" href={studyHref('todo')}>Estudiar todo</a>
  {:else if !lists.all.some((l) => lists.itemsOf(l.id).length)}
    <p class="notice">
      Para estudiar, guarda palabras en una lista: con la estrella del buscador van a Favoritos y aparecen aquí como
      tarjetas. También puedes empezar por una <a href="#/listas">lista del HSK</a>.
    </p>
  {:else}
    <p class="notice">
      No queda nada por hoy.{#if today.fresh >= settings.newPerDay}{' '}Ya has llegado al límite de tarjetas nuevas.{/if}
      Si quieres seguir, abre los ejercicios de una lista y pulsa Practicar.
    </p>
  {/if}
  {#if today.reviews}<p class="muted">Hoy llevas {today.reviews} {today.reviews === 1 ? 'repaso' : 'repasos'}.</p>{/if}

  <section>
    <h2>Por lista</h2>
    <ul>
      {#each lists.all as list (list.id)}
        {@const queue = study.queue([list.id], now)}
        <li>
          <div class="what">
            <span class="name">{list.name}</span>
            <span class="muted">{count(queue.learning.length + queue.due.length, 'pendiente')}, {count(queue.fresh.length, 'nueva')}</span>
          </div>
          <button class="button" aria-label="Ejercicios de {list.name}: {typesLabel(typesOf(list.id).length)}" onclick={() => (editing = list.id)}>
            Ejercicios
          </button>
          {#if queueSize(queue)}<a class="button" aria-label="Estudiar {list.name}" href={studyHref(list.id)}>Estudiar</a>{/if}
        </li>
      {/each}
    </ul>
  </section>

  <section>
    <h2>Opciones</h2>
    <label>
      Tarjetas nuevas al día
      <select bind:value={settings.newPerDay}>
        {#each [0, 5, 10, 15, 20, 30, 50] as n}<option value={n}>{n}</option>{/each}
      </select>
    </label>
    <label>Dibujar el hanzi cuando no se muestra <input type="checkbox" bind:checked={settings.studyWrite} /></label>
  </section>
</div>

{#if editing && lists.get(editing)}
  {@const id = editing}
  <Modal title="Ejercicios de {lists.get(id)?.name}" onclose={() => (editing = null)}>
    <form onchange={(e) => saveTypes(id, e.currentTarget)}>
      {#each CARD_TYPES as type}
        <div class="type">
          <label><input type="checkbox" name="type" value={type} checked={typesOf(id).includes(type)} /> {CARD_LABELS[type]}</label>
          {#if lists.itemsOf(id).length}
            <a class="button" aria-label="Practicar ahora: {CARD_LABELS[type]}" href={drillHref(id, type)}>Practicar</a>
          {/if}
        </div>
      {/each}
    </form>
    <p class="muted help">
      <strong>Practicar</strong> empieza ahora con ese ejercicio, las veces que quieras, sin cambiar tus repasos.
    </p>
    <p class="muted help">
      Las casillas eligen los del estudio diario. Los que marques se reparten entre las palabras nuevas. Cada palabra estrena como mucho uno al día. Sin
      ninguno marcado, la lista no se estudia. Al desmarcar uno se conserva su progreso.</p>
  </Modal>
{/if}

<style>
  h1 {
    margin-bottom: 16px;
    font-size: 1.5rem;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 0 0 20px;
    padding: 14px 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  dl div {
    display: flex;
    flex-direction: column-reverse;
    justify-content: flex-end;
    padding: 0 16px;
  }
  dl div + div {
    border-left: 1px solid var(--line);
  }
  dt {
    color: var(--muted);
    font-size: 0.88rem;
  }
  dd {
    margin: 0;
    font-size: 2rem;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
  }
  .start {
    width: 100%;
    min-height: 52px;
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
  }
  .start:hover {
    background: var(--muted);
  }
  .muted {
    color: var(--muted);
    font-size: 0.94rem;
  }
  .start + .muted,
  .notice + .muted,
  .help {
    margin-top: 12px;
  }
  section {
    margin-top: 32px;
  }
  ul {
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 68px;
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
  }
  .what {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .name {
    overflow-wrap: anywhere;
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 52px;
    border-bottom: 1px solid var(--line);
  }
  .type {
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid var(--line);
  }
  .type label {
    flex: 1;
    justify-content: flex-start;
    gap: 12px;
    border: 0;
  }
  input {
    flex: none;
    width: 24px;
    height: 24px;
    accent-color: var(--ink);
  }
  select {
    height: 40px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
</style>
