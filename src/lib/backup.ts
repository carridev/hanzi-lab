import { itemKey, type UserData } from './lists';
import { CARD_TYPES, cardKey, type CardType, type ProgressData } from './srs';

/** 1: listas. 2: además, el progreso de las flashcards. */
const BACKUP_VERSION = 2;

export type Backup = UserData & ProgressData;

export const toBackup = ({ lists, items, cards, days }: Backup, now: Date) =>
  JSON.stringify({ app: 'hanzi-lab', version: BACKUP_VERSION, exportedAt: now.toISOString(), lists, items, cards, days }, null, 1);

export class BackupError extends Error {}

type Fields = Record<string, unknown>;
const isRecord = (v: unknown): v is Fields => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isCardType = (v: unknown): v is CardType => (CARD_TYPES as readonly unknown[]).includes(v);

function check(ok: boolean): asserts ok {
  if (!ok) throw new BackupError('La copia está dañada.');
}
function records(value: unknown): Fields[] {
  check(Array.isArray(value) && value.every(isRecord));
  return value as Fields[];
}
const CARD_NUMBERS = [
  'due', 'stability', 'difficulty', 'scheduledDays', 'learningSteps', 'reps', 'lapses', 'state', 'lastReview',
] as const;

/** Lee y valida una copia. Lanza BackupError con un mensaje para el usuario. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('El fichero no es una copia de Hanzi Lab.');
  }
  if (!isRecord(raw) || raw.app !== 'hanzi-lab' || !Array.isArray(raw.lists) || !Array.isArray(raw.items)) {
    throw new BackupError('El fichero no es una copia de Hanzi Lab.');
  }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) {
    throw new BackupError('La copia es de una versión más nueva de Hanzi Lab. Actualiza la app y vuelve a intentarlo.');
  }
  const lists = records(raw.lists).map(({ id, name, createdAt, cards }) => {
    check(isText(id) && isText(name) && isNumber(createdAt));
    if (cards === undefined) return { id, name, createdAt };
    check(Array.isArray(cards) && cards.every(isCardType));
    return { id, name, createdAt, cards: cards as CardType[] };
  });
  const ids = new Set(lists.map((l) => l.id));
  const items = records(raw.items).map(({ listId, simp, pinyinNum, addedAt }) => {
    check(isText(listId) && ids.has(listId) && isText(simp) && isText(pinyinNum) && isNumber(addedAt));
    return { listId, simp, pinyinNum, addedAt };
  });
  const cards = records(raw.cards ?? []).map(({ simp, pinyinNum, type, ...rest }) => {
    check(isText(simp) && isText(pinyinNum) && isCardType(type) && CARD_NUMBERS.every((f) => isNumber(rest[f])));
    const numbers = Object.fromEntries(CARD_NUMBERS.map((f) => [f, rest[f]])) as Record<(typeof CARD_NUMBERS)[number], number>;
    check([1, 2, 3].includes(numbers.state));
    return { simp, pinyinNum, type, ...numbers };
  });
  const days = records(raw.days ?? []).map(({ day, reviews, fresh }) => {
    check(typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && isNumber(reviews) && isNumber(fresh));
    return { day, reviews, fresh };
  });
  return { lists, items, cards, days };
}

/**
 * Lo que hay que guardar para incorporar una copia. Las listas y palabras solo se
 * añaden; de cada tarjeta se conserva el progreso más reciente.
 */
export function additions(current: Backup, backup: Backup): Backup {
  const lists = new Set(current.lists.map((l) => l.id));
  const items = new Set(current.items.map(itemKey));
  const reviewed = new Map(current.cards.map((c) => [cardKey(c), c.lastReview]));
  const days = new Map(current.days.map((d) => [d.day, d]));
  return {
    lists: backup.lists.filter((l) => !lists.has(l.id) && lists.add(l.id)),
    items: backup.items.filter((i) => !items.has(itemKey(i)) && items.add(itemKey(i))),
    cards: backup.cards.filter((c) => c.lastReview > (reviewed.get(cardKey(c)) ?? -Infinity)),
    days: backup.days.flatMap((d) => {
      const own = days.get(d.day) ?? { reviews: 0, fresh: 0 };
      if (d.reviews <= own.reviews && d.fresh <= own.fresh) return [];
      return [{ day: d.day, reviews: Math.max(d.reviews, own.reviews), fresh: Math.max(d.fresh, own.fresh) }];
    }),
  };
}
