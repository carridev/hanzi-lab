import { load, save } from './storage';

const KEY = 'hanzilab:recent';
const MAX = 12;
let items = $state<string[]>(load<string[]>(KEY, []));

const set = (next: string[]) => {
  items = next;
  save(KEY, next);
};

/** Búsquedas recientes. Se guardan al abrir un resultado, no en cada pulsación. */
export const recent = {
  get items() {
    return items;
  },
  add(query: string) {
    const q = query.trim();
    if (q) set([q, ...items.filter((i) => i !== q)].slice(0, MAX));
  },
  clear: () => set([]),
};
