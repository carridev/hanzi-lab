import type { CharacterJson } from 'hanzi-writer';
import { CHARS_FOLDER, STROKES_FOLDER, fileUrl, packCache, packUrl } from './data-files';
import { packIndex } from './packs';
import { charFile, type Char } from './types';

type Pack = Record<string, unknown>;
const MAX_PACKS = 6; // cada paquete de trazos ocupa alrededor de 1 MB
const packs = new Map<string, Promise<Pack>>();

/** Lee el carácter de la descarga completa, si el usuario la hizo. */
async function fromPack(folder: string, char: string): Promise<unknown> {
  if (!('caches' in globalThis)) return undefined;
  const url = packUrl(folder, packIndex(char));
  let pack = packs.get(url);
  if (!pack) {
    const response = await caches.match(url, { cacheName: packCache(folder) }).catch(() => undefined);
    if (!response) return undefined;
    pack = response.json() as Promise<Pack>;
    packs.set(url, pack);
    if (packs.size > MAX_PACKS) packs.delete(packs.keys().next().value!);
  }
  return (await pack)[char.codePointAt(0)!.toString(16)];
}

/** Carga bajo demanda con memoria. Un fallo de red no se recuerda, para poder reintentar. */
function loader<T>(folder: string) {
  const loaded = new Map<string, Promise<T>>();
  const load = async (char: string): Promise<T> => {
    const packed = await fromPack(folder, char);
    if (packed) return packed as T;
    const res = await fetch(fileUrl(folder, charFile(char)));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  };
  return (char: string): Promise<T> => {
    let pending = loaded.get(char);
    if (!pending) {
      pending = load(char);
      pending.catch(() => loaded.delete(char));
      loaded.set(char, pending);
    }
    return pending;
  };
}

export const loadChar = loader<Char>(CHARS_FOLDER);
export const loadStrokes = loader<CharacterJson>(STROKES_FOLDER);
