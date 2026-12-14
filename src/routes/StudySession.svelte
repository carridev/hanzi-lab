<script lang="ts">
  import { untrack } from 'svelte';
  import AudioButtons from '../components/AudioButtons.svelte';
  import Meanings from '../components/Meanings.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import WriteWord from '../components/WriteWord.svelte';
  import { dictionary } from '../lib/dictionary.svelte';
  import { frontDefs } from '../lib/front';
  import { wordKey } from '../lib/lists';
  import { mistakesLabel } from '../lib/practice';
  import { settings } from '../lib/settings.svelte';
  import { speech } from '../lib/speech.svelte';
  import { RATINGS, intervalLabel, nextCard, queueSize, rate, type CardRef, type CardType, type Progress } from '../lib/srs';
  import { study } from '../lib/study.svelte';
  import { saving } from '../lib/toast.svelte';

  /** Con `drill`, práctica libre de un solo tipo: no cambia los repasos ni cuenta para el límite. */
  let { listIds, drill }: { listIds: string[]; drill?: CardType } = $props();
  let round: CardRef[] = []; // lo que queda de la ronda de práctica
  const practiced = new Set<string>();

  let card = $state.raw<CardRef | undefined>();
  /** Con la respuesta a la vista: cómo quedaría la tarjeta con cada valoración. */
  let outcomes = $state.raw<Progress[] | null>(null);
  let written = $state<number | null>(null); // fallos al escribirla
  let clue = $state(false); // significado a la vista antes de responder
  let left = $state(0);
  let reviewed = $state(0);
  let turn = $state(0);
  let undoLast = $state.raw<{ card: CardRef; run: () => Promise<void> } | null>(null);
  let busy = false;

  const word = $derived(card && dictionary.find(card.simp, card.pinyinNum));
  const writing = $derived(card && card.type !== 'recognition' && settings.studyWrite && !outcomes);
  const manyReadings = $derived(card ? dictionary.readings(card.simp).length > 1 : false);

  function show(next: CardRef | undefined) {
    card = next;
    outcomes = null;
    written = null;
    clue = false;
    turn++;
    if (next?.type === 'listening') speech.speak(next.simp);
  }
  function startRound() {
    round = study.round(listIds[0]!, drill!, practiced);
    if (round.some((c) => practiced.has(wordKey(c)))) practiced.clear(); // lista agotada: vuelve a empezar
    for (const c of round) practiced.add(wordKey(c));
    reviewed = 0;
    advance();
  }
  function advance(lastWord?: string) {
    if (drill) {
      left = round.length;
      show(round[0]);
      return;
    }
    const now = Date.now();
    const queue = study.queue(listIds, now);
    left = queueSize(queue);
    show(nextCard(queue, now, lastWord));
  }
  untrack(() => (drill ? startRound() : advance()));

  function reveal() {
    if (!card || outcomes) return;
    const ref = card;
    const now = Date.now();
    outcomes = drill ? [] : RATINGS.map(({ grade }) => rate(ref, study.progressOf(ref), grade, now));
  }

  async function answer(index: number) {
    if (drill) {
      const [done, ...rest] = round;
      if (!done || !outcomes) return;
      round = index ? rest : [...rest, done]; // las falladas vuelven al final
      if (index) reviewed++;
      advance();
      return;
    }
    const outcome = outcomes?.[index];
    if (!card || !outcome || busy) return;
    busy = true;
    const done = card;
    const undo = await saving(study.review(done, outcome));
    busy = false;
    if (!undo) return; // no se guardó: la tarjeta sigue aquí
    undoLast = { card: done, run: undo };
    reviewed++;
    advance(wordKey(done));
  }

  async function undo() {
    if (!undoLast || busy) return;
    busy = true;
    const last = undoLast;
    undoLast = null;
    await saving(last.run());
    busy = false;
    reviewed--;
    left = queueSize(study.queue(listIds, Date.now()));
    show(last.card);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const key = e.key.toLowerCase();
    if ((key === ' ' || key === 'enter') && (e.target as Element).closest('button, a, input, select')) return; // ya lo activa el navegador
    if (key === ' ' || key === 'enter') {
      if (outcomes) void answer(2);
      else reveal();
    } else if (key >= '1' && key <= '4') void answer(Number(key) - 1);
    else if (key === 'r' && card && (outcomes || card.type === 'listening')) speech.speak(card.simp);
    else if (key === 'z') void undo();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window {onkeydown} />

{#snippet defs(lang: string, texts: string[] | undefined)}
  {#if texts}<ul {lang}>{#each frontDefs(texts, word!) as def}<li>{def}</li>{/each}</ul>{/if}
{/snippet}

<div class="session" class:writing>
  <div class="bar">
    <span role="status">{left ? `Quedan ${left}` : ''}</span>
    {#if undoLast}<button class="button" onclick={undo}>Deshacer</button>{/if}
  </div>

  {#if !card || !word}
    <div class="done">
      {#if drill}
        <h1>{reviewed ? 'Ronda terminada' : 'Esta lista no tiene palabras'}</h1>
        {#if reviewed}
          <p>Has practicado {reviewed} {reviewed === 1 ? 'palabra' : 'palabras'}.</p>
          <button class="button" onclick={startRound}>Otra ronda</button>
        {/if}
      {:else}
        <h1>{reviewed ? 'Has terminado por ahora' : 'No hay nada que estudiar ahora'}</h1>
        {#if reviewed}
          {@const days = study.streak(Date.now())}
          <p>{reviewed} {reviewed === 1 ? 'repaso' : 'repasos'}. Llevas {days} {days === 1 ? 'día seguido' : 'días seguidos'} estudiando.</p>
        {/if}
      {/if}
      <a class="button" href="#/estudiar">Volver a Estudiar</a>
    </div>
  {:else}
    {#key turn}
      <article>
        {#if !outcomes}
          {#if card.type === 'recognition'}
            <p class="ask">¿Cómo se lee y qué significa?</p>
            <p class="hanzi" lang="zh-Hans">{card.simp}</p>
            {#if manyReadings}<p class="note">Se lee de varias formas.{word.pos ? ` Esta: ${word.pos.join(', ')}.` : ''}</p>{/if}
          {:else}
            <div class="question">
              <p class="ask">{card.type === 'listening' ? 'Escucha: ¿qué palabra es?' : card.type === 'pinyin' ? '¿Qué palabra se lee así?' : '¿Cómo se escribe?'}</p>
              {#if card.type === 'listening'}<AudioButtons text={card.simp} />
              {:else if card.type === 'pinyin'}<p class="pinyin big"><Pinyin num={card.pinyinNum} /></p>{/if}
              {#if card.type === 'production' || clue}
                <div class="defs">
                  {@render defs('en', word.defs)}
                  {#if settings.showSpanish}{@render defs('es', word.defsEs)}{/if}
                </div>
                {#if word.pos}<p class="note">{word.pos.join(', ')}</p>{/if}
              {:else}
                <!-- Muchas palabras suenan igual: el significado dice cuál es. -->
                <button class="button clue" onclick={() => (clue = true)}>Ver significado</button>
              {/if}
            </div>
            {#if settings.studyWrite}
              <div class="pad"><WriteWord simp={card.simp} oncomplete={(mistakes) => { written = mistakes; reveal(); }} /></div>
            {/if}
          {/if}
        {:else}
          <p class="hanzi" lang="zh-Hans">{card.simp}</p>
          <p class="pinyin"><Pinyin num={card.pinyinNum} /></p>
          {#if written !== null}<p class="note" role="status">Al escribirla: {mistakesLabel(written).toLowerCase()}.</p>{/if}
          <div class="tools">
            <AudioButtons text={card.simp} />
            <a class="button" href={dictionary.href(word)}>Ver ficha</a>
          </div>
          <div class="meanings"><Meanings {word} /></div>
        {/if}
      </article>
    {/key}

    <div class="actions">
      {#if outcomes && drill}
        <button class="button rating" onclick={() => answer(0)}>Otra vez</button>
        <button class="button rating" onclick={() => answer(2)}>La sé</button>
      {:else if outcomes}
        {#each RATINGS as { label }, i}
          <button class="button rating" onclick={() => answer(i)}>
            {label}<span>{intervalLabel(outcomes[i]!.due - outcomes[i]!.lastReview)}</span>
          </button>
        {/each}
      {:else}<button class="button reveal" onclick={reveal}>Mostrar respuesta</button>{/if}
    </div>
  {/if}
</div>

<style>
  .session {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    max-width: 600px;
    margin: 0 auto;
    padding: 0 20px;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .bar button {
    color: var(--ink);
  }
  article {
    flex: 1;
    padding: 12px 0 24px;
  }
  .pad {
    margin-top: 12px;
  }
  /* iPad en horizontal y Mac: la pregunta al lado del cuadro, para que quepa entero. */
  @media (min-width: 900px) {
    .writing {
      width: 100%;
      max-width: 980px;
    }
    .writing article {
      display: grid;
      grid-template-columns: minmax(0, 1fr) min(560px, calc(100dvh - 390px));
      gap: 40px;
      align-items: start;
      padding-bottom: 0;
    }
    .pad {
      margin-top: 0;
    }
  }
  .ask,
  .note {
    color: var(--muted);
  }
  .ask {
    margin-bottom: 12px;
  }
  .note {
    margin-top: 8px;
  }
  .hanzi {
    font-size: clamp(3.6rem, 17vw, 7rem);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .pinyin {
    font-size: 1.7rem;
    line-height: 1.3;
  }
  .big {
    font-size: clamp(2.2rem, 9vw, 3.4rem);
    overflow-wrap: anywhere;
  }
  .clue {
    margin-top: 14px;
  }
  .defs {
    margin-top: 12px;
  }
  .ask + .defs {
    margin-top: 0;
  }
  .defs ul {
    list-style: none;
  }
  .defs ul:first-child {
    font-size: 1.35rem;
    line-height: 1.4;
  }
  .defs ul + ul {
    margin-top: 10px;
    color: var(--muted);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 14px 0 18px;
  }
  .actions {
    position: sticky;
    bottom: 0;
    display: flex;
    gap: 8px;
    padding: 12px 0 16px;
    background: var(--bg);
  }
  .reveal,
  .rating {
    flex: 1;
    min-height: 60px;
  }
  .reveal {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
  }
  .reveal:hover {
    background: var(--muted);
  }
  .rating {
    flex-direction: column;
    gap: 0;
    padding: 6px 4px;
    font-weight: 600;
    line-height: 1.3;
  }
  .rating span {
    color: var(--muted);
    font-size: 0.82rem;
    font-weight: 400;
  }
  .done {
    display: grid;
    flex: 1;
    place-content: center;
    justify-items: center;
    gap: 14px;
    text-align: center;
  }
  h1 {
    font-size: 1.5rem;
  }
</style>
