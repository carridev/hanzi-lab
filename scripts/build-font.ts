/**
 * Fuente de los PDF: Noto Sans SC Regular, solo con los caracteres que aparecen
 * en el diccionario (5 MB en vez de 18). Al crear un PDF se reduce otra vez a los
 * que usa ese documento.
 */
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import type { WordRow } from '../src/lib/types';
import { padGlyphs } from './pad-glyphs';
import { fetchFont } from './sources';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DATA = `${ROOT}/public/data`;
const { version } = JSON.parse(await readFile(`${DATA}/meta.json`, 'utf8')) as { version: string };
const rows = JSON.parse(await readFile(`${DATA}/words-${version}.json`, 'utf8')) as WordRow[];

// Latín básico y extendido, vocales del pinyin y signos de las hojas.
const chars = new Set('ǎǐǒǔǖǘǚǜḿńňǹ–—‘’“”…·～〓→、');
for (let code = 0x20; code < 0x250; code++) chars.add(String.fromCodePoint(code));
for (const [simp, trad, , defs, , , , defsEs, classifiers] of rows) {
  for (const text of [simp, trad || '', ...defs, ...(defsEs || []), ...(classifiers || [])]) {
    for (const c of text) chars.add(c);
  }
}

const { font, license } = await fetchFont(`${ROOT}/data/raw`);
const subset = padGlyphs(await subsetFont(font, [...chars].join(''), { targetFormat: 'truetype', variationAxes: { wght: 400 } }));

for (const file of await readdir(DATA)) if (/^font-.*\.ttf$/.test(file)) await rm(`${DATA}/${file}`);
await writeFile(`${DATA}/font-${version}.ttf`, subset);
await writeFile(`${DATA}/font-OFL.txt`, license);
console.log(`font-${version}.ttf: ${(subset.length / 1e6).toFixed(1)} MB`);
