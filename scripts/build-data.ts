/**
 * Descarga las fuentes abiertas, las cruza y genera public/data/.
 *   npm run data            usa las fuentes ya descargadas en data/raw/
 *   npm run data:refresh    las vuelve a descargar
 *
 * El diccionario y las fichas llevan la versión en el nombre porque las fichas
 * citan palabras por su posición: así una app ya cargada (o en caché) nunca
 * combina datos de dos versiones distintas.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { numToMarked } from '../src/lib/pinyin';
import { charFile, type Char, type WordRow } from '../src/lib/types';
import { fetchSources } from './sources';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}/public/data`;
const MAX_NON_HSK_WORDS = 50;

const isHanzi = (c: string) => /\p{Script=Han}/u.test(c);
const groupBy = <T>(items: Iterable<T>, key: (item: T) => string) => {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
};
const addUnique = <T>(list: T[], items: Iterable<T>) => {
  for (const item of items) if (!list.includes(item)) list.push(item);
};

type Draft = {
  simp: string;
  trad: string[];
  pinyinNum: string;
  defs: string[];
  /** Definiciones según la forma tradicional: 药 reúne 藥 (medicina) y 葯 (hoja de lirio). */
  defsByTrad: Map<string, string[]>;
  classifiers: string[];
  hsk: number;
  freq: number;
  pos: string[];
  defsEs: string[];
};

// ---------------------------------------------------------------- CC-CEDICT

// "女孩|女孩", "B型超聲|B型超声", "∼的大門|∼的大门"
const PAIR = /[^\s|()[\],;"/]*\p{Script=Han}[^\s|()[\],;"/]*\|([^\s|()[\],;"/]+)/gu;
// "[ge4]", "[zhi1dao5]", "[lu:3 you2]"
const PINYIN_REF = /\s*\[((?:[a-z]+(?:\s?:\s?)?[a-z]*[1-5]?[\s,·-]*)+)\]/gi;
const CLASSIFIERS = /\s*\(?CL:((?:[^\s,;()[\]]+(?:\[[^\]]*\])?,?)+)\)?/g;

/** Quita las formas tradicionales y pasa el pinyin a diacríticos dentro de una definición. */
const cleanDef = (def: string) =>
  def
    .replace(PAIR, '$1')
    .replace(PINYIN_REF, (original, p: string) => {
      if (!/[1-5]/.test(p)) return original;
      const spaced = p.replace(/\s*:\s*/g, ':').replace(/([1-5])(?=[a-z])/gi, '$1 ');
      return ` (${numToMarked(spaced)})`;
    })
    .trim();

function parseCedict(text: string): Draft[] {
  const merged = new Map<string, Draft>();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const m = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/$/.exec(line);
    if (!m) throw new Error(`Línea de CC-CEDICT con formato inesperado: ${line}`);
    const [, trad, simp, rawPinyin, rawDefs] = m as unknown as [string, string, string, string, string];
    const pinyinNum = rawPinyin.replace(/u:/g, 'ü').replace(/U:/g, 'Ü');

    const classifiers: string[] = [];
    const defs = rawDefs
      .split('/')
      .map((def) =>
        cleanDef(
          def.replace(CLASSIFIERS, (_, list: string) => {
            addUnique(classifiers, list.split(',').filter(Boolean).map((c) => c.replace(/\[.*/, '').split('|').pop()!));
            return '';
          }),
        ),
      )
      .filter(Boolean);

    // Misma forma y misma lectura = una sola entrada, aunque el tradicional o
    // la mayúscula (apellidos, topónimos) difieran.
    const key = `${simp} ${pinyinNum.toLowerCase()}`;
    const isProper = pinyinNum !== pinyinNum.toLowerCase();
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, {
        simp, trad: [trad], pinyinNum, defs, defsByTrad: new Map([[trad, defs]]), classifiers, hsk: 0, freq: 0, pos: [], defsEs: [],
      });
      continue;
    }
    const prevProper = prev.pinyinNum !== prev.pinyinNum.toLowerCase();
    const sameTrad = prev.defsByTrad.get(trad) ?? [];
    // Los nombres propios van detrás: 中 es "middle" antes que "China".
    prev.defsByTrad.set(trad, prevProper && !isProper ? [...defs, ...sameTrad] : [...sameTrad, ...defs]);
    if (prevProper && !isProper) {
      prev.pinyinNum = pinyinNum;
      prev.defs = [...new Set([...defs, ...prev.defs])];
      prev.trad = [...new Set([trad, ...prev.trad])];
    } else {
      addUnique(prev.defs, defs);
      addUnique(prev.trad, [trad]);
    }
    addUnique(prev.classifiers, classifiers);
  }
  return [...merged.values()];
}

// ---------------------------------------------------------------------- HSK

type HskWord = {
  hanzi: string;
  traditional: string;
  pinyin: string;
  pinyin_numbered: string;
  level: number | '7-9';
  pos: string | null;
  en: string | null;
};
type HskChar = { char: string; char_level: string };

const POS_ES: Record<string, string> = {
  动: 'verbo', 名: 'sustantivo', 形: 'adjetivo', 副: 'adverbio', 量: 'clasificador',
  连: 'conjunción', 代: 'pronombre', 介: 'preposición', 数: 'numeral', 助: 'partícula',
  叹: 'interjección', 前缀: 'prefijo', 后缀: 'sufijo', 拟声: 'onomatopeya',
  数量: 'numeral-clasificador',
};
const translatePos = (pos: string | null) =>
  (pos ?? '')
    .replace(/[（）\s]/g, '')
    .split('、')
    .filter(Boolean)
    .map((p) => POS_ES[p] ?? fail(`Categoría gramatical desconocida: ${p}`));

function fail(message: string): never {
  throw new Error(message);
}

/** Forma comparable de un pinyin con diacríticos: "Xī'ān" → "xīān". */
const signature = (pinyin: string) => pinyin.normalize('NFC').toLowerCase().replace(/[\s'’∥·-]/g, '');
const withoutTones = (pinyin: string) =>
  signature(pinyin).normalize('NFD').replace(/[\u0300\u0301\u0304\u0306\u030c]/g, '').normalize('NFC');

/**
 * Elige la lectura de CC-CEDICT que corresponde a un pinyin oficial. Si los
 * tonos no coinciden (sandhi de 一/不, tono neutro) compara sin tonos, y si solo
 * hay una lectura la da por buena.
 */
function pickReading(candidates: Draft[], pinyin: string) {
  const readings = pinyin.split(/[/,，]/).map((p) => p.trim());
  const has = (norm: (p: string) => string) => {
    const wanted = new Set(readings.map(norm));
    return candidates.filter((c) => wanted.has(norm(numToMarked(c.pinyinNum))));
  };
  const same = has(signature);
  if (same.length) return { words: same, how: 'tonos' as const };
  const plain = has(withoutTones);
  if (plain.length) return { words: plain.slice(0, 1), how: 'sinTonos' as const };
  if (candidates.length === 1) return { words: candidates, how: 'unica' as const };
  return { words: [] as Draft[], how: 'ninguna' as const };
}

// La conversión automática de la lista HSK elige aquí la forma menos habitual.
const MAIN_TRAD: Record<string, string> = { 钟: '鐘', 只: '隻' };

const report = { hsk: {} as Record<string, number>, hskReview: [] as string[], added: [] as string[] };

function applyHsk(drafts: Draft[], bySimp: Map<string, Draft[]>, hskWords: HskWord[]) {
  for (const w of hskWords) {
    const { words, how } = pickReading(bySimp.get(w.hanzi) ?? [], w.pinyin);
    report.hsk[how] = (report.hsk[how] ?? 0) + 1;
    if (how !== 'tonos') {
      report.hskReview.push(`${w.hanzi} ${w.pinyin} → ${words.map((d) => numToMarked(d.pinyinNum)).join(', ') || '(nueva)'}`);
    }
    if (!words.length) {
      const draft: Draft = {
        simp: w.hanzi,
        trad: [w.traditional],
        pinyinNum: w.pinyin_numbered.replace(/v/g, 'ü').replace(/(\d)r\b/g, '$1r5').replace(/(\d)(?=\D)/g, '$1 '),
        defs: (w.en ?? fail(`Sin definición: ${w.hanzi}`)).split(/;\s*/),
        defsByTrad: new Map(),
        classifiers: [], hsk: 0, freq: 0, pos: [], defsEs: [],
      };
      drafts.push(draft);
      bySimp.set(w.hanzi, [...(bySimp.get(w.hanzi) ?? []), draft]);
      words.push(draft);
      report.added.push(`${w.hanzi} ${w.pinyin}`);
    }
    const level = w.level === '7-9' ? 7 : w.level;
    for (const word of words) {
      word.hsk = word.hsk ? Math.min(word.hsk, level) : level;
      addUnique(word.pos, translatePos(w.pos));
      // Primero el sentido de la forma tradicional que indica la lista HSK.
      const trad = MAIN_TRAD[w.hanzi] ?? w.traditional;
      const main = word.defsByTrad.get(trad);
      if (main) {
        word.defs = [...new Set([...main, ...word.defs])];
        word.trad = [...new Set([trad, ...word.trad])];
      }
    }
  }
}

// ------------------------------------------------------------------ Español

type EsWord = { hanzi: string; pinyin: string; translation: string[] };

const cleanEs = (text: string, proper: boolean) => {
  const t = text.trim();
  // Restos de CC-CEDICT traducidos a máquina: "variante de 场", "Taiwán pr. [fǎ]".
  if (!t || /variante (antigua )?de|\bpr\. /i.test(t)) return null;
  if (t.split('(').length !== t.split(')').length) return null; // fragmento cortado
  // La fuente pone mayúscula inicial a todo.
  return proper || /^(\p{Lu}{2}|(China|Taiwán|Japón|Pekín|Dios|Internet)\b)/u.test(t) ? t : t.replace(/^([¡¿(…]*)(\p{Lu})/u, (_, a, b) => a + b.toLowerCase());
};

function applySpanish(bySimp: Map<string, Draft[]>, entries: EsWord[]) {
  for (const entry of entries) {
    const forms = entry.hanzi.replace(/（[^）]*）/g, '').replace(/[¹²³\d…]/g, '').split(/[｜|]/);
    for (const form of forms) {
      for (const word of pickReading(bySimp.get(form) ?? [], entry.pinyin.replace(/\([^)]*\)/g, '')).words) {
        if (!word.hsk) continue;
        const proper = word.pinyinNum !== word.pinyinNum.toLowerCase();
        addUnique(word.defsEs, entry.translation.map((t) => cleanEs(t, proper)).filter((t): t is string => !!t));
      }
    }
  }
}

// -------------------------------------------------------------- Caracteres

type MmahChar = {
  character: string;
  definition?: string;
  decomposition: string;
  radical: string;
  etymology?: { type: string; hint?: string; semantic?: string; phonetic?: string };
};

const CHAR_LEVELS: Record<string, number> = {
  一级: 1, 二级: 2, 三级: 3, 四级: 4, 五级: 5, 六级: 6, '七-九级': 7,
};
const isIdsOperator = (c: string) => c >= '\u2ff0' && c <= '\u2fff';

async function buildChars(rows: WordRow[], mmahText: string, hskChars: HskChar[]) {
  const mmah = new Map<string, MmahChar>();
  for (const line of mmahText.split('\n')) {
    if (!line) continue;
    const c = JSON.parse(line) as MmahChar;
    mmah.set(c.character, c);
  }
  const levels = new Map(
    hskChars.map((c) => [c.char, CHAR_LEVELS[c.char_level] ?? fail(`Nivel desconocido: ${c.char_level}`)]),
  );

  const strokesDir = `${ROOT}/node_modules/hanzi-writer-data`;
  const strokeFiles = new Set(
    (await readdir(strokesDir)).filter((f) => f.endsWith('.json') && [...f].length === 6 && f !== 'all.json'),
  );
  await mkdir(`${OUT}/strokes`, { recursive: true });
  const strokeCount = new Map<string, number>();
  for (const file of strokeFiles) {
    const char = [...file][0]!;
    const data = JSON.parse(await readFile(`${strokesDir}/${file}`, 'utf8')) as { strokes: string[] };
    strokeCount.set(char, data.strokes.length);
    await copyFile(`${strokesDir}/${file}`, `${OUT}/strokes/${charFile(char)}`);
  }
  // La licencia Arphic obliga a distribuir su texto junto a los datos.
  await copyFile(`${strokesDir}/ARPHICPL.TXT`, `${OUT}/strokes/ARPHICPL.TXT`);

  const inDictionary = new Set(rows.map(([simp]) => simp));
  const chars = new Map<string, Char>();
  const pending = new Set([...mmah.keys(), ...strokeCount.keys(), ...levels.keys()]);
  for (const [simp] of rows) for (const c of simp) if (isHanzi(c)) pending.add(c);

  for (const char of pending) {
    const m = mmah.get(char);
    const known = m && !m.decomposition.startsWith('？');
    // Set admite altas durante el recorrido: los componentes también tienen ficha.
    const components = known
      ? [...new Set(m.decomposition)].filter((c) => !isIdsOperator(c) && c !== '？' && c !== char)
      : [];
    components.forEach((c) => pending.add(c));
    const entry: Char = {
      char,
      strokes: strokeCount.get(char) ?? null,
      radical: m?.radical ?? null,
      decomposition: known ? m.decomposition : null,
      components,
      wordsByLevel: {},
    };
    if (m?.definition && !inDictionary.has(char)) entry.gloss = m.definition;
    if (m?.etymology) entry.etymology = m.etymology;
    const level = levels.get(char);
    if (level) entry.hsk = level;
    chars.set(char, entry);
  }

  // Las filas ya están por nivel y frecuencia, así que cada lista sale ordenada.
  rows.forEach(([simp, , , , hsk], id) => {
    if ([...simp].length < 2) return;
    for (const c of new Set(simp)) {
      const lists = chars.get(c)?.wordsByLevel;
      if (!lists) continue;
      const list = (lists[hsk || 'none'] ??= []);
      if (hsk || list.length < MAX_NON_HSK_WORDS) list.push(id);
    }
  });

  return { chars: [...chars.values()], withStrokes: strokeCount.size };
}

// ---------------------------------------------------------------- Principal

const read = await fetchSources(`${ROOT}/data/raw`, process.argv.includes('--refresh'));

const cedictText = await read('cedict.txt');
const drafts = parseCedict(cedictText);
if (drafts.length < 100_000) fail(`CC-CEDICT parece incompleto: ${drafts.length} entradas`);
const bySimp = groupBy(drafts, (d) => d.simp);

const hskWords = JSON.parse(await read('hsk-words.json')) as HskWord[];
if (hskWords.length !== 11_000) fail(`La lista HSK debería tener 11000 entradas y tiene ${hskWords.length}`);
applyHsk(drafts, bySimp, hskWords);

for (let i = 1; i <= 7; i++) {
  applySpanish(bySimp, JSON.parse(await read(`es-${i}.json` as 'es-1.json')).words as EsWord[]);
}

let rank = 0;
for (const line of (await read('freq.txt')).split('\n')) {
  const words = bySimp.get(line.slice(0, line.indexOf(' ')));
  if (!words) continue;
  rank++;
  for (const word of words) word.freq ||= rank;
}

// El orden es el del buscador: HSK > frecuencia > longitud. A igualdad (lecturas
// de una misma forma), antes la que tiene más significados que no son apellidos
// ni variantes.
const isMinor = (def: string) =>
  /^(surname |((old|archaic|erhua|unofficial|Japanese) )?variant of |used in |see |apellido )/.test(def);
const minorLast = (defs: string[]) => [...defs.filter((d) => !isMinor(d)), ...defs.filter(isMinor)];
for (const d of drafts) {
  d.defs = minorLast(d.defs);
  d.defsEs = minorLast(d.defsEs);
}
const weight = new Map(drafts.map((d) => [d, d.defs.filter((def) => !isMinor(def)).length]));
drafts.sort(
  (a, b) =>
    (a.hsk || 99) - (b.hsk || 99) ||
    (a.freq || Infinity) - (b.freq || Infinity) || // Infinity - Infinity = NaN, que también pasa al siguiente
    a.simp.length - b.simp.length ||
    weight.get(b)! - weight.get(a)! ||
    (a.simp < b.simp ? -1 : a.simp > b.simp ? 1 : a.pinyinNum < b.pinyinNum ? -1 : 1),
);

const orZero = <T>(list: T[]) => (list.length ? list : 0);
const rows: WordRow[] = drafts.map((d) => {
  const trad = d.trad.join('/');
  return [
    d.simp, trad === d.simp ? 0 : trad, d.pinyinNum, d.defs, d.hsk, d.freq,
    orZero(d.pos), orZero(d.defsEs), orZero(d.classifiers),
  ];
});

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const wordsJson = JSON.stringify(rows);
const { chars, withStrokes } = await buildChars(rows, await read('mmah-dictionary.txt'), JSON.parse(await read('hsk-chars.json')));

const version = createHash('sha256').update(wordsJson).update(JSON.stringify(chars)).digest('hex').slice(0, 8);
await writeFile(`${OUT}/words-${version}.json`, wordsJson);
await mkdir(`${OUT}/chars-${version}`);
for (const entry of chars) {
  await writeFile(`${OUT}/chars-${version}/${charFile(entry.char)}`, JSON.stringify(entry));
}

const meta = {
  version,
  cedictDate: /^#! date=(.*)$/m.exec(cedictText)?.[1]?.trim() ?? null,
  hskVersion: '2025-11',
  words: rows.length,
  hskWords: rows.filter((r) => r[4]).length,
  hskWordsWithSpanish: rows.filter((r) => r[7]).length,
  chars: chars.length,
  charsWithStrokes: withStrokes,
};
await writeFile(`${OUT}/meta.json`, JSON.stringify(meta, null, 2));
await writeFile(`${ROOT}/data/raw/report.txt`, report.hskReview.join('\n'));

console.log(meta);
console.log('Cruce HSK ↔ CC-CEDICT:', report.hsk, '| añadidas:', report.added);
console.log(`words-${version}.json: ${(wordsJson.length / 1e6).toFixed(1)} M caracteres, ${(gzipSync(wordsJson).length / 1e6).toFixed(1)} MB en gzip`);
