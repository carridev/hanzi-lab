export const PACK_COUNT = 32;
export const packIndex = (char: string) => char.codePointAt(0)! % PACK_COUNT;
export const packName = (folder: string, index: number) => `${folder}-${index}.json`;
