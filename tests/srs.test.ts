import { describe, expect, it } from 'vitest';
import { Rating, State } from 'ts-fsrs';
import {
  buildQueue, cardKey, dayKey, dayStart, intervalLabel, nextCard, queueSize, rate, streak,
  type CardRef, type CardType, type DayLog, type Grade, type Progress,
  practiceRound,
} from '../src/lib/srs';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const NOW = new Date(2026, 11, 14, 10).getTime();
const ref = (simp: string, type: CardType = 'recognition'): CardRef => ({ simp, pinyinNum: 'x1', type });
const map = (...cards: Progress[]) => new Map(cards.map((c) => [cardKey(c), c]));
/** Aplica valoraciones seguidas, cada una cuando vence la tarjeta. */
const play = (card: CardRef, ...grades: Grade[]) => {
  let now = NOW;
  let p: Progress | undefined;
  for (const g of grades) {
    p = rate(card, p, g, now);
    now = p.due;
  }
  return p!;
};

describe('programación FSRS', () => {
  it('una tarjeta nueva: fallar la devuelve en un minuto, «Fácil» la manda a otro día', () => {
    expect(rate(ref('好'), undefined, Rating.Again, NOW).due - NOW).toBe(MIN);
    expect(rate(ref('好'), undefined, Rating.Good, NOW).due - NOW).toBe(10 * MIN);
    const easy = rate(ref('好'), undefined, Rating.Easy, NOW);
    expect(easy.state).toBe(State.Review);
    expect(easy.due - NOW).toBeGreaterThan(2 * DAY);
  });

  it('los intervalos crecen al acertar', () => {
    const gaps = [2, 3, 4, 5].map((n) => {
      const p = play(ref('好'), ...Array<Grade>(n).fill(Rating.Good));
      return p.due - p.lastReview;
    });
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(gaps.at(-1)).toBeGreaterThan(20 * DAY);
  });

  it('en un repaso, peor valoración significa volver antes; un fallo cuenta y vuelve en minutos', () => {
    const p = play(ref('好'), Rating.Good, Rating.Good, Rating.Good);
    const [again, hard, good, easy] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].map((g) => rate(p, p, g as Grade, p.due));
    expect(again!.due).toBeLessThan(hard!.due);
    expect(hard!.due).toBeLessThan(good!.due);
    expect(good!.due).toBeLessThan(easy!.due);
    expect(again!.lapses).toBe(1);
    expect(again!.due - p.due).toBe(10 * MIN);
  });

  it('un repaso atrasado y acertado gana más intervalo', () => {
    const p = play(ref('好'), Rating.Good, Rating.Good, Rating.Good);
    const onTime = rate(p, p, Rating.Good, p.due);
    const late = rate(p, p, Rating.Good, p.due + 30 * DAY);
    expect(late.stability).toBeGreaterThan(onTime.stability);
  });

  it('describe los intervalos', () => {
    expect([MIN, 10 * MIN, 5 * 60 * MIN, DAY, 3 * DAY, 61 * DAY, 365 * DAY, 800 * DAY].map(intervalLabel)).toEqual([
      '1 min', '10 min', '5 h', '1 día', '3 días', '2 meses', '1 año', '2,2 años',
    ]);
  });
});

describe('cola del día', () => {
  it('respeta el límite de nuevas y estrena una tarjeta por palabra', () => {
    const deck = [ref('一'), ref('一', 'production'), ref('二'), ref('三')];
    const q = buildQueue(deck, new Map(), NOW, 2);
    expect(q.fresh.map((c) => c.simp + c.type)).toEqual(['一recognition', '二recognition']);
    // Al día siguiente toca la otra tarjeta de la misma palabra.
    const done = map(rate(ref('一'), undefined, Rating.Easy, NOW));
    expect(buildQueue(deck, done, NOW + MIN, 9).fresh.map((c) => c.simp)).toEqual(['二', '三']);
    expect(buildQueue(deck, done, NOW + DAY, 9).fresh[0]).toEqual(ref('一', 'production'));
  });

  it('reparte los tipos activados entre las palabras nuevas', () => {
    const types: CardType[] = ['recognition', 'production', 'pinyin', 'listening'];
    const deck = [...'一二三四五六七八'].flatMap((c) => types.map((t) => ref(c, t)));
    expect(buildQueue(deck, new Map(), NOW, 8).fresh.map((c) => c.type)).toEqual([...types, ...types]);
    // Tras estrenar una, el resto no cambia de tipo.
    const one = map(rate(ref('一'), undefined, Rating.Easy, NOW));
    expect(buildQueue(deck, one, NOW + MIN, 3).fresh.map((c) => c.simp + c.type)).toEqual(['二production', '三pinyin', '四listening']);
    // Al activar tipos con palabras ya empezadas, los nuevos van primero.
    const four = map(...[...'一二三四'].map((c) => rate(ref(c), undefined, Rating.Easy, NOW)));
    expect(buildQueue(deck, four, NOW + MIN, 4).fresh.map((c) => c.type)).toEqual(['production', 'pinyin', 'listening', 'production']);
  });

  it('una palabra en dos listas sale una vez', () => {
    expect(queueSize(buildQueue([ref('一'), ref('一')], new Map(), NOW, 9))).toBe(1);
  });

  it('incluye lo que vence hoy a cualquier hora, pero no lo de mañana', () => {
    const p = play(ref('好'), Rating.Easy);
    const at = (due: number) => buildQueue([ref('好')], map({ ...p, due }), NOW, 0).due.length;
    expect(at(NOW + 10 * 60 * MIN)).toBe(1);
    expect(at(NOW + DAY)).toBe(0);
    expect(at(NOW - 9 * DAY)).toBe(1);
  });

  it('orden: aprendizaje vencido, repasos, nuevas y, al final, lo que vuelve en minutos', () => {
    const learning = rate(ref('学'), undefined, Rating.Again, NOW);
    const due = { ...play(ref('好'), Rating.Easy), due: NOW };
    const deck = [ref('学'), ref('好'), ref('新')];
    const q = buildQueue(deck, map(learning, due), NOW, 5);
    expect(nextCard(q, NOW + MIN)?.simp).toBe('学');
    expect(nextCard(q, NOW)?.simp).toBe('好');
    expect(nextCard({ ...q, due: [] }, NOW)?.simp).toBe('新');
    expect(nextCard({ ...q, due: [], fresh: [] }, NOW)?.simp).toBe('学');
    expect(nextCard({ learning: [{ ...learning, due: NOW + 60 * MIN }], due: [], fresh: [] }, NOW)).toBeUndefined();
  });

  it('no repite la palabra recién vista si hay otra', () => {
    const a = { ...play(ref('好'), Rating.Easy), due: NOW };
    const q = { learning: [], due: [a], fresh: [ref('新')] };
    expect(nextCard(q, NOW, '好 x1')?.simp).toBe('新');
    expect(nextCard({ ...q, fresh: [] }, NOW, '好 x1')?.simp).toBe('好');
  });
});

describe('práctica libre', () => {
  const words = Array.from({ length: 50 }, (_, i) => ({ simp: `p${i}`, pinyinNum: 'x1' }));
  const keys = (list: typeof words) => new Set(list.map((w) => `${w.simp} x1`));

  it('la ronda lleva las empezadas y completa con las primeras de la lista', () => {
    const round = practiceRound(words, keys(words.slice(40, 45)), new Set());
    expect(keys(round)).toEqual(keys([...words.slice(40, 45), ...words.slice(0, 15)]));
  });
  it('no repite entre rondas hasta agotar la lista', () => {
    const last = practiceRound(words, new Set(), keys(words.slice(0, 40)));
    expect(keys(last)).toEqual(keys(words.slice(40)));
    expect(practiceRound(words, new Set(), keys(words))).toHaveLength(20);
    expect(practiceRound([], new Set(), new Set())).toEqual([]);
  });
});

describe('días y racha', () => {
  it('el día cambia a las 4:00', () => {
    expect(dayKey(new Date(2026, 11, 15, 3, 59).getTime())).toBe('2026-12-14');
    expect(dayKey(new Date(2026, 11, 15, 4).getTime())).toBe('2026-12-15');
    expect(dayStart(NOW, 1) - dayStart(NOW)).toBe(DAY);
  });

  it('cuenta días seguidos; hoy sin estudiar no la rompe, un hueco sí', () => {
    const log = (...offsets: number[]) =>
      new Map(offsets.map((o): [string, DayLog] => [dayKey(NOW, o), { day: dayKey(NOW, o), reviews: 1, fresh: 0 }]));
    expect(streak(log(0, -1, -2), NOW)).toBe(3);
    expect(streak(log(-1, -2), NOW)).toBe(2);
    expect(streak(log(-2, -3), NOW)).toBe(0);
    expect(streak(log(0, -2), NOW)).toBe(1);
  });
});
