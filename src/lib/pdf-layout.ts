/** Parte un texto en líneas: por palabras en alfabeto latino y por caracteres en chino. */
export function wrap(text: string, width: number, measure: (s: string) => number, maxLines = Infinity): string[] {
  const lines: string[] = [];
  let line = '';
  const pieces = text.match(/[\p{Script=Han}，。；、（）]|[^\s\p{Script=Han}，。；、（）]+|\s+/gu) ?? [];
  const push = () => {
    if (line.trim()) lines.push(line.trim());
    line = '';
  };
  for (const piece of pieces) {
    if (measure((line + piece).trimEnd()) <= width) {
      line += piece;
      continue;
    }
    push();
    if (/^\s+$/.test(piece)) continue;
    // Una pieza más ancha que la columna se corta por donde haga falta.
    for (const c of piece) {
      if (line && measure(line + c) > width) push();
      line += c;
    }
  }
  push();
  if (lines.length <= maxLines) return lines;
  let last = lines[maxLines - 1]!;
  while (last && measure(`${last}…`) > width) last = [...last].slice(0, -1).join('');
  return [...lines.slice(0, maxLines - 1), `${last.trimEnd()}…`];
}

export const mm = (n: number) => (n * 72) / 25.4;

/** Páginas de una hoja de caligrafía, a ojo: la cabecera y los trazos de cada carácter ocupan unos 24 mm. */
export const estimatePages = (chars: number, cellMm: number, rows: number) =>
  Math.ceil(chars / Math.max(1, Math.floor(265 / (24 + cellMm * rows))));
