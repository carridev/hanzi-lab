import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HSK_LEVELS, buildPresets, categoriesOf, parsePreset, presetId, presetName } from '../src/lib/presets';
import { retry } from '../src/lib/retry';
import { listHref, parseRoute } from '../src/lib/route';
import type { WordRow } from '../src/lib/types';
import { WORDS } from './paths';

const rows = JSON.parse(readFileSync(WORDS, 'utf8')) as WordRow[];
const presets = buildPresets(rows);

describe('listas predefinidas del HSK', () => {
  it('cada nivel tiene todas sus palabras, sin repetir', () => {
    for (const level of HSK_LEVELS) {
      const items = presets.get(presetId(level))!;
      expect(items).toHaveLength(rows.filter((r) => r[4] === level).length);
      expect(new Set(items.map((i) => `${i.simp} ${i.pinyinNum}`)).size).toBe(items.length);
    }
    expect(presets.get('hsk:1')).toHaveLength(300);
  });

  it('cada tipo contiene solo palabras de ese tipo y nivel', () => {
    const byKey = new Map(rows.map((r) => [`${r[0]} ${r[2]}`, r]));
    for (const { simp, pinyinNum } of presets.get('hsk:1:verbo')!) {
      const row = byKey.get(`${simp} ${pinyinNum}`)!;
      expect(row[4]).toBe(1);
      expect(row[6]).toContain('verbo');
    }
    const simps = (id: string) => presets.get(id)!.map((i) => i.simp);
    expect(simps('hsk:1:verbo')).toContain('吃');
    expect(simps('hsk:1:sustantivo')).toContain('苹果');
    expect(simps('hsk:1:verbo')).not.toContain('苹果');
  });

  it('todas las categorías de los datos tienen nombre y lista', () => {
    for (const id of presets.keys()) expect(parsePreset(id), id).toBeDefined();
    expect(categoriesOf(presets, 1)[0]).toEqual({ pos: 'sustantivo', id: 'hsk:1:sustantivo', count: 124 });
  });

  it('ids, nombres y rutas', () => {
    expect(presetName(parsePreset('hsk:7')!)).toBe('HSK 7–9');
    expect(presetName(parsePreset('hsk:1:verbo')!)).toBe('HSK 1: verbos');
    expect(parsePreset('hsk:8')).toBeUndefined();
    expect(parsePreset('hsk:1:nada')).toBeUndefined();
    expect(parsePreset('favoritos')).toBeUndefined();
    expect(parseRoute(listHref('hsk:1:preposición'))).toEqual({ name: 'lists', id: 'hsk:1:preposición' });
  });
});

describe('reintentos', () => {
  it('supera fallos sueltos y se rinde si sigue fallando', async () => {
    let calls = 0;
    const failing = (times: number) => async () => {
      if (++calls <= times) throw new Error('red');
      return 'ok';
    };
    expect(await retry(failing(2), [0, 0])).toBe('ok');
    calls = 0;
    await expect(retry(failing(9), [0, 0])).rejects.toThrow('red');
    expect(calls).toBe(3);
  });
});
