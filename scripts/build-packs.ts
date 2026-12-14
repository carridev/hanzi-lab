/**
 * Agrupa los miles de ficheros por carácter en unos pocos paquetes, para que
 * "descargar todo" sean 64 peticiones y no 22.000. Sale a public/data/packs/.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { PACK_COUNT, packName } from '../src/lib/packs';

const DATA = fileURLToPath(new URL('../public/data', import.meta.url));
const { version } = JSON.parse(await readFile(`${DATA}/meta.json`, 'utf8')) as { version: string };

await rm(`${DATA}/packs`, { recursive: true, force: true });
await mkdir(`${DATA}/packs`, { recursive: true });

let bytes = 0;
for (const folder of [`chars-${version}`, 'strokes']) {
  const packs: string[][] = Array.from({ length: PACK_COUNT }, () => []);
  for (const file of (await readdir(`${DATA}/${folder}`)).sort()) {
    if (!file.endsWith('.json')) continue;
    const code = parseInt(file, 16);
    packs[code % PACK_COUNT]!.push(`"${code.toString(16)}":${await readFile(`${DATA}/${folder}/${file}`, 'utf8')}`);
  }
  for (const [i, entries] of packs.entries()) {
    const json = `{${entries.join(',')}}`;
    bytes += gzipSync(json).length;
    await writeFile(`${DATA}/packs/${packName(folder, i)}`, json);
  }
}
console.log(`Paquetes sin conexión: ${(bytes / 1e6).toFixed(1)} MB en gzip`);
