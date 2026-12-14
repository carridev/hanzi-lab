import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import fontkit from '@pdf-lib/fontkit';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { calligraphyPdf, strokeOperators, vocabularyPdf, type SheetChar } from '../src/lib/pdf';
import { wrap } from '../src/lib/pdf-layout';
import { charFile, type WordRow } from '../src/lib/types';
import { FONT, WORDS } from './paths';

const font = new Uint8Array(readFileSync(FONT));
const strokesOf = (char: string) =>
  (JSON.parse(readFileSync(`public/data/strokes/${charFile(char)}`, 'utf8')) as { strokes: string[] }).strokes;
const sheetChar = (char: string, pinyin: string): SheetChar => ({ char, pinyin, meaning: 'x', from: [], strokes: strokesOf(char) });

/** Streams descomprimidos del PDF, y la fuente que lleva dentro. */
async function inspect(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  const streams = doc.context.enumerateIndirectObjects().flatMap(([, o]) => (o instanceof PDFRawStream ? [o] : []));
  const inflate = (s: PDFRawStream) =>
    s.dict.get(PDFName.of('Filter')) ? inflateSync(s.getContents()) : Buffer.from(s.getContents());
  const descriptor = doc.context
    .enumerateIndirectObjects()
    .map(([, o]) => o)
    .find((o): o is PDFDict => o instanceof PDFDict && o.has(PDFName.of('FontFile2')))!;
  const embedded = fontkit.create(inflate(doc.context.lookup(descriptor.get(PDFName.of('FontFile2'))) as PDFRawStream) as never);
  const forms = streams.filter((s) => s.dict.get(PDFName.of('Subtype')) === PDFName.of('Form'));
  const toUnicode = streams.map((s) => inflate(s).toString('latin1')).find((t) => t.includes('beginbfchar')) ?? '';
  return { doc, embedded, forms, toUnicode };
}

describe('PDF', () => {
  it('la fuente tiene los hanzi del HSK y todo el pinyin', () => {
    const known = new Set(fontkit.create(font as never).characterSet);
    const rows = JSON.parse(readFileSync(WORDS, 'utf8')) as WordRow[];
    const needed = new Set(rows.filter((r) => r[4]).flatMap((r) => [...r[0]]).concat([...'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüñ¿¡〓…']));
    expect([...needed].filter((c) => !known.has(c.codePointAt(0)!))).toEqual([]);
  });

  it('el vocabulario incrusta cada hanzi con su dibujo, no cuadrados vacíos', async () => {
    const bytes = await vocabularyPdf('Prueba 测试', [
      { hanzi: '你好', pinyin: 'nǐ hǎo', pos: '', hsk: '1', meaning: 'hello; hi', spanish: 'hola' },
      { hanzi: '龙', pinyin: 'lóng', pos: 'sustantivo', hsk: '3', meaning: 'dragon' },
    ], font);
    const { embedded, toUnicode, doc } = await inspect(bytes);
    expect(doc.getPageCount()).toBe(1);
    for (const c of '你好龙测试ǐǎ') expect(toUnicode.toLowerCase()).toContain(`<${c.codePointAt(0)!.toString(16).padStart(4, '0')}>`);
    // Glifos con contorno: todos menos .notdef y el espacio.
    const drawn = Array.from({ length: embedded.numGlyphs }, (_, i) => embedded.getGlyph(i).path.toSVG().length > 0);
    expect(drawn.slice(1).filter((d) => !d).length).toBeLessThanOrEqual(1);
    expect(bytes.length).toBeLessThan(100_000); // subconjunto, no la fuente entera
  });

  it('la caligrafía guarda cada trazo una vez y pagina sin cortar filas', async () => {
    const chars = Array.from({ length: 12 }, () => [sheetChar('你', 'nǐ'), sheetChar('一', 'yī')]).flat();
    const { forms, doc } = await inspect(await calligraphyPdf('Hoja', chars, { cellMm: 18, traced: 3, rows: 1 }, font));
    expect(forms).toHaveLength(12 * 8);
    expect(doc.getPageCount()).toBe(4);
  });

  it('sin datos de trazos usa el glifo', async () => {
    const { embedded, forms } = await inspect(
      await calligraphyPdf('Hoja', [{ char: '好', pinyin: 'hǎo', meaning: '', from: [] }], { cellMm: 18, traced: 0, rows: 1 }, font),
    );
    expect(forms).toHaveLength(0);
    expect(embedded.numGlyphs).toBeGreaterThan(5);
  });

  it('convierte los trazos', () => {
    expect(strokeOperators('M 1 2 Q 3 -4 5 6 L 7 8 Z').map(String)).toEqual(['1 2 m', '3 -4 5 6 v', '7 8 l', 'h', 'f']);
  });
});

describe('líneas', () => {
  const measure = (s: string) => [...s].length;
  it('corta por palabras y por hanzi, y resume lo que no cabe', () => {
    expect(wrap('to be fond of', 6, measure)).toEqual(['to be', 'fond', 'of']);
    expect(wrap('马来西亚人', 2, measure)).toEqual(['马来', '西亚', '人']);
    expect(wrap('abcdefgh', 3, measure)).toEqual(['abc', 'def', 'gh']);
    expect(wrap('uno dos tres', 4, measure, 2)).toEqual(['uno', 'dos…']);
    expect(wrap('', 4, measure)).toEqual([]);
  });
});
