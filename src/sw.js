/*
 * Service worker de Hanzi Lab. Los valores __ENTRE_GUIONES__ los rellena
 * scripts/service-worker.ts al compilar.
 */
const SHELL_FILES = __SHELL_FILES__;
const DATA_VERSION = __DATA_VERSION__;

const SHELL = 'hanzilab-shell-__SHELL_VERSION__';
const WORDS = `hanzilab-words-${DATA_VERSION}`;
const CHARS = `hanzilab-chars-${DATA_VERSION}`;
const FONT = `hanzilab-font-${DATA_VERSION}`;
const STROKES = 'hanzilab-strokes';
const CURRENT = [SHELL, WORDS, CHARS, STROKES, FONT, `hanzilab-packs-chars-${DATA_VERSION}`, 'hanzilab-packs-strokes'];

const WORDS_FILE = `data/words-${DATA_VERSION}.json`;
const ROOT = self.registration.scope;

async function install() {
  const shell = await caches.open(SHELL);
  await shell.addAll(SHELL_FILES.map((file) => new Request(file, { cache: 'reload' })));
  // El diccionario solo se descarga de nuevo si han cambiado los datos.
  const words = await caches.open(WORDS);
  if (!(await words.match(WORDS_FILE))) await words.add(WORDS_FILE);
}

async function activate() {
  for (const name of await caches.keys()) {
    if (name.startsWith('hanzilab-') && !CURRENT.includes(name)) await caches.delete(name);
  }
  await self.clients.claim();
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone()).catch(() => {}); // sin espacio: se sirve igual
  return response;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));

// La versión nueva espera a que el usuario pulse "Actualizar".
self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(ROOT)) return;
  const path = new URL(request.url).pathname.slice(new URL(ROOT).pathname.length);

  if (path === '' || path === 'index.html') event.respondWith(cacheFirst(new Request('index.html'), SHELL));
  else if (SHELL_FILES.includes(path)) event.respondWith(cacheFirst(request, SHELL));
  else if (path === WORDS_FILE) event.respondWith(cacheFirst(request, WORDS));
  else if (path === `data/font-${DATA_VERSION}.ttf`) event.respondWith(cacheFirst(request, FONT));
  else if (path.startsWith(`data/chars-${DATA_VERSION}/`)) event.respondWith(cacheFirst(request, CHARS));
  else if (path.startsWith('data/strokes/') && path.endsWith('.json')) event.respondWith(cacheFirst(request, STROKES));
});
