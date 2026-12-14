import type { Word } from './types';

export const FAVORITES = 'favoritos';

export type List = { id: string; name: string; createdAt: number };
/**
 * Palabra guardada. Se identifica por forma y lectura, nunca por el id del
 * diccionario, que cambia al regenerar los datos.
 */
export type ListItem = { listId: string; simp: string; pinyinNum: string; addedAt: number };
export type WordRef = Pick<ListItem, 'simp' | 'pinyinNum'>;
export type UserData = { lists: List[]; items: ListItem[] };

export const wordKey = (w: WordRef) => `${w.simp} ${w.pinyinNum}`;
export const itemKey = (i: ListItem) => `${i.listId}|${wordKey(i)}`;

export type SortBy = 'date' | 'hsk' | 'pinyin';
/** Elemento con su palabra; `word` falta si el diccionario actual ya no la tiene. */
export type Entry = { item: ListItem; word?: Word };

// Las letras deciden antes que el tono: mā, má, mǎi.
const byPinyin = (a: Entry, b: Entry) => {
  const plain = (e: Entry) => e.item.pinyinNum.toLowerCase().replace(/[0-9 ]/g, '');
  const [x, y] = [plain(a), plain(b)];
  return x < y ? -1 : x > y ? 1 : a.item.pinyinNum < b.item.pinyinNum ? -1 : a.item.pinyinNum > b.item.pinyinNum ? 1 : 0;
};
const COMPARE: Record<SortBy, (a: Entry, b: Entry) => number> = {
  date: (a, b) => b.item.addedAt - a.item.addedAt,
  pinyin: byPinyin,
  hsk: (a, b) => (a.word?.hsk ?? 99) - (b.word?.hsk ?? 99) || (a.word?.id ?? Infinity) - (b.word?.id ?? Infinity) || 0,
};
export const sortEntries = (entries: Entry[], by: SortBy) => [...entries].sort(COMPARE[by]);

// ---------------------------------------------------------------- CSV (Anki)

const cell = (text: string) => (/[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** CSV con las cabeceras que Anki entiende (# separador y columnas). */
export function toCsv(entries: Entry[], pinyin: (num: string) => string): string {
  const rows = entries.map(({ item, word }) => [
    item.simp,
    pinyin(item.pinyinNum),
    word?.defs.join('; ') ?? '',
    word?.defsEs?.join('; ') ?? '',
    word?.hsk ? (word.hsk >= 7 ? '7-9' : String(word.hsk)) : '',
    word?.pos?.join(', ') ?? '',
    word?.trad ?? '',
  ]);
  return [
    '#separator:Comma',
    '#html:false',
    '#columns:Hanzi,Pinyin,Inglés,Español,HSK,Categoría,Tradicional',
    ...rows.map((row) => row.map(cell).join(',')),
    '',
  ].join('\n');
}

// --------------------------------------------------------- Copia de seguridad

const BACKUP_VERSION = 1;

export const toBackup = (data: UserData, now: Date) =>
  JSON.stringify(
    { app: 'hanzi-lab', version: BACKUP_VERSION, exportedAt: now.toISOString(), lists: data.lists, items: data.items },
    null,
    1,
  );

export class BackupError extends Error {}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Lee y valida una copia. Lanza BackupError con un mensaje para el usuario. */
export function parseBackup(text: string): UserData {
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
  const lists = raw.lists.map((l: unknown) => {
    if (!isRecord(l) || !isText(l.id) || !isText(l.name) || !isTime(l.createdAt)) throw new BackupError('La copia está dañada.');
    return { id: l.id, name: l.name, createdAt: l.createdAt };
  });
  const ids = new Set(lists.map((l) => l.id));
  const items = raw.items.map((i: unknown) => {
    if (!isRecord(i) || !isText(i.listId) || !isText(i.simp) || !isText(i.pinyinNum) || !isTime(i.addedAt) || !ids.has(i.listId)) {
      throw new BackupError('La copia está dañada.');
    }
    return { listId: i.listId, simp: i.simp, pinyinNum: i.pinyinNum, addedAt: i.addedAt };
  });
  return { lists, items };
}

/** Lo que hay que añadir para incorporar una copia sin borrar ni cambiar nada de lo actual. */
export function additions(current: UserData, backup: UserData): UserData {
  const lists = new Set(current.lists.map((l) => l.id));
  const items = new Set(current.items.map(itemKey));
  return {
    lists: backup.lists.filter((l) => !lists.has(l.id) && lists.add(l.id)),
    items: backup.items.filter((i) => !items.has(itemKey(i)) && items.add(itemKey(i))),
  };
}
