export const isHanzi = (c: string) => /\p{Script=Han}/u.test(c);
export const hanziOf = (text: string) => [...text].filter(isHanzi);

/** Lo ocurrido en cada trazo de un carácter. */
export type StrokeResult = { mistakes: number; hint: boolean };

export const totalMistakes = (strokes: StrokeResult[]) => strokes.reduce((sum, s) => sum + s.mistakes, 0);

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const mistakesLabel = (n: number) => (n ? count(n, 'fallo', 'fallos') : 'Sin fallos');

/** Solo los trazos con algo que repasar: "Trazo 2: 3 fallos, con pista". */
export const strokeNotes = (strokes: StrokeResult[]) =>
  strokes.flatMap(({ mistakes, hint }, i) => {
    const notes = [...(mistakes ? [mistakesLabel(mistakes)] : []), ...(hint ? ['con pista'] : [])];
    return notes.length ? [{ stroke: i + 1, text: `Trazo ${i + 1}: ${notes.join(', ')}` }] : [];
  });
