import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charFile, type Char, type WordRow } from '../src/lib/types';
import { decodeWord } from '../src/lib/words';
import { CHARS, WORDS } from './paths';

const rows = JSON.parse(readFileSync(WORDS, 'utf8')) as WordRow[];
const words = rows.map((row, id) => decodeWord(id, row));
const char = (c: string) => JSON.parse(readFileSync(`${CHARS}/${charFile(c)}`, 'utf8')) as Char;

describe('words.json', () => {
  it('una entrada por lectura: 行 xíng y háng', () => {
    const readings = words.filter((w) => w.simp === '行').map((w) => w.pinyin);
    expect(readings).toEqual(expect.arrayContaining(['xíng', 'háng']));
    expect(new Set(readings).size).toBe(readings.length);
  });

  it('你好 completa', () => {
    expect(words.find((w) => w.simp === '你好')).toMatchObject({
      pinyin: 'nǐ hǎo', pinyinNum: 'ni3 hao3', pinyinPlain: 'nihao', hsk: 1,
    });
  });

  it('todas tienen definición y solo las HSK llevan categoría o español', () => {
    expect(words.filter((w) => !w.defs.length)).toEqual([]);
    expect(words.filter((w) => !w.hsk && (w.pos || w.defsEs))).toEqual([]);
  });

  it('no quedan marcas internas de CC-CEDICT en las definiciones', () => {
    const dirty = words.filter((w) => w.defs.some((d) => /CL:|\p{Script=Han}\|\p{Script=Han}|\[[a-z: ]+[1-5]/iu.test(d)));
    expect(dirty.map((w) => `${w.simp}: ${w.defs.join(' / ')}`)).toEqual([]);
  });

  it('el sentido principal va antes que variantes, apellidos y otras formas tradicionales', () => {
    const first = (simp: string) => words.find((w) => w.simp === simp)!;
    expect(first('药').defs[0]).toMatch(/medicine|drug/);
    expect(first('药').trad).toMatch(/^藥/);
    expect(first('中').defs[0]).toMatch(/middle|within/);
    expect(first('拿').defs[0]).not.toMatch(/variant/);
    expect(first('钟').defsEs![0]).not.toMatch(/apellido/);
  });

  it('cubre el temario HSK de 2025', () => {
    const counts = [1, 2, 3, 4, 5, 6, 7].map((l) => words.filter((w) => w.hsk === l).length);
    [300, 200, 500, 1000, 1600, 1800, 5600].forEach((official, i) =>
      expect(Math.abs(counts[i]! - official) / official).toBeLessThan(0.05));
  });
});

describe('ficheros por carácter', () => {
  it('los caracteres que no están en el diccionario llevan su significado', () => {
    expect(char('愛').gloss).toMatch(/love/);
    expect(char('好').gloss).toBeUndefined();
  });

  it('好: trazos, desglose ⿰女子 y palabras por nivel', () => {
    const hao = char('好');
    expect(hao).toMatchObject({ strokes: 6, radical: '女', decomposition: '⿰女子', components: ['女', '子'], hsk: 1 });
    expect(hao.wordsByLevel['1']!.map((id) => words[id]!.simp)).toContain('你好');
    expect(hao.wordsByLevel['none']!.length).toBeLessThanOrEqual(50);
    for (const [level, ids] of Object.entries(hao.wordsByLevel)) {
      for (const id of ids) {
        expect(words[id]!.simp).toContain('好');
        expect(String(words[id]!.hsk ?? 'none')).toBe(level);
      }
    }
  });

  it('cada hanzi de una palabra HSK tiene ficha, trazos y componentes enlazables', () => {
    const missing: string[] = [];
    for (const c of new Set(words.filter((w) => w.hsk).flatMap((w) => [...w.simp]))) {
      if (!existsSync(`${CHARS}/${charFile(c)}`) || !existsSync(`public/data/strokes/${charFile(c)}`)) missing.push(c);
      else for (const part of char(c).components) if (!existsSync(`${CHARS}/${charFile(part)}`)) missing.push(`${c}→${part}`);
    }
    expect(missing).toEqual([]);
  });
});
