import { dictionary } from './dictionary.svelte';
import { lists } from './lists.svelte';
import { settings } from './settings.svelte';
import {
  CARD_TYPES, DEFAULT_TYPES, buildQueue, cardKey, dayKey, streak, type CardRef, type CardType, type DayLog, type Progress,
} from './srs';

export const typesOf = (listId: string): CardType[] => lists.get(listId)?.cards ?? DEFAULT_TYPES;

/** Tarjetas de varias listas: primero las palabras que se guardaron antes. */
const deckOf = (listIds: string[]): CardRef[] =>
  listIds.flatMap((id) => {
    const enabled = typesOf(id);
    const types = CARD_TYPES.filter((t) => enabled.includes(t));
    return lists
      .itemsOf(id)
      .filter(({ simp, pinyinNum }) => dictionary.find(simp, pinyinNum))
      .sort((a, b) => Math.abs(a.addedAt) - Math.abs(b.addedAt)) // en las predefinidas es negativa: antes las frecuentes
      .flatMap(({ simp, pinyinNum }) => types.map((type) => ({ simp, pinyinNum, type })));
  });

const dayLog = (now: number): DayLog => {
  const day = dayKey(now);
  return lists.progress.days.get(day) ?? { day, reviews: 0, fresh: 0 };
};

export const study = {
  queue: (listIds: string[], now: number) =>
    buildQueue(deckOf(listIds), lists.progress.cards, now, Math.max(0, settings.newPerDay - dayLog(now).fresh)),
  streak: (now: number) => streak(lists.progress.days, now),
  today: dayLog,
  progressOf: (card: CardRef) => lists.progress.cards.get(cardKey(card)),

  /** Guarda un repaso y devuelve cómo deshacerlo. */
  async review(card: CardRef, outcome: Progress): Promise<() => Promise<void>> {
    const before = study.progressOf(card);
    const day = dayLog(outcome.lastReview);
    await lists.saveReview(outcome, { day: day.day, reviews: day.reviews + 1, fresh: day.fresh + (before ? 0 : 1) });
    return () => lists.undoReview(card, before, day);
  },
};
