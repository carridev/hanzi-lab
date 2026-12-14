import { loadUserData, putUserData, removeItem, removeList } from './db';
import { FAVORITES, additions, itemKey, wordKey, type List, type ListItem, type UserData, type WordRef } from './lists';

const state = $state<{ lists: List[]; items: ListItem[]; status: 'loading' | 'ready' | 'error' }>({
  lists: [],
  items: [],
  status: 'loading',
});

// Con la app abierta en dos ventanas, los cambios de una llegan a la otra.
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('hanzilab-lists') : null;

async function reload() {
  try {
    const data = await loadUserData();
    state.lists = data.lists.sort((a, b) => a.createdAt - b.createdAt);
    state.items = data.items;
    state.status = 'ready';
  } catch (error) {
    console.error('No se pudieron leer las listas', error);
    state.status = 'error';
  }
}
channel?.addEventListener('message', () => void reload());
void reload();

/** Primero se escribe en disco y después se actualiza la pantalla, para no mostrar algo sin guardar. */
async function commit(write: Promise<void>) {
  try {
    await write;
  } catch (error) {
    console.error('No se pudo guardar', error);
    state.status = 'error';
    throw error;
  }
  await reload();
  channel?.postMessage('changed');
}

/** Palabra → listas que la contienen. */
const membership = $derived.by(() => {
  const map = new Map<string, Set<string>>();
  for (const item of state.items) {
    const key = wordKey(item);
    const set = map.get(key);
    if (set) set.add(item.listId);
    else map.set(key, new Set([item.listId]));
  }
  return map;
});

const snapshot = (): UserData => ({ lists: $state.snapshot(state.lists), items: $state.snapshot(state.items) });

export const lists = {
  get all() {
    return state.lists;
  },
  get status() {
    return state.status;
  },
  get total() {
    return state.items.length;
  },
  get: (id: string) => state.lists.find((l) => l.id === id),
  itemsOf: (id: string) => state.items.filter((i) => i.listId === id),
  has: (listId: string, word: WordRef) => membership.get(wordKey(word))?.has(listId) ?? false,
  /** En cuántas listas está. */
  countFor: (word: WordRef) => membership.get(wordKey(word))?.size ?? 0,
  snapshot,

  async create(name: string): Promise<string> {
    const list = { id: crypto.randomUUID(), name: name.trim(), createdAt: Date.now() };
    await commit(putUserData({ lists: [list], items: [] }));
    return list.id;
  },
  async rename(id: string, name: string) {
    const list = lists.get(id);
    if (list) await commit(putUserData({ lists: [{ ...$state.snapshot(list), name: name.trim() }], items: [] }));
  },
  async remove(id: string) {
    if (id !== FAVORITES) await commit(removeList(id));
  },
  async toggle(listId: string, { simp, pinyinNum }: WordRef) {
    const item = { listId, simp, pinyinNum, addedAt: Date.now() };
    const exists = lists.has(listId, item);
    await commit(exists ? removeItem(item) : putUserData({ lists: [], items: [item] }));
    if (!exists) void navigator.storage?.persist?.(); // pedir al navegador que no borre las listas
  },
  /** Devuelve una palabra quitada a su sitio, con su fecha original. */
  restore: (item: ListItem) => commit(putUserData({ lists: [], items: [item] })),
  async importBackup(backup: UserData) {
    const added = additions(snapshot(), backup);
    if (added.lists.length || added.items.length) await commit(putUserData(added));
    return { lists: added.lists.length, items: added.items.length };
  },
};

export { FAVORITES, itemKey };
