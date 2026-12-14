import { describe, expect, it } from 'vitest';
import { markedToNum, numToMarked, syllableToMarked, toneParts, toPlain } from '../src/lib/pinyin';

describe('pinyin numérico ↔ diacríticos', () => {
  const cases: [num: string, marked: string][] = [
    ['ni1', 'nī'], ['ni2', 'ní'], ['ni3', 'nǐ'], ['ni4', 'nì'], ['ni5', 'ni'],
    ['nü1', 'nǖ'], ['nü2', 'nǘ'], ['nü3', 'nǚ'], ['nü4', 'nǜ'], ['nü5', 'nü'],
    ['lüe4', 'lüè'], ['hao3', 'hǎo'], ['xue2', 'xué'], ['gou3', 'gǒu'],
    ['liu2', 'liú'], ['gui4', 'guì'], ['xiong2', 'xióng'], ['zhuang4', 'zhuàng'],
    ['er2', 'ér'], ['ng4', 'ǹg'], ['m2', 'ḿ'], ['Zhong1', 'Zhōng'], ['An1', 'Ān'],
  ];
  it.each(cases)('%s ↔ %s', (num, marked) => {
    expect(syllableToMarked(num)).toBe(marked);
    expect(markedToNum(marked)).toBe(num);
  });

  it('acepta v y u: como ü', () => {
    expect(syllableToMarked('nv3')).toBe('nǚ');
    expect(syllableToMarked('nu:3')).toBe('nǚ');
  });

  it('convierte palabras completas y la erización', () => {
    expect(numToMarked('ni3 hao3')).toBe('nǐ hǎo');
    expect(markedToNum('nǐ hǎo ma')).toBe('ni3 hao3 ma5');
    expect(numToMarked('yi1 dian3 r5')).toBe('yī diǎnr');
  });

  it('genera la forma sin tonos', () => {
    expect(toPlain('ni3 hao3')).toBe('nihao');
    expect(toPlain('nü3 er2')).toBe('nver');
    expect(toPlain('Bei3 jing1')).toBe('beijing');
  });

  it('separa las sílabas con su tono para colorearlas', () => {
    expect(toneParts('peng2 you5')).toEqual([
      { text: 'péng', tone: 2 },
      { text: 'you', tone: 5 },
    ]);
    expect(toneParts('dian3 r5')).toEqual([{ text: 'diǎnr', tone: 3 }]);
  });
});
