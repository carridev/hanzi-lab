export type Word = {
  /**
   * Posición en words.json, que está ordenado por HSK > frecuencia > longitud.
   * CAMBIA al regenerar los datos: los datos del usuario (listas, progreso)
   * deben guardar `simp` + `pinyinNum`, nunca el id.
   */
  id: number;
  simp: string;
  /** Solo si difiere de `simp`. Varias formas separadas por "/": "面/麵". */
  trad?: string;
  pinyin: string; // "nǐ hǎo"
  pinyinNum: string; // "ni3 hao3"
  pinyinPlain: string; // "nihao" (la ü se guarda como "v")
  defs: string[];
  defsEs?: string[];
  /** Clasificadores (量词) que indica CC-CEDICT: ["个", "位"]. */
  classifiers?: string[];
  /** Categoría gramatical en español; solo palabras HSK. */
  pos?: string[];
  /** 1–7. El 7 representa la banda conjunta 7–9 del temario oficial. */
  hsk?: number;
  /** Rango de frecuencia (1 = la más frecuente). */
  freq?: number;
};

/**
 * Fila de words.json. Se guarda como tupla para que el fichero pese menos y se
 * lea antes; `pinyin` y `pinyinPlain` se derivan de `pinyinNum`. 0 = sin dato.
 */
export type WordRow = [
  simp: string,
  trad: string | 0,
  pinyinNum: string,
  defs: string[],
  hsk: number,
  freq: number,
  pos: string[] | 0,
  defsEs: string[] | 0,
  classifiers: string[] | 0,
];

export type Char = {
  char: string;
  /** null si ninguna fuente tiene los trazos (caracteres muy raros). */
  strokes: number | null;
  radical: string | null;
  decomposition: string | null; // IDS: "⿰女子"
  components: string[];
  /** Significado en inglés; solo si el carácter no está en el diccionario (氵, formas tradicionales…). */
  gloss?: string;
  etymology?: { type: string; hint?: string; semantic?: string; phonetic?: string };
  /** Nivel de reconocimiento oficial (1–7, donde 7 = 7–9). */
  hsk?: number;
  /** Ids de palabras por nivel: "1".."7" y "none" (máximo 50). */
  wordsByLevel: Record<string, number[]>;
};

/** Nombre del fichero de un carácter en data/chars y data/strokes. */
export const charFile = (char: string) => `${char.codePointAt(0)!.toString(16)}.json`;

export const hskLabel = (hsk: number) => (hsk >= 7 ? '7–9' : String(hsk));
