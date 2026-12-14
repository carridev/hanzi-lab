/**
 * Convierte los punteros del navegador en trazos, uno cada vez. Con el Apple
 * Pencil la palma suele tocar la pantalla: no debe empezar ni cortar un trazo.
 */
export type PenEvent = { id: number; type: string; x: number; y: number; time: number };
export type Point = { x: number; y: number };
export type StrokeSink = {
  start: (p: Point) => void;
  move: (p: Point) => void;
  end: () => void;
  /** El trazo no era del usuario (palma, gesto del sistema): no cuenta. */
  discard: () => void;
};

/** Tras usar el Pencil, los dedos se ignoran durante este tiempo. */
export const PEN_PRIORITY_MS = 20_000;
/** Un dedo tiene que moverse esto (px) para dibujar; una palma apoyada apenas se mueve. */
export const TOUCH_SLOP = 6;

const sharedClock = { lastPen: -Infinity }; // se conserva de un carácter a otro

export class StrokeInput {
  #active: { id: number; type: string; origin: Point; started: boolean } | null = null;

  constructor(
    private readonly sink: StrokeSink,
    private readonly clock = sharedClock,
  ) {}

  get drawing() {
    return this.#active?.started ?? false;
  }

  /** true si este puntero va a dibujar. */
  down({ id, type, x, y, time }: PenEvent): boolean {
    const isTouch = type === 'touch';
    if (type === 'pen') this.clock.lastPen = time;
    if (isTouch && time - this.clock.lastPen < PEN_PRIORITY_MS) return false;
    if (this.#active) {
      if (type !== 'pen' || this.#active.type !== 'touch') return false;
      if (this.#active.started) this.sink.discard(); // era la palma: manda el Pencil
    }
    this.#active = { id, type, origin: { x, y }, started: !isTouch };
    if (!isTouch) this.sink.start({ x, y });
    return true;
  }

  move({ id, type, x, y, time }: PenEvent) {
    const active = this.#active;
    if (active?.id !== id) return;
    if (type === 'pen') this.clock.lastPen = time;
    if (!active.started) {
      if (Math.hypot(x - active.origin.x, y - active.origin.y) < TOUCH_SLOP) return;
      active.started = true;
      this.sink.start(active.origin);
    }
    this.sink.move({ x, y });
  }

  up(id: number) {
    this.#finish(id, 'end');
  }

  cancel(id: number) {
    this.#finish(id, 'discard');
  }

  #finish(id: number, how: 'end' | 'discard') {
    if (this.#active?.id !== id) return;
    const { started } = this.#active;
    this.#active = null;
    if (started) this.sink[how]();
  }
}
