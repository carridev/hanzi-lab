type Toast = { text: string; action?: { label: string; run: () => void } };

let current = $state<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

export const toast = {
  get current() {
    return current;
  },
  show(text: string, action?: Toast['action']) {
    clearTimeout(timer);
    current = action ? { text, action } : { text };
    timer = setTimeout(toast.hide, action ? 7000 : 3500);
  },
  hide() {
    clearTimeout(timer);
    current = null;
  },
};

/** Ejecuta un guardado y avisa si falla. */
export async function saving<T>(work: Promise<T>): Promise<T | undefined> {
  try {
    return await work;
  } catch {
    toast.show('No se ha podido guardar en este dispositivo.');
    return undefined;
  }
}
