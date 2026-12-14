import { ALL_PACKS, packCache } from './data-files';
import { load, save } from './storage';

const KEY = 'hanzilab:offline'; // el usuario pidió tenerlo todo descargado
const PARALLEL = 4;
const total = ALL_PACKS.length;
const supported = 'caches' in globalThis;

const state = $state<{ done: number; status: 'checking' | 'idle' | 'downloading' | 'error' }>({
  done: 0,
  status: supported ? 'checking' : 'idle',
});

const isCached = async (p: (typeof ALL_PACKS)[number]) =>
  !!(await caches.match(p.url, { cacheName: packCache(p.folder) }));

async function missing() {
  const cached = await Promise.all(ALL_PACKS.map(isCached));
  state.done = cached.filter(Boolean).length;
  return ALL_PACKS.filter((_, i) => !cached[i]);
}

async function download() {
  if (!supported || state.status === 'downloading') return;
  state.status = 'downloading';
  save(KEY, true);
  try {
    void navigator.storage?.persist?.(); // pedir al navegador que no borre los datos
    const queue = await missing(); // retoma donde se quedó
    const worker = async () => {
      for (let pack = queue.shift(); pack; pack = queue.shift()) {
        const res = await fetch(pack.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await (await caches.open(packCache(pack.folder))).put(pack.url, res);
        state.done++;
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    state.status = 'idle';
  } catch (error) {
    console.error('Descarga incompleta', error);
    state.status = 'error';
  }
}

if (supported) {
  missing()
    .then((left) => {
      state.status = 'idle';
      // Tras actualizar los datos, las fichas descargadas se renuevan solas.
      if (left.length && load(KEY, false) && navigator.onLine) void download();
    })
    .catch(() => {
      state.status = 'idle';
    });
}

export const offline = {
  supported,
  total,
  get done() {
    return state.done;
  },
  get status() {
    return state.status;
  },
  get complete() {
    return state.done === total;
  },
  download,
};
