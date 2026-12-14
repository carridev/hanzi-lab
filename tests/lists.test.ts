import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { loadUserData, putUserData, removeItem, removeList } from '../src/lib/db';
import {
  FAVORITES, additions, parseBackup, sortEntries, toBackup, toCsv, type Entry, type ListItem, type UserData,
} from '../src/lib/lists';
import { numToMarked } from '../src/lib/pinyin';

const item = (simp: string, pinyinNum: string, addedAt = 1, listId = FAVORITES): ListItem => ({ listId, simp, pinyinNum, addedAt });
const entry = (i: ListItem, hsk?: number, defs = ['x']): Entry => ({
  item: i,
  word: { id: i.addedAt, ...i, pinyin: '', pinyinPlain: '', defs, ...(hsk && { hsk }) },
});

describe('orden de una lista', () => {
  const entries = [entry(item('买', 'mai3', 1), 1), entry(item('妈', 'ma1', 3), 5), entry(item('马', 'ma3', 2)), { item: item('旧', 'jiu4', 4) }];
  const order = (by: 'date' | 'hsk' | 'pinyin') => sortEntries(entries, by).map((e) => e.item.simp).join('');
  it('por fecha, lo último primero', () => expect(order('date')).toBe('旧妈马买'));
  it('por pinyin, las letras antes que el tono', () => expect(order('pinyin')).toBe('旧妈马买'));
  it('por HSK, y al final lo que no tiene nivel', () => expect(order('hsk')).toBe('买妈马旧'));
});

describe('CSV para Anki', () => {
  it('escapa comas y comillas', () => {
    const csv = toCsv([entry(item('好', 'hao3'), 7, ['good, "fine"', 'ok'])], numToMarked).split('\n');
    expect(csv[0]).toBe('#separator:Comma');
    expect(csv[3]).toBe('好,hǎo,"good, ""fine""; ok",,7-9,,');
  });
});

describe('copia de seguridad', () => {
  const data: UserData = {
    lists: [{ id: FAVORITES, name: 'Favoritos', createdAt: 0 }, { id: 'a', name: 'Comida', createdAt: 5 }],
    items: [item('好', 'hao3', 10), item('饭', 'fan4', 20, 'a')],
  };
  const text = toBackup(data, new Date(0));

  it('ida y vuelta', () => expect(parseBackup(text)).toEqual(data));

  it('importar añade lo que falta y no cambia lo que ya hay', () => {
    const current: UserData = { lists: [data.lists[0]!], items: [item('好', 'hao3', 99), item('行', 'hang2', 1)] };
    expect(additions(current, parseBackup(text))).toEqual({ lists: [data.lists[1]], items: [data.items[1]] });
    expect(additions(data, data)).toEqual({ lists: [], items: [] });
  });

  it.each([
    ['texto suelto', 'hola'],
    ['otro JSON', '{"a":1}'],
    ['versión futura', text.replace('"version": 1', '"version": 2')],
    ['palabra de una lista que no existe', text.replace('"listId": "a"', '"listId": "b"')],
    ['campo con otro tipo', text.replace('"addedAt": 20', '"addedAt": "ayer"')],
  ])('rechaza %s', (_, bad) => expect(() => parseBackup(bad)).toThrow(/copia/));
});

describe('base de datos', () => {
  it('crea Favoritos, guarda, quita y borra listas con sus palabras', async () => {
    expect((await loadUserData()).lists.map((l) => l.name)).toEqual(['Favoritos']);
    await putUserData({
      lists: [{ id: 'a', name: 'Comida', createdAt: 1 }],
      items: [item('行', 'xing2'), item('行', 'hang2'), item('饭', 'fan4', 1, 'a')],
    });
    await putUserData({ lists: [], items: [item('行', 'xing2')] }); // repetir no duplica
    expect((await loadUserData()).items).toHaveLength(3);
    await removeItem(item('行', 'hang2'));
    await removeList('a');
    const left = await loadUserData();
    expect(left.lists.map((l) => l.id)).toEqual([FAVORITES]);
    expect(left.items).toEqual([item('行', 'xing2')]);
  });
});
