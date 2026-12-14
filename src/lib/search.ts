import { COMBINING_TONE, DIAERESIS, toSyllables } from './pinyin';
import type { WordRow } from './types';

/*
 * Las filas llegan ordenadas por HSK > frecuencia > longitud, así que basta con
 * recorrerlas una vez y repartir los ids en cubos según la calidad de la
 * coincidencia: cada cubo queda ya en el orden correcto, sin ordenar nada.
 */

const HANZI = /[\u2e80-\u2fdf\u3005\u3007\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud888][\udc00-\udfff]/;

type Entry = {
  simp: string;
  trad: string;
  hsk: number;
  plain: string;
  /**
   * Un carácter por letra de `plain`: el tono de su sílaba, como dígito si la
   * letra inicia la sílaba y como a–e si la continúa. "nihao" → "3c3cc".
   */
  tones: string;
  defs: string;
};

export type PinyinQuery = {
  plain: string;
  tones: { at: number; tone: number }[];
  /** Posiciones donde debe empezar una sílaba (o acabar la palabra). */
  bounds: number[];
};

/** Interpreta la consulta como pinyin en cualquiera de sus grafías; null si no puede serlo. */
export function parsePinyin(query: string): PinyinQuery | null {
  let plain = '';
  const tones: PinyinQuery['tones'] = [];
  const bounds: number[] = [];
  for (const ch of query.trim().toLowerCase().normalize('NFD')) {
    if (ch >= 'a' && ch <= 'z') plain += ch;
    else if (!plain) return null;
    else if (ch === DIAERESIS || ch === ':') {
      if (!plain.endsWith('u')) return null;
      plain = plain.slice(0, -1) + 'v';
    } else if (COMBINING_TONE[ch]) tones.push({ at: plain.length - 1, tone: COMBINING_TONE[ch]! });
    else if (ch >= '0' && ch <= '5') {
      tones.push({ at: plain.length - 1, tone: Number(ch) || 5 });
      bounds.push(plain.length);
    } else if (/[\s'’·-]/.test(ch)) bounds.push(plain.length);
    else return null;
  }
  return plain ? { plain, tones, bounds } : null;
}

const isStart = (tones: string, i: number) => i >= tones.length || tones.charCodeAt(i) < 58;
const toneAt = (tones: string, i: number) => {
  const c = tones.charCodeAt(i);
  return c < 58 ? c - 48 : c - 96;
};

function matchesTones(entry: Entry, q: PinyinQuery): boolean {
  for (const at of q.bounds) if (!isStart(entry.tones, at)) return false;
  for (const { at, tone } of q.tones) {
    if (toneAt(entry.tones, at) === tone) continue;
    // Erización: en "dianr3" el tono pertenece a la sílaba anterior a la r.
    const isErhua =
      at > 0 && entry.plain[at] === 'r' && isStart(entry.tones, at) && isStart(entry.tones, at + 1);
    if (!isErhua || toneAt(entry.tones, at - 1) !== tone) return false;
  }
  return true;
}

const enum Tier {
  Exact,
  /** Sílabas completas (pinyin) o palabra completa (inglés). */
  Whole,
  /** Sílaba o palabra a medio escribir. */
  Partial,
  None,
}

function pinyinTier(entry: Entry, q: PinyinQuery): Tier {
  if (!entry.plain.startsWith(q.plain) || !matchesTones(entry, q)) return Tier.None;
  if (entry.plain.length === q.plain.length) {
    // Un carácter suelto fuera del HSK no cuenta como exacto: "zhong" tiene decenas
    // de rarezas (蚛, 伀…) que taparían 中国 y las demás palabras HSK.
    return entry.hsk || entry.simp.length > 1 ? Tier.Exact : Tier.Whole;
  }
  return isStart(entry.tones, q.plain.length) ? Tier.Whole : Tier.Partial;
}

const isLetter = (code: number) => code >= 97 && code <= 122;

/** Busca `term` al inicio de una palabra de `text`. */
function wordTier(text: string, term: string): Tier {
  let best = Tier.None;
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
    if (i > 0 && isLetter(text.charCodeAt(i - 1))) continue;
    if (!isLetter(text.charCodeAt(i + term.length))) return Tier.Whole;
    best = Tier.Partial;
  }
  return best;
}

const bareGloss = (s: string) =>
  s
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/^(to be|to|an?|the) /, '')
    .trim();

function englishTier(entry: Entry, term: string, bare: string, tokens: string[]): Tier {
  const tier = wordTier(entry.defs, term);
  if (tier === Tier.Whole) {
    return entry.defs.split(/[\n;,]/).some((g) => bareGloss(g) === bare) ? Tier.Exact : Tier.Whole;
  }
  if (tier === Tier.None && tokens.length > 1) {
    return tokens.every((t) => wordTier(entry.defs, t) === Tier.Whole) ? Tier.Partial : Tier.None;
  }
  return tier;
}

export class SearchIndex {
  private entries: Entry[];

  constructor(rows: WordRow[]) {
    this.entries = rows.map(([simp, trad, pinyinNum, defs, hsk]) => {
      let plain = '';
      let tones = '';
      for (const s of toSyllables(pinyinNum)) {
        plain += s.letters;
        tones += s.tone + String.fromCharCode(96 + s.tone).repeat(s.letters.length - 1);
      }
      return { simp, trad: trad || '', hsk, plain, tones, defs: defs.join('\n').toLowerCase() };
    });
  }

  /** Devuelve los ids de todas las palabras que coinciden, de mejor a peor. */
  search(query: string): number[] {
    const q = query.trim();
    if (!q) return [];
    return HANZI.test(q) || !/\p{L}/u.test(q) ? this.searchHanzi(q) : this.searchLatin(q);
  }

  /**
   * Exactas primero; después por nivel HSK y, dentro de cada nivel, antes las
   * que empiezan por la consulta que las que solo la contienen.
   */
  private searchHanzi(raw: string): number[] {
    const q = raw.replace(/\s+/g, '');
    const exact: number[] = [];
    const byLevel: { prefix: number[]; inner: number[] }[] = [];
    this.entries.forEach((e, id) => {
      const inSimp = e.simp.indexOf(q);
      const inTrad = e.trad ? e.trad.indexOf(q) : -1;
      if (inSimp < 0 && inTrad < 0) return;
      if (e.simp === q || (inTrad >= 0 && e.trad.split('/').includes(q))) exact.push(id);
      else {
        const level = (byLevel[e.hsk || 10] ??= { prefix: [], inner: [] });
        (inSimp === 0 || inTrad === 0 ? level.prefix : level.inner).push(id);
      }
    });
    return exact.concat(...byLevel.filter(Boolean).flatMap((l) => [l.prefix, l.inner]));
  }

  /** Pinyin e inglés a la vez: "women" es 我们 y también 女人. Gana la mejor coincidencia. */
  private searchLatin(raw: string): number[] {
    const pinyin = parsePinyin(raw);
    const term = raw.toLowerCase().replace(/\s+/g, ' ');
    const useEnglish = term.length > 1 && /^[a-z][a-z0-9 '.-]*$/.test(term) && !/[a-z][0-5]/.test(term);
    const bare = bareGloss(term);
    const tokens = term.split(' ');
    const tiers: number[][] = [[], [], []];
    this.entries.forEach((e, id) => {
      let tier = pinyin ? pinyinTier(e, pinyin) : Tier.None;
      if (useEnglish && tier !== Tier.Exact) tier = Math.min(tier, englishTier(e, term, bare, tokens));
      if (tier !== Tier.None) tiers[tier]!.push(id);
    });
    return tiers.flat();
  }
}
