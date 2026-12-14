import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { additions, parseBackup, toBackup, type Backup } from '../src/lib/backup';
import { loadUserData, putUserData, removeCard, removeItem, removeList } from '../src/lib/db';
import { FAVORITES, sortEntries, toCsv, type Entry, type ListItem } from '../src/lib/lists';
import { numToMarked } from '../src/lib/pinyin';
import type { Progress } from '../src/lib/srs';

const item = (simp: string, pinyinNum: string, addedAt = 1, listId = FAVORITES): ListItem => ({ listId, simp, pinyinNum, addedAt });
const entry = (i: ListItem, hsk?: number, defs = ['x']): Entry => ({
  item: i,
  word: { id: i.addedAt, ...i, pinyin: '', pinyinPlain: '', defs, ...(hsk && { hsk }) },
});

const card = (simp: string, lastReview: number): Progress => ({
  simp, pinyinNum: 'x1', type: 'recognition', due: 9, stability: 1, difficulty: 5,
  scheduledDays: 1, learningSteps: 0, reps: 1, lapses: 0, state: 2, lastReview,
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
  const data: Backup = {
    lists: [{ id: FAVORITES, name: 'Favoritos', createdAt: 0 }, { id: 'a', name: 'Comida', createdAt: 5, cards: ['production', 'pinyin'] }],
    items: [item('好', 'hao3', 10), item('饭', 'fan4', 20, 'a')],
    cards: [card('好', 50), card('饭', 60)],
    days: [{ day: '2026-12-13', reviews: 5, fresh: 2 }, { day: '2026-12-14', reviews: 3, fresh: 1 }],
  };
  const text = toBackup(data, new Date(0));

  it('ida y vuelta', () => expect(parseBackup(text)).toEqual(data));

  it('importar añade lo que falta y no cambia lo que ya hay', () => {
    const current: Backup = {
      lists: [data.lists[0]!], items: [item('好', 'hao3', 99), item('行', 'hang2', 1)], cards: [], days: [],
    };
    expect(additions(current, parseBackup(text))).toMatchObject({ lists: [data.lists[1]], items: [data.items[1]] });
    expect(additions(data, data)).toEqual({ lists: [], items: [], cards: [], days: [] });
  });

  it('del progreso queda lo más reciente', () => {
    const current: Backup = { ...data, cards: [card('好', 70), card('饭', 10)], days: [{ day: '2026-12-14', reviews: 1, fresh: 4 }] };
    const added = additions(current, parseBackup(text));
    expect(added.cards).toEqual([card('饭', 60)]);
    expect(added.days).toEqual([data.days[0], { day: '2026-12-14', reviews: 3, fresh: 4 }]);
  });

  it('acepta las copias de la versión 1, sin progreso', () => {
    const { lists, items } = data;
    const old = JSON.stringify({ app: 'hanzi-lab', version: 1, lists, items });
    expect(parseBackup(old)).toEqual({ lists, items, cards: [], days: [] });
  });

  it.each([
    ['texto suelto', 'hola'],
    ['otro JSON', '{"a":1}'],
    ['versión futura', text.replace('"version": 2', '"version": 3')],
    ['palabra de una lista que no existe', text.replace('"listId": "a"', '"listId": "b"')],
    ['campo con otro tipo', text.replace('"addedAt": 20', '"addedAt": "ayer"')],
    ['tarjeta con un estado imposible', text.replace('"state": 2', '"state": 7')],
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

  it('guarda el progreso y deshace un estreno', async () => {
    const day = { day: '2026-12-14', reviews: 1, fresh: 1 };
    await putUserData({ cards: [card('好', 1)], days: [day] });
    expect(await loadUserData()).toMatchObject({ cards: [card('好', 1)], days: [day] });
    await removeCard(card('好', 1), { ...day, reviews: 0, fresh: 0 });
    expect(await loadUserData()).toMatchObject({ cards: [], days: [{ reviews: 0 }] });
  });
});

describe('actualización de la base de datos', () => {
  it('conserva las listas creadas con la versión 1', async () => {
    const { openDB, deleteDB } = await import('idb');
    vi.resetModules(); // conexión nueva
    const NAME = 'hanzilab';
    (await openDB(NAME)).close();
    void deleteDB(NAME);
    const old = await openDB(NAME, 1, {
      upgrade(db) {
        db.createObjectStore('lists', { keyPath: 'id' });
        db.createObjectStore('items', { keyPath: ['listId', 'word'] }).createIndex('list', 'listId');
      },
    });
    await old.put('lists', { id: 'v', name: 'Vieja', createdAt: 1 });
    await old.put('items', { ...item('好', 'hao3', 1, 'v'), word: '好 hao3' });
    old.close();
    const fresh = await import('../src/lib/db');
    const data = await fresh.loadUserData();
    expect(data.lists.map((l) => l.name)).toContain('Vieja');
    expect(data.items).toEqual([item('好', 'hao3', 1, 'v')]);
    expect(data.cards).toEqual([]);
  });
});
