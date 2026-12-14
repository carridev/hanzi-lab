import { PACK_COUNT, packName } from './packs';

const DATA = `${import.meta.env.BASE_URL}data`;

export const WORDS_URL = `${DATA}/words-${__DATA_VERSION__}.json`;
export const CHARS_FOLDER = `chars-${__DATA_VERSION__}`;
export const STROKES_FOLDER = 'strokes';
export const fileUrl = (folder: string, name: string) => `${DATA}/${folder}/${name}`;

/** Cachés de la descarga completa. Las crea la app; sw.js conserva solo las vigentes. */
export const packCache = (folder: string) => `hanzilab-packs-${folder}`;
export const packUrl = (folder: string, index: number) => fileUrl('packs', packName(folder, index));
export const ALL_PACKS = [CHARS_FOLDER, STROKES_FOLDER].flatMap((folder) =>
  Array.from({ length: PACK_COUNT }, (_, i) => ({ folder, url: packUrl(folder, i) })),
);
