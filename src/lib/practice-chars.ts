import type { CharacterJson } from 'hanzi-writer';
import { loadChar, loadStrokes } from './chars';
import { hanziOf } from './practice';

export type PracticeChar = { char: string; data: CharacterJson };

/** Los caracteres de una palabra que tienen trazos, ya cargados. */
export async function loadPracticeChars(simp: string): Promise<PracticeChar[]> {
  const chars = await Promise.all(
    hanziOf(simp).map(async (char) => ((await loadChar(char)).strokes ? { char, data: await loadStrokes(char) } : null)),
  );
  return chars.filter((c) => c !== null);
}
