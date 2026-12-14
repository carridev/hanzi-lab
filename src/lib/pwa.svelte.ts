const state = $state({ updateReady: false });
let waiting: ServiceWorker | null = null;
let reloading = false;

function offerUpdate(worker: ServiceWorker) {
  waiting = worker;
  state.updateReady = true;
}

async function register() {
  const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      // Sin controlador es la primera instalación, no una actualización.
      if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
    });
  });
  // Instalada, la app puede pasar días abierta: comprobar al volver a ella.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  register().catch((error) => console.error('Sin modo sin conexión', error));
}

export const pwa = {
  get updateReady() {
    return state.updateReady;
  },
  update() {
    if (!waiting || reloading) return;
    reloading = true;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    waiting.postMessage('activate');
  },
  /** true si se abrió desde la pantalla de inicio o el Dock. */
  installed:
    matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
};
