import type { Char } from './types';

const LAYOUTS: Record<string, string> = {
  '⿰': 'de izquierda a derecha',
  '⿱': 'de arriba abajo',
  '⿲': 'tres partes en horizontal',
  '⿳': 'tres partes en vertical',
  '⿴': 'una parte rodea a la otra',
  '⿵': 'una parte rodea a la otra por arriba',
  '⿶': 'una parte rodea a la otra por abajo',
  '⿷': 'una parte rodea a la otra por la izquierda',
  '⿸': 'una parte rodea a la otra desde arriba a la izquierda',
  '⿹': 'una parte rodea a la otra desde arriba a la derecha',
  '⿺': 'una parte rodea a la otra desde abajo a la izquierda',
  '⿻': 'partes superpuestas',
};

/** "⿰女子" → "de izquierda a derecha". */
export const layoutOf = (decomposition: string | null) =>
  decomposition ? LAYOUTS[[...decomposition][0]!] : undefined;

const TYPES: Record<string, string> = {
  ideographic: 'Ideográfico',
  pictographic: 'Pictográfico',
  pictophonetic: 'Semántico y fonético',
};

export type Origin = { type: string; semantic?: string; phonetic?: string; hint?: string };

/** Etimología lista para mostrar. La pista está en inglés en la fuente. */
export function originOf(char: Char): Origin | undefined {
  const e = char.etymology;
  if (!e) return undefined;
  const origin: Origin = { type: TYPES[e.type] ?? e.type };
  if (e.semantic) origin.semantic = e.semantic;
  if (e.phonetic) origin.phonetic = e.phonetic;
  if (e.hint) origin.hint = e.hint;
  return origin;
}
