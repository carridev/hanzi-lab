import { settings } from './settings.svelte';
import { mandarinVoices, slowRate } from './voices';

const synth: SpeechSynthesis | undefined = globalThis.speechSynthesis;
// En Mac, iPhone y iPad las voces locales son las del sistema.
const isApple = /Mac|iPhone|iPad/.test(globalThis.navigator?.userAgent ?? '');
const state = $state<{ voices: SpeechSynthesisVoice[]; checked: boolean; speaking: string | null }>({
  voices: [],
  checked: !synth,
  speaking: null,
});

function refresh() {
  if (!synth) return;
  const all = synth.getVoices();
  state.voices = mandarinVoices(all);
  if (all.length) state.checked = true;
}

refresh();
if (synth) {
  // Las voces llegan de forma asíncrona y Safari no siempre avisa.
  synth.onvoiceschanged = refresh;
  setTimeout(refresh, 500);
  setTimeout(() => {
    refresh();
    state.checked = true;
  }, 2000);
}

let current: SpeechSynthesisUtterance | null = null; // la referencia evita que el recolector corte el audio

export const speech = {
  get voices() {
    return state.voices;
  },
  /** true cuando ya se sabe con seguridad que no hay voz china. */
  get missing() {
    return state.checked && state.voices.length === 0;
  },
  /** Identificador de lo que está sonando. */
  get speaking() {
    return state.speaking;
  },
  speak(text: string, options: { slow?: boolean } = {}) {
    if (!synth) return;
    refresh();
    const voice = state.voices.find((v) => v.voiceURI === settings.voice) ?? state.voices[0];
    if (!voice) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = options.slow ? slowRate(settings.rate, isApple && voice.localService) : settings.rate;
    const id = `${text}:${options.slow ? 'slow' : 'normal'}`;
    utterance.onend = utterance.onerror = () => {
      if (current === utterance) state.speaking = null;
    };
    current = utterance;
    state.speaking = id;
    synth.speak(utterance);
  },
};
