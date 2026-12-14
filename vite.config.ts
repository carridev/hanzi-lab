import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { serviceWorker } from './scripts/service-worker';

const { version } = JSON.parse(readFileSync('public/data/meta.json', 'utf8')) as { version: string };

export default defineConfig({
  // Rutas relativas: la app funciona igual en la raíz que en GitHub Pages (/repo/).
  base: './',
  define: { __DATA_VERSION__: JSON.stringify(version) },
  plugins: [svelte(), serviceWorker(version)],
  // Miles de ficheros de datos que no cambian mientras se desarrolla.
  server: { watch: { ignored: ['**/data/**'] } },
});
