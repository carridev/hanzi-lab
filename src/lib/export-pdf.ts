import { breakdown } from './breakdown';
import { loadChar, loadStrokes } from './chars';
import { FONT_URL } from './data-files';
import { dictionary } from './dictionary.svelte';
import type { WordRef } from './lists';
import { packIndex } from './packs';
import type { SheetChar, SheetOptions, VocabRow } from './pdf';
import { numToMarked } from './pinyin';
import { retry } from './retry';
import { hskLabel } from './types';

const BATCH = 8;
/** Avance de 0 a 1. */
type Progress = (fraction: number) => void;

let font: Promise<Uint8Array> | undefined;
const loadFont = () =>
  (font ??= fetch(FONT_URL)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    })
    .catch((error) => {
      font = undefined; // un fallo de red no se recuerda, para poder reintentar
      throw error;
    }));

/** Los hanzi distintos de las palabras, en orden, con sus lecturas y las palabras de donde salen. */
export function sheetChars(words: WordRef[]): SheetChar[] {
  const chars = new Map<string, SheetChar & { readings: Set<string> }>();
  for (const word of words) {
    for (const { char, pinyinNum, def } of breakdown(word, dictionary.readings)) {
      let entry = chars.get(char);
      if (!entry) chars.set(char, (entry = { char, pinyin: '', meaning: def ?? '', from: [], readings: new Set() }));
      if (pinyinNum) entry.readings.add(numToMarked(pinyinNum.toLowerCase()));
      if (word.simp !== char && entry.from.length < 3 && !entry.from.includes(word.simp)) entry.from.push(word.simp);
    }
  }
  return [...chars.values()].map(({ readings, ...char }) => ({ ...char, pinyin: [...readings].join(' / ') }));
}

export async function exportCalligraphy(title: string, words: WordRef[], options: SheetOptions, onProgress: Progress) {
  const chars = sheetChars(words);
  const [{ calligraphyPdf }, bytes] = await Promise.all([import('./pdf'), retry(loadFont)]);
  // Por paquetes, para no abrir el mismo una y otra vez al trabajar sin conexión.
  const queue = [...chars].sort((a, b) => packIndex(a.char) - packIndex(b.char));
  for (let i = 0; i < queue.length; i += BATCH) {
    await Promise.all(
      queue.slice(i, i + BATCH).map(async (c) => {
        if ((await retry(() => loadChar(c.char))).strokes) c.strokes = (await retry(() => loadStrokes(c.char))).strokes;
      }),
    );
    onProgress(Math.min(1, (i + BATCH) / queue.length) / 2);
  }
  return calligraphyPdf(title, chars, options, bytes, (done) => onProgress(0.5 + done / chars.length / 2));
}

export async function exportVocabulary(title: string, words: WordRef[], spanish: boolean, onProgress: Progress) {
  const rows = words.map(({ simp, pinyinNum }): VocabRow => {
    const word = dictionary.find(simp, pinyinNum);
    return {
      hanzi: simp,
      pinyin: numToMarked(pinyinNum),
      pos: word?.pos?.join(', ') ?? '',
      hsk: word?.hsk ? hskLabel(word.hsk) : '',
      meaning: word?.defs.join('; ') ?? '',
      ...(spanish && word?.defsEs && { spanish: word.defsEs.join('; ') }),
    };
  });
  const [{ vocabularyPdf }, bytes] = await Promise.all([import('./pdf'), retry(loadFont)]);
  return vocabularyPdf(title, rows, bytes, (done) => onProgress(done / rows.length));
}
