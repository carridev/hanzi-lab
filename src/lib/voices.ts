type VoiceInfo = Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'voiceURI' | 'localService'>;

/** Mandarín continental. Excluye el cantonés (zh-HK) y el mandarín de Taiwán (zh-TW). */
export const isMandarin = (v: VoiceInfo) => /^(zh|cmn)([-_]Hans)?[-_]CN/i.test(v.lang);

// macOS e iOS incluyen voces "de personaje" en todos los idiomas, peores para aprender.
const NOVELTY = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|abuel[oa])\b/i;

const score = (v: VoiceInfo) =>
  (NOVELTY.test(v.name) ? 0 : 4) +
  (/premium|enhanced|mejorada|siri/i.test(`${v.name} ${v.voiceURI}`) ? 2 : 0) +
  (v.localService ? 1 : 0); // las locales funcionan sin conexión

/** Voces de mandarín, de mejor a peor. */
export const mandarinVoices = <T extends VoiceInfo>(voices: T[]): T[] =>
  voices.filter(isMandarin).sort((a, b) => score(b) - score(a));

/**
 * Velocidad para «Lento». Las voces de Apple comprimen la escala: a la mitad, Tingting solo
 * alarga un 20 % y apenas se nota; con el mínimo, un 55 %. Las demás se frenarían demasiado.
 */
export const slowRate = (rate: number, appleVoice: boolean) => (appleVoice ? 0.1 : rate / 2);
