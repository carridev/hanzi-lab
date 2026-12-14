import type { ListItem } from './lists';
import { hskLabel, type WordRow } from './types';

/**
 * Listas predefinidas del HSK: "hsk:1" (todo el nivel) o "hsk:1:verbo". Se calculan
 * con el diccionario, así que no ocupan espacio y se actualizan con él. Al añadirlas
 * a las del usuario solo se guarda su id.
 */
export const HSK_LEVELS = [1, 2, 3, 4, 5, 6, 7] as const; // 7 = 7–9

const PLURALS: Record<string, string> = {
  verbo: 'Verbos',
  sustantivo: 'Sustantivos',
  adjetivo: 'Adjetivos',
  adverbio: 'Adverbios',
  pronombre: 'Pronombres',
  clasificador: 'Clasificadores',
  numeral: 'Numerales',
  'numeral-clasificador': 'Numerales con clasificador',
  preposición: 'Preposiciones',
  conjunción: 'Conjunciones',
  partícula: 'Partículas',
  prefijo: 'Prefijos',
  sufijo: 'Sufijos',
  interjección: 'Interjecciones',
  onomatopeya: 'Onomatopeyas',
};
export const posPlural = (pos: string) => PLURALS[pos] ?? pos;

export type Preset = { level: number; pos?: string };
export const presetId = (level: number, pos?: string) => `hsk:${level}${pos ? `:${pos}` : ''}`;

export function parsePreset(id: string): Preset | undefined {
  const [, level, pos] = /^hsk:([1-7])(?::(.+))?$/.exec(id) ?? [];
  if (!level || (pos && !(pos in PLURALS))) return undefined;
  return { level: Number(level), ...(pos && { pos }) };
}
export const presetName = ({ level, pos }: Preset) => `HSK ${hskLabel(level)}${pos ? `: ${posPlural(pos).toLowerCase()}` : ''}`;

/** Las palabras de cada lista predefinida, de más a menos frecuentes (el orden del diccionario). */
export function buildPresets(rows: WordRow[]): Map<string, ListItem[]> {
  const presets = new Map<string, ListItem[]>();
  for (const [simp, , pinyinNum, , hsk, , pos] of rows) {
    if (!hsk) continue;
    for (const listId of [presetId(hsk), ...(pos || []).map((p) => presetId(hsk, p))]) {
      let items = presets.get(listId);
      if (!items) presets.set(listId, (items = []));
      // Fecha decreciente: "últimas primero" equivale a "más frecuentes primero".
      items.push({ listId, simp, pinyinNum, addedAt: -items.length });
    }
  }
  return presets;
}

/** Categorías de un nivel con su número de palabras, de más a menos. */
export const categoriesOf = (presets: ReadonlyMap<string, ListItem[]>, level: number) =>
  Object.keys(PLURALS)
    .map((pos) => ({ pos, id: presetId(level, pos), count: presets.get(presetId(level, pos))?.length ?? 0 }))
    .filter((c) => c.count)
    .sort((a, b) => b.count - a.count);
