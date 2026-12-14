import { numToMarked, toPlain } from './pinyin';
import type { Word, WordRow } from './types';

/** Convierte una fila compacta de words.json en un objeto Word. */
export function decodeWord(id: number, row: WordRow): Word {
  const [simp, trad, pinyinNum, defs, hsk, freq, pos, defsEs, classifiers] = row;
  const word: Word = {
    id,
    simp,
    pinyin: numToMarked(pinyinNum),
    pinyinNum,
    pinyinPlain: toPlain(pinyinNum),
    defs,
  };
  if (trad) word.trad = trad;
  if (defsEs) word.defsEs = defsEs;
  if (classifiers) word.classifiers = classifiers;
  if (pos) word.pos = pos;
  if (hsk) word.hsk = hsk;
  if (freq) word.freq = freq;
  return word;
}
