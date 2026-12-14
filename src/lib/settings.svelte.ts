import { DEFAULT_TONE_COLORS, type ToneColors } from './pinyin';
import { load, save } from './storage';

export type Settings = {
  theme: 'auto' | 'light' | 'dark';
  toneColors: ToneColors;
  showSpanish: boolean;
  /** Velocidad normal del audio; la lenta, en slowRate (voices.ts). */
  rate: number;
  /** voiceURI elegida; null = la mejor disponible. */
  voice: string | null;
  /** Práctica de trazos. */
  practiceOutline: boolean;
  practiceGrid: boolean;
  /** Fallos en un trazo antes de mostrarlo; 0 = nunca. */
  practiceHintAfter: number;
  /** Flashcards. */
  newPerDay: number;
  /** Escribir la respuesta a mano cuando no se ve el hanzi. */
  studyWrite: boolean;
  /** Hoja de caligrafía: lado de la casilla en mm, casillas para calcar y filas. */
  sheetCell: number;
  sheetTraced: number;
  sheetRows: number;
};

const defaults: Settings = {
  theme: 'auto',
  toneColors: [...DEFAULT_TONE_COLORS],
  showSpanish: true,
  rate: 0.9,
  voice: null,
  practiceOutline: true,
  practiceGrid: true,
  practiceHintAfter: 3,
  newPerDay: 10,
  studyWrite: true,
  sheetCell: 18,
  sheetTraced: 3,
  sheetRows: 1,
};

const KEY = 'hanzilab:settings';
export const settings = $state<Settings>({ ...defaults, ...load<Partial<Settings>>(KEY, {}) });

export const resetToneColors = () => {
  settings.toneColors = [...DEFAULT_TONE_COLORS];
};

$effect.root(() => {
  $effect(() => save(KEY, $state.snapshot(settings)));
  $effect(() => {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
    settings.toneColors.forEach((color, i) => root.style.setProperty(`--tone-base-${i + 1}`, color));
  });
});
