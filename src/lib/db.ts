import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Backup } from './backup';
import { FAVORITES, wordKey, type List, type ListItem } from './lists';
import { cardKey, type CardRef, type DayLog, type Progress } from './srs';

interface Schema extends DBSchema {
  lists: { key: string; value: List };
  items: { key: [string, string]; value: ListItem & { word: string }; indexes: { list: string } };
  cards: { key: string; value: Progress & { key: string } };
  days: { key: string; value: DayLog };
}

const DB_NAME = 'hanzilab';
/** Otra ventana con la versión anterior abierta impide actualizar la base de datos. */
export const upgrade = { onblocked: () => {} };

let connection: Promise<IDBPDatabase<Schema>> | undefined;

const db = () =>
  (connection ??= openDB<Schema>(DB_NAME, 2, {
    upgrade(database, from) {
      if (from < 1) {
        database.createObjectStore('lists', { keyPath: 'id' });
        database.createObjectStore('items', { keyPath: ['listId', 'word'] }).createIndex('list', 'listId');
      }
      if (from < 2) {
        database.createObjectStore('cards', { keyPath: 'key' });
        database.createObjectStore('days', { keyPath: 'day' });
      }
    },
    blocked: () => upgrade.onblocked(),
    blocking(_current, _next, event) {
      (event.target as IDBDatabase).close(); // deja paso a una versión más nueva
      connection = undefined;
    },
    terminated() {
      connection = undefined; // iOS puede cerrar la base de datos en segundo plano
    },
  }).catch((error) => {
    connection = undefined;
    throw error;
  }));

const ALL = ['lists', 'items', 'cards', 'days'] as const;
const toRow = (item: ListItem) => ({ ...item, word: wordKey(item) });

/** Todos los datos del usuario. Crea "Favoritos" la primera vez. */
export async function loadUserData(): Promise<Backup> {
  const tx = (await db()).transaction(ALL, 'readwrite');
  const lists = await tx.objectStore('lists').getAll();
  if (!lists.some((l) => l.id === FAVORITES)) {
    const favorites = { id: FAVORITES, name: 'Favoritos', createdAt: 0 };
    await tx.objectStore('lists').put(favorites);
    lists.push(favorites);
  }
  const rows = await tx.objectStore('items').getAll();
  const cards = await tx.objectStore('cards').getAll();
  const days = await tx.objectStore('days').getAll();
  await tx.done;
  return {
    lists,
    items: rows.map(({ word: _, ...item }) => item),
    cards: cards.map(({ key: _, ...card }) => card),
    days,
  };
}

/** Guarda todo en una sola transacción: o entra todo o no entra nada. */
export async function putUserData({ lists = [], items = [], cards = [], days = [] }: Partial<Backup>): Promise<void> {
  const tx = (await db()).transaction(ALL, 'readwrite');
  await Promise.all([
    ...lists.map((l) => tx.objectStore('lists').put(l)),
    ...items.map((i) => tx.objectStore('items').put(toRow(i))),
    ...cards.map((c) => tx.objectStore('cards').put({ ...c, key: cardKey(c) })),
    ...days.map((d) => tx.objectStore('days').put(d)),
    tx.done,
  ]);
}

export async function removeItem(item: ListItem): Promise<void> {
  await (await db()).delete('items', [item.listId, wordKey(item)]);
}

export async function removeList(id: string): Promise<void> {
  const tx = (await db()).transaction(['lists', 'items'], 'readwrite');
  const keys = await tx.objectStore('items').index('list').getAllKeys(id);
  await Promise.all([tx.objectStore('lists').delete(id), ...keys.map((k) => tx.objectStore('items').delete(k)), tx.done]);
}

/** Deshace el estreno de una tarjeta: la borra y deja el día como estaba. */
export async function removeCard(card: CardRef, day: DayLog): Promise<void> {
  const tx = (await db()).transaction(['cards', 'days'], 'readwrite');
  await Promise.all([tx.objectStore('cards').delete(cardKey(card)), tx.objectStore('days').put(day), tx.done]);
}
