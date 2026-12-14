import { DEFAULT_TONE_COLORS, type ToneColors } from './pinyin';
import { load, save } from './storage';

export type Settings = {
  theme: 'auto' | 'light' | 'dark';
  toneColors: ToneColors;
  showSpanish: boolean;
  /** Velocidad normal del audio; la lenta es la mitad. */
  rate: number;
  /** voiceURI elegida; null = la mejor disponible. */
  voice: string | null;
};

const defaults: Settings = {
  theme: 'auto',
  toneColors: [...DEFAULT_TONE_COLORS],
  showSpanish: true,
  rate: 0.9,
  voice: null,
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
