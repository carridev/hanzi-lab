import { Rating, State, createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs';
import { wordKey, type WordRef } from './lists';

export const CARD_TYPES = ['recognition', 'production', 'pinyin', 'listening'] as const;
export type CardType = (typeof CARD_TYPES)[number];
export const DEFAULT_TYPES: CardType[] = ['recognition'];
export const CARD_LABELS: Record<CardType, string> = {
  recognition: 'Hanzi → pinyin y significado',
  production: 'Significado → hanzi',
  pinyin: 'Pinyin → hanzi y significado',
  listening: 'Audio → hanzi y significado',
};

export type CardRef = WordRef & { type: CardType };
/** Progreso guardado de una tarjeta. Pertenece a la palabra, no a la lista: se comparte entre listas. */
export type Progress = CardRef & {
  due: number;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: State;
  lastReview: number;
};
/** Lo estudiado en un día ("2026-12-14"). */
export type DayLog = { day: string; reviews: number; fresh: number };
export type ProgressData = { cards: Progress[]; days: DayLog[] };

export const cardKey = (c: CardRef) => `${wordKey(c)} ${c.type}`;

// ---------------------------------------------------------------------- Días

/** El día de estudio cambia a las 4:00, para que repasar de madrugada cuente como la víspera. */
const DAY_START_HOUR = 4;

export function dayStart(now: number, offset = 0): number {
  const d = new Date(now);
  const early = d.getHours() < DAY_START_HOUR ? 1 : 0;
  // Con los campos de la fecha, y no sumando 24 h, los cambios de hora no desplazan el corte.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - early + offset, DAY_START_HOUR).getTime();
}
export const dayKey = (now: number, offset = 0) => new Date(dayStart(now, offset)).toLocaleDateString('sv-SE');

/** Días seguidos estudiando. Hoy aún no rompe la racha si no se ha estudiado. */
export function streak(days: ReadonlyMap<string, DayLog>, now: number): number {
  const studied = (offset: number) => (days.get(dayKey(now, offset))?.reviews ?? 0) > 0;
  let offset = studied(0) ? 0 : -1;
  let count = 0;
  while (studied(offset)) {
    count++;
    offset--;
  }
  return count;
}

// -------------------------------------------------------------- Programación

export const RATINGS = [
  { grade: Rating.Again, label: 'Otra vez' },
  { grade: Rating.Hard, label: 'Difícil' },
  { grade: Rating.Good, label: 'Bien' },
  { grade: Rating.Easy, label: 'Fácil' },
] as const satisfies { grade: Grade; label: string }[];
export type { Grade };

const scheduler = fsrs({ enable_fuzz: true }); // reparte los repasos para que no se acumulen el mismo día

const toCard = (p: Progress | undefined, now: number): Card =>
  p
    ? {
        due: new Date(p.due),
        stability: p.stability,
        difficulty: p.difficulty,
        elapsed_days: 0,
        scheduled_days: p.scheduledDays,
        learning_steps: p.learningSteps,
        reps: p.reps,
        lapses: p.lapses,
        state: p.state,
        last_review: new Date(p.lastReview),
      }
    : createEmptyCard(new Date(now));

export function rate({ simp, pinyinNum, type }: CardRef, progress: Progress | undefined, grade: Grade, now: number): Progress {
  const { card } = scheduler.next(toCard(progress, now), new Date(now), grade);
  return {
    simp,
    pinyinNum,
    type,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: now,
  };
}

/** "10 min", "3 días", "2 meses": cuándo volverá la tarjeta. */
export function intervalLabel(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} ${days === 1 ? 'día' : 'días'}`;
  const one = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 });
  const months = days / 30.4;
  if (months < 12) return `${one(months)} ${one(months) === '1' ? 'mes' : 'meses'}`;
  return `${one(days / 365)} ${one(days / 365) === '1' ? 'año' : 'años'}`;
}

// ---------------------------------------------------------------------- Cola

/** Sin nada más que repasar, se adelantan las tarjetas que vuelven en menos de esto. */
const LEARN_AHEAD_MS = 20 * 60_000;

export type Queue = {
  /** En aprendizaje: vuelven a los pocos minutos. */
  learning: Progress[];
  due: Progress[];
  fresh: CardRef[];
};

/**
 * Lo que toca hoy de un mazo. `newLeft` son las tarjetas nuevas que aún caben hoy.
 * De cada palabra se estrena una tarjeta al día (ver dos seguidas daría la respuesta), del
 * tipo activado que menos se haya estrenado: así se mezclan desde el primer día.
 */
export function buildQueue(deck: CardRef[], progress: ReadonlyMap<string, Progress>, now: number, newLeft: number): Queue {
  const queue: Queue = { learning: [], due: [], fresh: [] };
  const today = dayStart(now);
  const tomorrow = dayStart(now, 1);
  const seenWords = new Set<string>();
  for (const p of progress.values()) if (p.lastReview >= today) seenWords.add(wordKey(p));

  const started = new Map<CardType, number>(); // tarjetas estrenadas de cada tipo
  const countStart = (type: CardType) => started.set(type, (started.get(type) ?? 0) + 1);
  const pending = new Map<string, CardRef[]>(); // palabra → tarjetas sin estrenar
  const added = new Set<string>();
  for (const ref of deck) {
    const key = cardKey(ref);
    if (added.has(key)) continue; // la palabra puede estar en varias listas
    added.add(key);
    const p = progress.get(key);
    if (!p) {
      const word = wordKey(ref);
      if (seenWords.has(word)) continue;
      const refs = pending.get(word);
      if (refs) refs.push(ref);
      else pending.set(word, [ref]);
      continue;
    }
    countStart(ref.type);
    if (p.state !== State.Review) queue.learning.push(p);
    else if (p.due < tomorrow) queue.due.push(p);
  }
  for (const refs of pending.values()) {
    if (queue.fresh.length >= newLeft) break;
    const least = refs.reduce((a, b) => ((started.get(b.type) ?? 0) < (started.get(a.type) ?? 0) ? b : a));
    queue.fresh.push(least);
    countStart(least.type);
  }
  queue.learning.sort((a, b) => a.due - b.due);
  queue.due.sort((a, b) => a.due - b.due);
  return queue;
}

export const queueSize = (q: Queue) => q.learning.length + q.due.length + q.fresh.length;

/** Siguiente tarjeta, o undefined si no queda nada ahora. Evita repetir la palabra recién vista. */
export function nextCard(queue: Queue, now: number, lastWord?: string): CardRef | undefined {
  const other = <T extends CardRef>(cards: T[]) => cards.find((c) => wordKey(c) !== lastWord);
  const ready = queue.learning.filter((c) => c.due <= now);
  const soon = queue.learning.filter((c) => c.due <= now + LEARN_AHEAD_MS);
  return other(ready) ?? other(queue.due) ?? other(queue.fresh) ?? other(soon) ?? queue.due[0] ?? soon[0] ?? queue.fresh[0];
}

// ---------------------------------------------------------- Práctica libre

const ROUND_SIZE = 20;

/**
 * Palabras para una ronda de práctica: primero las ya empezadas, barajadas, y si no llegan,
 * las siguientes de la lista. `done` son las de rondas anteriores, que solo vuelven al agotarse.
 */
export function practiceRound<T extends WordRef>(
  words: T[],
  started: ReadonlySet<string>,
  done: ReadonlySet<string>,
  random: () => number = Math.random,
): T[] {
  const left = words.filter((w) => !done.has(wordKey(w)));
  const pool = left.length ? left : words;
  const shuffle = (list: T[]) =>
    list.map((w) => ({ w, order: random() })).sort((a, b) => a.order - b.order).map(({ w }) => w);
  const known = shuffle(pool.filter((w) => started.has(wordKey(w))));
  return shuffle([...known, ...pool.filter((w) => !started.has(wordKey(w)))].slice(0, ROUND_SIZE));
}
