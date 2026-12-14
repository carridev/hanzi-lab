/** Utilidades de pinyin: numérico ↔ diacríticos y descomposición en sílabas. */

const MARKED: Record<string, string> = {
  a: 'āáǎà',
  e: 'ēéěè',
  i: 'īíǐì',
  o: 'ōóǒò',
  u: 'ūúǔù',
  ü: 'ǖǘǚǜ',
};

/** Signos diacríticos combinantes (NFD) → tono. El breve se acepta como caron. */
export const COMBINING_TONE: Record<string, number> = {
  '\u0304': 1,
  '\u0301': 2,
  '\u030c': 3,
  '\u0306': 3,
  '\u0300': 4,
};
export const DIAERESIS = '\u0308';

/** Unifica las grafías de la ü: "lu:4", "lv4" → "lü4". */
const unifyU = (s: string) => s.replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');

/** "ni3" → "nǐ". El tono neutro (5 o 0) no lleva marca. Lo que no es una sílaba queda igual. */
export function syllableToMarked(input: string): string {
  const m = /^([a-zü:]+)([0-5])$/i.exec(input);
  if (!m) return input;
  const letters = unifyU(m[1]!);
  const tone = Number(m[2]);
  if (tone === 0 || tone === 5) return letters;

  // Regla: a/e siempre; "ou" en la o; si no, la última vocal.
  const lower = letters.toLowerCase();
  let pos = lower.search(/[ae]/);
  if (pos < 0) pos = lower.indexOf('ou');
  if (pos < 0) pos = Math.max(...[...'iouü'].map((v) => lower.lastIndexOf(v)));
  if (pos < 0) {
    // Sílabas sin vocal (m2, ng4): signo combinante tras la primera letra.
    const mark = Object.keys(COMBINING_TONE).find((k) => COMBINING_TONE[k] === tone)!;
    return (letters[0] + mark + letters.slice(1)).normalize('NFC');
  }
  const marked = MARKED[lower[pos]!]![tone - 1]!;
  const isUpper = letters[pos] !== lower[pos];
  return letters.slice(0, pos) + (isUpper ? marked.toUpperCase() : marked) + letters.slice(pos + 1);
}

/** "ni3 hao3" → "nǐ hǎo". La erización se une a la sílaba previa: "dian3 r5" → "diǎnr". */
export const numToMarked = (pinyinNum: string) =>
  pinyinNum
    .split(' ')
    .map(syllableToMarked)
    .join(' ')
    .replace(/ r(?= |$)/g, 'r');

/** "nǐ hǎo" → "ni3 hao3". Las sílabas deben venir separadas; sin marca = neutro (5). */
export const markedToNum = (pinyin: string) =>
  pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((syllable) => {
      let tone = 5;
      let out = '';
      for (const ch of syllable.normalize('NFD')) {
        if (COMBINING_TONE[ch]) tone = COMBINING_TONE[ch]!;
        else out += ch;
      }
      return out.normalize('NFC') + tone;
    })
    .join(' ');

export type Syllable = { letters: string; tone: number };

/** "nü3 er2" → [{letters:"nv",tone:3},{letters:"er",tone:2}]. Ignora la puntuación. */
export function toSyllables(pinyinNum: string): Syllable[] {
  const out: Syllable[] = [];
  for (const token of pinyinNum.toLowerCase().split(' ')) {
    const m = /^([a-zü:]+)([0-5])$/.exec(token);
    if (m) out.push({ letters: m[1]!.replace(/u:|ü/g, 'v'), tone: Number(m[2]) || 5 });
    else {
      const letters = token.replace(/[^a-z0-9]/g, '');
      if (letters) out.push({ letters, tone: 5 });
    }
  }
  return out;
}

/** "ni3 hao3" → "nihao"; "nü3" → "nv". */
export const toPlain = (pinyinNum: string) =>
  toSyllables(pinyinNum)
    .map((s) => s.letters)
    .join('');

export type ToneColors = [t1: string, t2: string, t3: string, t4: string, neutral: string];
export const DEFAULT_TONE_COLORS: ToneColors = ['#d93025', '#188038', '#1a73e8', '#8e24aa', '#757575'];

/** Sílabas listas para pintar con su color de tono. La r de la erización va con su sílaba. */
export function toneParts(pinyinNum: string): { text: string; tone: number }[] {
  const parts: { text: string; tone: number }[] = [];
  for (const token of pinyinNum.split(' ')) {
    const prev = parts.at(-1);
    if (token === 'r5' && prev) prev.text += 'r';
    else parts.push({ text: syllableToMarked(token), tone: Number(/^\D+([1-5])$/.exec(token)?.[1] ?? 5) });
  }
  return parts;
}
