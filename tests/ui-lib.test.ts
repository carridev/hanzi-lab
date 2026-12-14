import { describe, expect, it } from 'vitest';
import { charHref, parseRoute, wordHref } from '../src/lib/route';
import { layoutOf, originOf } from '../src/lib/structure';
import type { Char } from '../src/lib/types';
import { mandarinVoices, slowRate } from '../src/lib/voices';

describe('rutas', () => {
  it('lee los enlaces de la especificación', () => {
    expect(parseRoute('#/w/你好')).toEqual({ name: 'word', simp: '你好' });
    expect(parseRoute('#/c/好')).toEqual({ name: 'char', char: '好' });
    expect(parseRoute('#/listas')).toEqual({ name: 'lists' });
    expect(parseRoute('#/listas/favoritos')).toEqual({ name: 'lists', id: 'favoritos' });
    expect(parseRoute('')).toEqual({ name: 'search' });
  });

  it('ida y vuelta, con lectura y caracteres especiales', () => {
    expect(parseRoute(wordHref('行', 'hang2'))).toEqual({ name: 'word', simp: '行', pinyinNum: 'hang2' });
    expect(parseRoute(wordHref('女儿', 'nü3 er2'))).toEqual({ name: 'word', simp: '女儿', pinyinNum: 'nü3 er2' });
    expect(parseRoute(wordHref('A/B%'))).toEqual({ name: 'word', simp: 'A/B%' });
    expect(parseRoute(charHref('𫛭'))).toEqual({ name: 'char', char: '𫛭' });
  });

  it('un enlace roto lleva al buscador', () => {
    expect(parseRoute('#/w/%E4%BD')).toEqual({ name: 'search' });
    expect(parseRoute('#/nada')).toEqual({ name: 'search' });
  });
});

describe('voces', () => {
  const voice = (name: string, lang: string, localService = true) => ({ name, lang, localService, voiceURI: name });

  it('solo mandarín continental, y antes las voces normales', () => {
    const sorted = mandarinVoices([
      voice('Sinji', 'zh-HK'), voice('Meijia', 'zh-TW'), voice('Eddy (chino)', 'zh-CN'),
      voice('Google 普通话', 'zh-CN', false), voice('Tingting', 'zh_CN'), voice('Mónica', 'es-ES'),
    ]);
    expect(sorted.map((v) => v.name)).toEqual(['Tingting', 'Google 普通话', 'Eddy (chino)']);
  });
});

describe('estructura de los caracteres', () => {
  it('describe la disposición', () => {
    expect(layoutOf('⿰女子')).toBe('de izquierda a derecha');
    expect(layoutOf(null)).toBeUndefined();
  });

  it('traduce el tipo de origen', () => {
    const char = { etymology: { type: 'pictophonetic', semantic: '女', phonetic: '马', hint: 'woman' } } as Char;
    expect(originOf(char)).toEqual({ type: 'Semántico y fonético', semantic: '女', phonetic: '马', hint: 'woman' });
    expect(originOf({} as Char)).toBeUndefined();
  });
});

it('«Lento» pide el mínimo a las voces de Apple y la mitad a las demás', () => {
  expect(slowRate(0.9, true)).toBe(0.1);
  expect(slowRate(0.9, false)).toBe(0.45);
});
