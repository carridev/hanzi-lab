import { CARD_TYPES, type CardType } from './srs';

export type Route =
  | { name: 'search' }
  | { name: 'word'; simp: string; pinyinNum?: string }
  | { name: 'char'; char: string }
  | { name: 'practice'; simp: string; pinyinNum?: string }
  | { name: 'practice-list'; id: string }
  | { name: 'lists'; id?: string }
  /** Con `deck` ('todo' o el id de una lista), una sesión de estudio. */
  | { name: 'study'; deck?: string }
  /** Un solo tipo de ejercicio con una lista, fuera de los repasos. */
  | { name: 'drill'; id: string; type: CardType }
  | { name: 'settings' }
  | { name: 'credits' };

const readingOf = (part: string | undefined) => (part ? { pinyinNum: part.replace(/_/g, ' ') } : {});
const wordPath = (simp: string, pinyinNum?: string) =>
  `${encodeURIComponent(simp)}${pinyinNum ? `/${encodeURIComponent(pinyinNum.replace(/ /g, '_'))}` : ''}`;

/** "#/w/你好", "#/w/行/hang2", "#/c/好", "#/practicar/好", "#/practicar-lista/{id}", "#/listas/{id}", "#/estudiar/{mazo}", "#/estudiar/{id}/{tipo}", "#/ajustes", "#/creditos". Lo desconocido lleva al buscador. */
export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#?\/?/, '').split('/').map(decodeURIComponent);
  } catch {
    return { name: 'search' }; // secuencia % mal formada
  }
  const [section, value, reading] = parts;
  if (section === 'w' && value) {
    return { name: 'word', simp: value, ...readingOf(reading) };
  }
  if (section === 'practicar' && value) return { name: 'practice', simp: value, ...readingOf(reading) };
  if (section === 'practicar-lista' && value) return { name: 'practice-list', id: value };
  if (section === 'c' && value) return { name: 'char', char: [...value][0]! };
  if (section === 'listas') return value ? { name: 'lists', id: value } : { name: 'lists' };
  const type = CARD_TYPES.find((t) => t === reading);
  if (section === 'estudiar' && value && type) return { name: 'drill', id: value, type };
  if (section === 'estudiar') return value ? { name: 'study', deck: value } : { name: 'study' };
  if (section === 'ajustes') return { name: 'settings' };
  if (section === 'creditos') return { name: 'credits' };
  return { name: 'search' };
}

/** La lectura solo se incluye cuando hace falta distinguirla: "#/w/行/hang2". */
export const wordHref = (simp: string, pinyinNum?: string) => `#/w/${wordPath(simp, pinyinNum)}`;

export const practiceHref = (simp: string, pinyinNum?: string) => `#/practicar/${wordPath(simp, pinyinNum)}`;
export const practiceListHref = (id: string) => `#/practicar-lista/${encodeURIComponent(id)}`;

export const studyHref = (deck: string) => `#/estudiar/${encodeURIComponent(deck)}`;
export const drillHref = (id: string, type: CardType) => `${studyHref(id)}/${type}`;
export const listHref = (id: string) => `#/listas/${encodeURIComponent(id)}`;

export const charHref = (char: string) => `#/c/${encodeURIComponent(char)}`;
