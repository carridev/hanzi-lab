import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SearchIndex } from '../src/lib/search';
import type { WordRow } from '../src/lib/types';
import { WORDS } from './paths';

// Se prueba contra los datos reales generados por `npm run data`.
const rows = JSON.parse(readFileSync(WORDS, 'utf8')) as WordRow[];
const index = new SearchIndex(rows);
const find = (q: string, n = Infinity) => index.search(q).slice(0, n).map((id) => rows[id]![0]);

describe('pinyin', () => {
  it.each(['nihao', 'ni hao', 'ni3hao3', 'ni3 hao3', 'nǐhǎo', 'nǐ hǎo', 'NiHao', "ni'hao", 'ni3hao'])(
    '%s → 你好 en primer lugar',
    (q) => expect(find(q)[0]).toBe('你好'),
  );

  it.each(['nv3', 'nü3', 'nu:3', 'nǚ', 'nv'])('%s → 女', (q) => expect(find(q)[0]).toBe('女'));
  it('no confunde u con ü', () => expect(find('nu3')).not.toContain('女'));

  it('zhong encuentra 中, 种 y 中国', () => {
    const results = find('zhong');
    expect(results.slice(0, 10)).toContain('中');
    expect(results.slice(0, 10)).toContain('种');
    expect(results.slice(0, 15)).toContain('中国'); // antes que los caracteres raros
    expect(results.indexOf('蚛')).toBeGreaterThan(results.indexOf('中国'));
  });

  it('los tonos filtran; sin tonos salen todos', () => {
    expect(find('mai3')).toContain('买');
    expect(find('mai3')).not.toContain('卖');
    expect(find('mai')).toEqual(expect.arrayContaining(['买', '卖']));
  });

  it('el espacio y el apóstrofo separan sílabas', () => {
    expect(find('xian')).toEqual(expect.arrayContaining(['先', '西安']));
    expect(find("xi'an")).toContain('西安');
    expect(find('xi an')).not.toContain('先');
  });

  it('encuentra palabras con erización', () => {
    for (const q of ['yidianr', 'yi1dian3r', 'yi1dianr3', 'yīdiǎnr']) expect(find(q)[0]).toBe('一点儿');
  });

  it('funciona con la sílaba a medio escribir', () => expect(find('zhonggu')).toContain('中国'));
});

describe('hanzi', () => {
  it('好 → 好 primero, y 你好 y 好看 entre los primeros', () => {
    const results = find('好');
    expect(results[0]).toBe('好');
    expect(results.slice(0, 10)).toEqual(expect.arrayContaining(['你好', '好看']));
  });

  it('dentro de un nivel HSK, antes el prefijo que el contenido', () => {
    const results = find('好');
    expect(results.indexOf('好看')).toBeLessThan(results.indexOf('你好'));
  });

  it('encuentra por la forma tradicional', () => expect(find('愛')[0]).toBe('爱'));
});

describe('inglés', () => {
  it.each([
    ['water', '水'], ['friend', '朋友'], ['to eat', '吃'], ['China', '中国'], ['thank you', '谢谢'],
  ])('%s → %s entre los 5 primeros', (q, word) => expect(find(q, 5)).toContain(word));

  it('prioriza la palabra completa', () => {
    const results = find('cat');
    expect(results.slice(0, 3)).toContain('猫');
    expect(results).not.toContain('教育'); // "education"
  });

  it('combina pinyin e inglés cuando la consulta es ambigua', () => {
    expect(find('women', 10)).toContain('我们');
    expect(find('women', 60)).toContain('男女老少');
  });
});

describe('orden y robustez', () => {
  it('los resultados exactos salen por nivel HSK', () => {
    const levels = index.search('shi4').filter((id) => rows[id]![2] === 'shi4').map((id) => rows[id]![4] || 99);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it.each(['', '   ', '???', 'zzzzqq', '。', '12', '('])('no falla con "%s"', (q) =>
    expect(Array.isArray(index.search(q))).toBe(true));

  it('no repite resultados', () => {
    const ids = index.search('you');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('responde en menos de 100 ms', () => {
    for (const q of ['a', 'shi', 'zhong', 'to', 'person', '一', '好']) {
      const start = performance.now();
      index.search(q);
      expect(performance.now() - start, q).toBeLessThan(100);
    }
  });
});
