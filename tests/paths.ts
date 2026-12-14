import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('public/data/meta.json', 'utf8')) as { version: string };
export const WORDS = `public/data/words-${version}.json`;
export const FONT = `public/data/font-${version}.ttf`;
export const CHARS = `public/data/chars-${version}`;
