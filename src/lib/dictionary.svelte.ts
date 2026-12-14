import { WORDS_URL } from './data-files';
import type { ListItem } from './lists';
import { buildPresets } from './presets';
import { wordHref } from './route';
import { SearchIndex } from './search';
import type { Word, WordRow } from './types';
import { decodeWord } from './words';

type Loaded = { rows: WordRow[]; index: SearchIndex; bySimp: Map<string, number[]>; presets: Map<string, ListItem[]> };

const state = $state<{ status: 'loading' | 'ready' | 'error' }>({ status: 'loading' });
let data: Loaded | null = null; // fuera de $state: son 123.000 filas inmutables

async function loadWords() {
  state.status = 'loading';
  try {
    const res = await fetch(WORDS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as WordRow[];
    const bySimp = new Map<string, number[]>();
    rows.forEach(([simp], id) => {
      const ids = bySimp.get(simp);
      if (ids) ids.push(id);
      else bySimp.set(simp, [id]);
    });
    data = { rows, index: new SearchIndex(rows), bySimp, presets: buildPresets(rows) };
    state.status = 'ready';
  } catch (error) {
    console.error('No se pudo cargar el diccionario', error);
    state.status = 'error';
  }
}
void loadWords();

export const dictionary = {
  get status() {
    return state.status;
  },
  retry: loadWords,
  search: (query: string): number[] => (state.status === 'ready' ? data!.index.search(query) : []),
  word: (id: number): Word => decodeWord(id, data!.rows[id]!),
  /** Todas las lecturas de una forma, la más útil primero. */
  readings: (simp: string): Word[] =>
    state.status === 'ready' ? (data!.bySimp.get(simp) ?? []).map((id) => decodeWord(id, data!.rows[id]!)) : [],
  /** Una lectura concreta, como se guarda en las listas. */
  find: (simp: string, pinyinNum: string): Word | undefined => {
    if (state.status !== 'ready') return undefined;
    const id = data!.bySimp.get(simp)?.find((i) => data!.rows[i]![2] === pinyinNum);
    return id === undefined ? undefined : decodeWord(id, data!.rows[id]!);
  },
  /** Enlace a la ficha; incluye la lectura si la forma tiene varias. */
  href: (word: Word): string =>
    (data?.bySimp.get(word.simp)?.length ?? 0) > 1 ? wordHref(word.simp, word.pinyinNum) : wordHref(word.simp),
  /** Listas predefinidas del HSK (ver presets.ts). */
  get presets(): ReadonlyMap<string, ListItem[]> {
    return state.status === 'ready' ? data!.presets : new Map();
  },
  has: (simp: string): boolean => state.status === 'ready' && data!.bySimp.has(simp),
};
