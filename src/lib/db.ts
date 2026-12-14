import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { FAVORITES, wordKey, type List, type ListItem, type UserData } from './lists';

interface Schema extends DBSchema {
  lists: { key: string; value: List };
  items: { key: [string, string]; value: ListItem & { word: string }; indexes: { list: string } };
}

const DB_NAME = 'hanzilab';
let connection: Promise<IDBPDatabase<Schema>> | undefined;

const db = () =>
  (connection ??= openDB<Schema>(DB_NAME, 1, {
    upgrade(database) {
      database.createObjectStore('lists', { keyPath: 'id' });
      database.createObjectStore('items', { keyPath: ['listId', 'word'] }).createIndex('list', 'listId');
    },
    terminated() {
      connection = undefined; // iOS puede cerrar la base de datos en segundo plano
    },
  }).catch((error) => {
    connection = undefined;
    throw error;
  }));

const toRow = (item: ListItem) => ({ ...item, word: wordKey(item) });

/** Todos los datos del usuario. Crea "Favoritos" la primera vez. */
export async function loadUserData(): Promise<UserData> {
  const tx = (await db()).transaction(['lists', 'items'], 'readwrite');
  const lists = await tx.objectStore('lists').getAll();
  if (!lists.some((l) => l.id === FAVORITES)) {
    const favorites = { id: FAVORITES, name: 'Favoritos', createdAt: 0 };
    await tx.objectStore('lists').put(favorites);
    lists.push(favorites);
  }
  const rows = await tx.objectStore('items').getAll();
  await tx.done;
  return { lists, items: rows.map(({ word: _, ...item }) => item) };
}

/** Guarda listas y palabras en una sola transacción: o entra todo o no entra nada. */
export async function putUserData({ lists, items }: UserData): Promise<void> {
  const tx = (await db()).transaction(['lists', 'items'], 'readwrite');
  await Promise.all([
    ...lists.map((l) => tx.objectStore('lists').put(l)),
    ...items.map((i) => tx.objectStore('items').put(toRow(i))),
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
