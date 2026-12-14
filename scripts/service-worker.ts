import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Genera dist/sw.js con la lista de ficheros de la app y su huella. */
export function serviceWorker(dataVersion: string): Plugin {
  let outDir = 'dist';
  return {
    name: 'hanzilab-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = [...readdirSync(outDir), ...readdirSync(`${outDir}/assets`).map((f) => `assets/${f}`)]
        .filter((f) => /\.(html|js|css|png|svg|webmanifest)$/.test(f) && f !== 'sw.js')
        .sort();
      for (const type of ['index.html', '.js', '.css']) {
        if (!files.some((f) => f.endsWith(type))) throw new Error(`Falta ${type} en la lista sin conexión`);
      }
      const source = readFileSync('src/sw.js', 'utf8');
      const hash = createHash('sha256').update(source).update(dataVersion);
      for (const file of files) hash.update(file).update(readFileSync(`${outDir}/${file}`));
      writeFileSync(
        `${outDir}/sw.js`,
        source
          .replace('__SHELL_FILES__', JSON.stringify(files))
          .replace('__DATA_VERSION__', JSON.stringify(dataVersion))
          .replace('__SHELL_VERSION__', hash.digest('hex').slice(0, 8)),
      );
    },
  };
}
