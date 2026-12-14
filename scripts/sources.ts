import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

/*
 * Los repositorios de GitHub van fijados a un commit para que el build sea
 * reproducible. CC-CEDICT solo publica la última versión: `--refresh` la renueva.
 */
const gh = (repo: string, commit: string, path: string) =>
  `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;

const HSK = ['itsyujay/hsk3-vocabulary', 'cdc6b4f0d27d2c490895e25e1ed2f0320985623f'] as const;
const ES = ['nar-ran/hsk-vocab-es', '508a134a49fb771f7f5faba2baa9e4782323a13c'] as const;
const FREQ = ['hermitdave/FrequencyWords', '525f9b560de45753a5ea01069454e72e9aa541c6'] as const;
const MMAH = ['skishore/makemeahanzi', 'bddc96d41bef78427ed0e034e9f7e31d71fd1b92'] as const;

const FILES = {
  'cedict.txt': 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz',
  'hsk-words.json': gh(...HSK, 'dist/hsk3_words.json'),
  'hsk-chars.json': gh(...HSK, 'dist/hsk3_chars.json'),
  'freq.txt': gh(...FREQ, 'content/2018/zh_cn/zh_cn_full.txt'),
  'mmah-dictionary.txt': gh(...MMAH, 'dictionary.txt'),
  'es-1.json': gh(...ES, 'data/hsk1.json'),
  'es-2.json': gh(...ES, 'data/hsk2.json'),
  'es-3.json': gh(...ES, 'data/hsk3.json'),
  'es-4.json': gh(...ES, 'data/hsk4.json'),
  'es-5.json': gh(...ES, 'data/hsk5.json'),
  'es-6.json': gh(...ES, 'data/hsk6.json'),
  'es-7.json': gh(...ES, 'data/hsk7-9.json'),
};
export type SourceFile = keyof typeof FILES;

const FONTS = ['google/fonts', 'a85815a42757630ce188fdad368c2dfc444d4773'] as const;

/** Noto Sans SC (variable) y su licencia. */
export async function fetchFont(dir: string) {
  await mkdir(dir, { recursive: true });
  const get = async (name: string, path: string) => {
    if (!existsSync(`${dir}/${name}`)) {
      console.log(`Descargando ${name}…`);
      const res = await fetch(gh(...FONTS, `ofl/notosanssc/${path}`));
      if (!res.ok) throw new Error(`No se pudo descargar ${path}: HTTP ${res.status}`);
      await writeFile(`${dir}/${name}`, Buffer.from(await res.arrayBuffer()));
    }
    return readFile(`${dir}/${name}`);
  };
  return { font: await get('noto-sans-sc.ttf', 'NotoSansSC%5Bwght%5D.ttf'), license: await get('noto-ofl.txt', 'OFL.txt') };
}

/** Descarga lo que falte en `dir` y devuelve un lector de ficheros. */
export async function fetchSources(dir: string, refresh: boolean) {
  await mkdir(dir, { recursive: true });
  for (const [name, url] of Object.entries(FILES)) {
    const path = `${dir}/${name}`;
    if (!refresh && existsSync(path)) continue;
    console.log(`Descargando ${name}…`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`No se pudo descargar ${url}: HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    await writeFile(path, url.endsWith('.gz') ? gunzipSync(body) : body);
  }
  return (name: SourceFile) => readFile(`${dir}/${name}`, 'utf8');
}
