import type { Word } from './types';

const MAX_DEFS = 4;

/** Significados para preguntar por el hanzi, sin que aparezca la propia palabra. */
export function frontDefs(defs: string[], word: Pick<Word, 'simp' | 'trad'>): string[] {
  const forms = [word.simp, ...(word.trad?.split('/') ?? [])];
  const clean = defs.filter((d) => !forms.some((f) => d.includes(f)));
  const shown = clean.length ? clean : defs.map((d) => forms.reduce((text, f) => text.replaceAll(f, '～'), d));
  return shown.slice(0, MAX_DEFS);
}
