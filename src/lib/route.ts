export type Route =
  | { name: 'search' }
  | { name: 'word'; simp: string; pinyinNum?: string }
  | { name: 'char'; char: string }
  | { name: 'lists'; id?: string }
  | { name: 'settings' }
  | { name: 'credits' };

/** "#/w/你好", "#/w/行/hang2", "#/c/好", "#/listas/{id}", "#/ajustes", "#/creditos". Lo desconocido lleva al buscador. */
export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#?\/?/, '').split('/').map(decodeURIComponent);
  } catch {
    return { name: 'search' }; // secuencia % mal formada
  }
  const [section, value, reading] = parts;
  if (section === 'w' && value) {
    return reading ? { name: 'word', simp: value, pinyinNum: reading.replace(/_/g, ' ') } : { name: 'word', simp: value };
  }
  if (section === 'c' && value) return { name: 'char', char: [...value][0]! };
  if (section === 'listas') return value ? { name: 'lists', id: value } : { name: 'lists' };
  if (section === 'ajustes') return { name: 'settings' };
  if (section === 'creditos') return { name: 'credits' };
  return { name: 'search' };
}

/** La lectura solo se incluye cuando hace falta distinguirla: "#/w/行/hang2". */
export const wordHref = (simp: string, pinyinNum?: string) =>
  `#/w/${encodeURIComponent(simp)}${pinyinNum ? `/${encodeURIComponent(pinyinNum.replace(/ /g, '_'))}` : ''}`;

export const listHref = (id: string) => `#/listas/${encodeURIComponent(id)}`;

export const charHref = (char: string) => `#/c/${encodeURIComponent(char)}`;
