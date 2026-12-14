/**
 * Hojas en PDF. Módulo pesado (pdf-lib y fontkit): se importa solo al exportar.
 * Los hanzi de caligrafía se dibujan con los mismos trazos que la práctica; el
 * resto del texto usa Noto Sans SC incrustada.
 */
import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument, appendBezierCurve, appendQuadraticCurve, closePath, concatTransformationMatrix, drawObject, fill, lineTo, moveTo,
  popGraphicsState, pushGraphicsState, rgb, setFillingColor,
  type Color, type PDFName, type PDFOperator, type PDFPage, type PDFRef,
} from 'pdf-lib';
import { mm, wrap } from './pdf-layout';

export type SheetChar = {
  char: string;
  pinyin: string;
  meaning: string;
  /** Palabras de la lista en las que sale. */
  from: string[];
  /** Trazos en SVG; sin ellos, la hoja usa el glifo de la fuente. */
  strokes?: string[];
};
export type SheetOptions = { cellMm: number; traced: number; rows: number };
export type VocabRow = { hanzi: string; pinyin: string; pos: string; hsk: string; meaning: string; spanish?: string };

const [WIDTH, HEIGHT] = [mm(210), mm(297)];
const MARGIN = mm(14);
const INNER = WIDTH - 2 * MARGIN;
const TOP = HEIGHT - MARGIN;
const BOTTOM = MARGIN + 10; // deja sitio al número de página

const INK = rgb(0.1, 0.13, 0.12);
const MUTED = rgb(0.38, 0.43, 0.41);
const TRACE = rgb(0.8, 0.82, 0.81);
const GRID = rgb(0.62, 0.68, 0.66);
const NEW_STROKE = rgb(0.7, 0.15, 0.12);

// ---------------------------------------------------------------- Documento

/** Cede el turno para que la pantalla pueda pintar el avance. */
const pause = () => new Promise<void>((done) => setTimeout(done));

async function createSheet(title: string, fontBytes: Uint8Array) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(title);
  doc.setCreator('Hanzi Lab');
  const font = await doc.embedFont(fontBytes, { subset: true });
  const known = new Set(font.getCharacterSet());
  const widths = new Map<string, number>();

  /** 〓 marca los pocos caracteres que la fuente no tiene. */
  const clean = (text: string) => [...text].map((c) => (known.has(c.codePointAt(0)!) ? c : '〓')).join('');
  const measure = (size: number) => (text: string) => {
    let total = 0;
    for (const c of text) {
      let w = widths.get(c);
      if (w === undefined) widths.set(c, (w = font.widthOfTextAtSize(c, 1000) / 1000));
      total += w;
    }
    return total * size;
  };
  const sheet = {
    doc,
    font,
    clean,
    has: (c: string) => known.has(c.codePointAt(0)!),
    page: doc.addPage([WIDTH, HEIGHT]),
    y: TOP,
    newPage() {
      sheet.page = doc.addPage([WIDTH, HEIGHT]);
      sheet.y = TOP;
    },
    lines: (text: string, width: number, size: number, max?: number) => wrap(clean(text), width, measure(size), max),
    width: (text: string, size: number) => measure(size)(clean(text)),
    /** Escribe con la línea base en `y`. */
    text(text: string, x: number, y: number, size: number, color: Color = INK) {
      if (text) sheet.page.drawText(clean(text), { x, y, size, font, color });
    },
    async finish(): Promise<Uint8Array> {
      const pages = doc.getPages();
      pages.forEach((page, i) => {
        const label = `${i + 1} / ${pages.length}`;
        const [name] = wrap(clean(title), INNER - 60, measure(8), 1);
        page.drawText(name ?? '', { x: MARGIN, y: MARGIN - 8, size: 8, font, color: MUTED });
        page.drawText(label, { x: WIDTH - MARGIN - measure(8)(label), y: MARGIN - 8, size: 8, font, color: MUTED });
      });
      await pause();
      return doc.save();
    },
  };
  return sheet;
}
type Sheet = Awaited<ReturnType<typeof createSheet>>;

function heading(sheet: Sheet, title: string) {
  for (const line of sheet.lines(title, INNER, 18, 2)) {
    sheet.y -= 18;
    sheet.text(line, MARGIN, sheet.y, 18);
    sheet.y -= 6;
  }
  sheet.y -= 10;
}

// ---------------------------------------------------------------- Caligrafía

const BOX = 1024; // cuadro de los datos de trazos, con la base en y = -124
const DESCENT = 124;

/** Los trazos solo usan M, L, Q, C y Z absolutos. */
export function strokeOperators(path: string): PDFOperator[] {
  const ops: PDFOperator[] = [];
  for (const [, command, args] of path.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = (args!.match(/-?[\d.]+/g) ?? []).map(Number) as [number, number, number, number, number, number];
    if (command === 'M') ops.push(moveTo(n[0], n[1]));
    else if (command === 'L') ops.push(lineTo(n[0], n[1]));
    else if (command === 'Q') ops.push(appendQuadraticCurve(n[0], n[1], n[2], n[3]));
    else if (command === 'C') ops.push(appendBezierCurve(...n));
    else ops.push(closePath());
  }
  return [...ops, fill()];
}

/** Cada trazo se guarda una vez en el PDF y se reutiliza en todos los dibujos. */
const embedStrokes = (doc: PDFDocument, strokes: string[]): PDFRef[] =>
  strokes.map((path) =>
    doc.context.register(
      doc.context.flateStream(strokeOperators(path).map(String).join('\n'), {
        Type: 'XObject',
        Subtype: 'Form',
        BBox: [-BOX, -BOX, 2 * BOX, 2 * BOX],
      }),
    ),
  );

function drawStrokes(names: PDFName[], page: PDFPage, x: number, y: number, size: number, color: (i: number) => Color) {
  const inset = size * 0.07;
  const scale = (size - 2 * inset) / BOX;
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(scale, 0, 0, scale, x + inset, y + inset + DESCENT * scale),
    ...names.flatMap((name, i) => [setFillingColor(color(i)), drawObject(name)]),
    popGraphicsState(),
  );
}

/** Cuadrícula 田字格. */
function drawCell(page: PDFPage, x: number, y: number, size: number) {
  page.drawRectangle({ x, y, width: size, height: size, borderColor: GRID, borderWidth: 0.7 });
  const dash = { thickness: 0.4, color: GRID, dashArray: [2.5, 2.5] };
  page.drawLine({ start: { x: x + size / 2, y }, end: { x: x + size / 2, y: y + size }, ...dash });
  page.drawLine({ start: { x, y: y + size / 2 }, end: { x: x + size, y: y + size / 2 }, ...dash });
}

const STEP = 25; // lado de cada dibujo del orden de trazos
const STEP_GAP = 2;

export async function calligraphyPdf(
  title: string,
  chars: SheetChar[],
  { cellMm, traced, rows }: SheetOptions,
  font: Uint8Array,
  onProgress: (done: number) => void = () => {},
): Promise<Uint8Array> {
  const sheet = await createSheet(title, font);
  heading(sheet, title);
  const cell = mm(cellMm);
  const columns = Math.floor(INNER / cell);
  const left = MARGIN + (INNER - columns * cell) / 2;
  const width = columns * cell;
  const perLine = Math.floor((width + STEP_GAP) / (STEP + STEP_GAP));

  for (const [index, { char, pinyin, meaning, from, strokes }] of chars.entries()) {
    const stepLines = Math.ceil((strokes?.length ?? 0) / perLine);
    const height = 20 + stepLines * (STEP + STEP_GAP) + 4 + rows * cell;
    if (sheet.y - height < BOTTOM) sheet.newPage();

    sheet.y -= 14;
    sheet.text(pinyin, left, sheet.y, 14);
    const metaX = left + sheet.width(pinyin, 14) + 12;
    const origin = from.length ? `  ·  ${from.join('、')}` : '';
    const room = left + width - metaX - sheet.width(origin, 9.5);
    const [def = ''] = sheet.lines(meaning, room, 9.5, 1);
    sheet.text(def + origin, metaX, sheet.y, 9.5, MUTED);
    sheet.y -= 6;

    const refs = strokes && embedStrokes(sheet.doc, strokes);
    const { page } = sheet;
    const names = refs?.map((ref) => page.node.newXObject('Trazo', ref));
    names?.forEach((_, i) => {
      const x = left + (i % perLine) * (STEP + STEP_GAP);
      const y = sheet.y - (Math.floor(i / perLine) + 1) * (STEP + STEP_GAP);
      drawStrokes(names.slice(0, i + 1), page, x, y, STEP, (s) => (s === i ? NEW_STROKE : INK));
    });
    sheet.y -= stepLines * (STEP + STEP_GAP) + 4;

    for (let row = 0; row < rows; row++) {
      sheet.y -= cell;
      for (let column = 0; column < columns; column++) {
        const x = left + column * cell;
        drawCell(page, x, sheet.y, cell);
        const position = row * columns + column;
        if (position > traced) continue; // la primera es el modelo; después, las de calcar
        const color = position === 0 ? INK : TRACE;
        if (names) drawStrokes(names, page, x, sheet.y, cell, () => color);
        else {
          const size = cell * 0.86;
          sheet.text(char, x + (cell - sheet.width(char, size)) / 2, sheet.y + cell * 0.19, size, color);
        }
      }
    }
    sheet.y -= 16;
    onProgress(index + 1);
    if (index % 5 === 4) await pause();
  }
  return sheet.finish();
}

// ---------------------------------------------------------------- Vocabulario

const COLUMNS = { hanzi: 92, pinyin: 108, pos: 78, hsk: 34 } as const;
const MEANING = INNER - Object.values(COLUMNS).reduce((a: number, b) => a + b, 0);
const GAP = 8;

export async function vocabularyPdf(
  title: string,
  rows: VocabRow[],
  font: Uint8Array,
  onProgress: (done: number) => void = () => {},
): Promise<Uint8Array> {
  const sheet = await createSheet(title, font);
  const columns = [
    { label: 'Hanzi', width: COLUMNS.hanzi },
    { label: 'Pinyin', width: COLUMNS.pinyin },
    { label: 'Categoría', width: COLUMNS.pos },
    { label: 'HSK', width: COLUMNS.hsk },
    { label: 'Significado', width: MEANING },
  ].map((column, i, all) => ({ ...column, x: MARGIN + all.slice(0, i).reduce((sum, c) => sum + c.width, 0) }));

  const rule = (thickness: number) =>
    sheet.page.drawLine({
      start: { x: MARGIN, y: sheet.y }, end: { x: WIDTH - MARGIN, y: sheet.y }, thickness, color: GRID,
    });
  const tableHead = () => {
    sheet.y -= 9;
    for (const { label, x } of columns) sheet.text(label, x, sheet.y, 9, MUTED);
    sheet.y -= 6;
    rule(1);
  };
  heading(sheet, title);
  tableHead();

  for (const [index, row] of rows.entries()) {
    const part = (text: string, column: number, size: number, leading: number, color = INK, max?: number) => ({
      lines: sheet.lines(text, columns[column]!.width - (column === 4 ? 0 : GAP), size, max),
      x: columns[column]!.x, size, leading, color,
    });
    const cells = [
      [part(row.hanzi, 0, 17, 21)],
      [part(row.pinyin, 1, 11, 14)],
      [part(row.pos, 2, 9, 12, MUTED)],
      [part(row.hsk, 3, 9, 12, MUTED)],
      [part(row.meaning, 4, 9.5, 12.5, INK, 4), ...(row.spanish ? [part(row.spanish, 4, 8.5, 11.5, MUTED, 2)] : [])],
    ];
    const height = 12 + Math.max(...cells.map((parts) => parts.reduce((sum, p) => sum + p.lines.length * p.leading, 0)));
    if (sheet.y - height < BOTTOM) {
      sheet.newPage();
      tableHead();
    }
    // Las primeras líneas comparten base con el hanzi, que es el texto más alto.
    for (const parts of cells) {
      let y = sheet.y - 6 - 16;
      for (const { lines, x, size, leading, color } of parts) {
        for (const line of lines) {
          sheet.text(line, x, y, size, color);
          y -= leading;
        }
      }
    }
    sheet.y -= height + 6;
    rule(0.4);
    onProgress(index + 1);
    if (index % 40 === 39) await pause();
  }
  return sheet.finish();
}
