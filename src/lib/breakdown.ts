import { isHanzi } from './practice';
import type { Word } from './types';

export type CharInWord = { char: string; pinyinNum?: string; def?: string };

/** Cada hanzi distinto de una palabra, con la lectura que tiene en ella y su significado suelto. */
export function breakdown(word: Pick<Word, 'simp' | 'pinyinNum'>, readings: (char: string) => Word[]): CharInWord[] {
  const chars = [...word.simp];
  const syllables = word.pinyinNum.split(' ');
  const aligned = syllables.length === chars.length;
  // Un carácter repetido sale una vez, con su primera lectura: 妹妹 mèi mei → mèi.
  return chars
    .map((char, i) => ({ char, syllable: aligned ? syllables[i]! : '' }))
    .filter(({ char }, i) => isHanzi(char) && chars.indexOf(char) === i)
    .map(({ char, syllable }) => {
      const own = readings(char);
      const lower = syllable.toLowerCase();
      const entry =
        own.find((r) => r.pinyinNum.toLowerCase() === lower) ??
        // El tono puede ser neutro dentro de la palabra: 朋友 peng2 you5 / 友 you3.
        own.find((r) => r.pinyinNum.toLowerCase().slice(0, -1) === lower.slice(0, -1)) ??
        own[0];
      const pinyinNum = syllable === 'r5' ? 'er2' : syllable || entry?.pinyinNum;
      return { char, ...(pinyinNum && { pinyinNum }), ...(entry && { def: entry.defs[0]! }) };
    });
}
