import { additions, type Backup } from './backup';
import { loadUserData, putUserData, removeCard, removeItem, removeList, upgrade } from './db';
import { FAVORITES, itemKey, wordKey, type List, type ListItem, type WordRef } from './lists';
import { dictionary } from './dictionary.svelte';
import { parsePreset, presetName } from './presets';
import { cardKey, type CardRef, type CardType, type DayLog, type Progress } from './srs';
import { toast } from './toast.svelte';

const state = $state<{ lists: List[]; items: ListItem[]; status: 'loading' | 'ready' | 'error' }>({
  lists: [],
  items: [],
  status: 'loading',
});

// El progreso no necesita ser reactivo por dentro: se sustituye entero en cada cambio.
let progress = $state.raw({ cards: new Map<string, Progress>(), days: new Map<string, DayLog>() });

upgrade.onblocked = () => toast.show('Cierra las otras ventanas de Hanzi Lab para terminar de actualizar.');

// Con la app abierta en dos ventanas, los cambios de una llegan a la otra.
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('hanzilab-lists') : null;

async function reload() {
  try {
    const data = await loadUserData();
    state.lists = data.lists.sort((a, b) => a.createdAt - b.createdAt);
    state.items = data.items;
    progress = {
      cards: new Map(data.cards.map((c) => [cardKey(c), c])),
      days: new Map(data.days.map((d) => [d.day, d])),
    };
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

// randomUUID solo existe con HTTPS; al probar por la red local desde el iPad no lo hay.
const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const snapshot = (): Backup => ({
  lists: $state.snapshot(state.lists),
  items: $state.snapshot(state.items),
  cards: [...progress.cards.values()],
  days: [...progress.days.values()],
});

const saved = (id: string) => state.lists.find((l) => l.id === id);

export const lists = {
  /** Las del usuario: las suyas y las predefinidas que haya añadido. */
  get all() {
    return state.lists;
  },
  /** Solo aquellas en las que se pueden guardar palabras. */
  get own() {
    return state.lists.filter((l) => !parsePreset(l.id));
  },
  get status() {
    return state.status;
  },
  get total() {
    return state.items.length;
  },
  isSaved: (id: string) => !!saved(id),
  get(id: string): List | undefined {
    const preset = parsePreset(id);
    return saved(id) ?? (preset && { id, name: presetName(preset), createdAt: 0 });
  },
  itemsOf: (id: string): ListItem[] =>
    parsePreset(id) ? (dictionary.presets.get(id) ?? []) : state.items.filter((i) => i.listId === id),
  has: (listId: string, word: WordRef) => membership.get(wordKey(word))?.has(listId) ?? false,
  /** En cuántas listas está. */
  countFor: (word: WordRef) => membership.get(wordKey(word))?.size ?? 0,
  snapshot,

  async create(name: string): Promise<string> {
    const list = { id: newId(), name: name.trim(), createdAt: Date.now() };
    await commit(putUserData({ lists: [list] }));
    return list.id;
  },
  /** Añade una lista predefinida a las del usuario, para estudiarla a diario. */
  async follow(id: string) {
    const list = lists.get(id);
    if (list && !saved(id)) await commit(putUserData({ lists: [{ ...list, createdAt: Date.now() }] }));
  },
  async rename(id: string, name: string) {
    const list = lists.get(id);
    if (list) await commit(putUserData({ lists: [{ ...$state.snapshot(list), name: name.trim() }] }));
  },
  async setCards(id: string, cards: CardType[]) {
    const list = lists.get(id);
    if (list) await commit(putUserData({ lists: [{ ...$state.snapshot(list), cards }] }));
  },
  async remove(id: string) {
    if (id !== FAVORITES) await commit(removeList(id));
  },
  async toggle(listId: string, { simp, pinyinNum }: WordRef) {
    const item = { listId, simp, pinyinNum, addedAt: Date.now() };
    const exists = lists.has(listId, item);
    await commit(exists ? removeItem(item) : putUserData({ items: [item] }));
    if (!exists) void navigator.storage?.persist?.(); // pedir al navegador que no borre las listas
  },
  /** Devuelve una palabra quitada a su sitio, con su fecha original. */
  restore: (item: ListItem) => commit(putUserData({ items: [item] })),
  get progress() {
    return progress;
  },
  saveReview: (card: Progress, day: DayLog) => commit(putUserData({ cards: [card], days: [day] })),
  /** Vuelve al estado anterior a un repaso; sin `before`, la tarjeta era nueva. */
  undoReview: (card: CardRef, before: Progress | undefined, day: DayLog) =>
    commit(before ? putUserData({ cards: [before], days: [day] }) : removeCard(card, day)),
  async importBackup(backup: Backup) {
    const added = additions(snapshot(), backup);
    if (Object.values(added).some((rows) => rows.length)) await commit(putUserData(added));
    return { lists: added.lists.length, items: added.items.length, cards: added.cards.length };
  },
};

export { FAVORITES, itemKey };
