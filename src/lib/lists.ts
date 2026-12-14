import type { CardType } from './srs';
import type { Word } from './types';

export const FAVORITES = 'favoritos';

export type List = {
  id: string;
  name: string;
  createdAt: number;
  /** Tipos de flashcard que se estudian; si falta, los de por defecto. Vacío: la lista no se estudia. */
  cards?: CardType[];
};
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
