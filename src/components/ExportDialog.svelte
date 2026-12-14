<script lang="ts">
  import { exportCalligraphy, exportVocabulary, sheetChars } from '../lib/export-pdf';
  import { toCsv, type Entry } from '../lib/lists';
  import { estimatePages } from '../lib/pdf-layout';
  import { numToMarked } from '../lib/pinyin';
  import { hanziOf } from '../lib/practice';
  import { dateStamp, safeName, saveFile } from '../lib/save-file';
  import { settings } from '../lib/settings.svelte';
  import Modal from './Modal.svelte';

  /** Con `onlySheet`, solo la hoja de caligrafía (desde la ficha de una palabra). */
  let { title, entries, onlySheet = false, onclose }: {
    title: string; entries: Entry[]; onlySheet?: boolean; onclose: () => void;
  } = $props();

  type Kind = 'sheet' | 'vocab' | 'csv';
  const words = $derived(entries.map((e) => e.item));
  const hasHanzi = $derived(words.some((w) => hanziOf(w.simp).length));
  const charCount = $derived(sheetChars(words).length);
  const pages = $derived(estimatePages(charCount, settings.sheetCell, settings.sheetRows));
  let kind = $state<Kind>('sheet');
  $effect.pre(() => {
    if (!hasHanzi && kind === 'sheet') kind = 'vocab';
  });

  let work = $state<number | null>(null); // avance de 0 a 1
  const working = $derived(work !== null);
  let failed = $state(false);
  /** PDF terminado. Se guarda con otro toque: Safari solo deja compartir justo después de uno. */
  let ready = $state.raw<Uint8Array | null>(null);
  let closed = false;

  // Al cambiar una opción, el PDF ya creado deja de valer.
  $effect(() => {
    void [kind, settings.sheetCell, settings.sheetTraced, settings.sheetRows];
    ready = null;
    failed = false;
  });

  async function create() {
    const chosen = kind;
    failed = false;
    work = 0;
    const onProgress = (fraction: number) => {
      work = fraction;
    };
    try {
      const bytes =
        chosen === 'sheet'
          ? await exportCalligraphy(title, words, { cellMm: settings.sheetCell, traced: settings.sheetTraced, rows: settings.sheetRows }, onProgress)
          : await exportVocabulary(title, words, settings.showSpanish, onProgress);
      if (!closed) ready = bytes;
    } catch (error) {
      console.error('No se pudo crear el PDF', error);
      failed = true;
    }
    work = null;
  }

  const fileName = (what: string, extension: string) => `${safeName(title)}${what}-${dateStamp()}.${extension}`;
  const savePdf = () => ready && saveFile(fileName(kind === 'sheet' ? '-caligrafia' : '-vocabulario', 'pdf'), 'application/pdf', ready as Uint8Array<ArrayBuffer>);
  const saveCsv = () => saveFile(fileName('', 'csv'), 'text/csv', toCsv(entries, numToMarked));
</script>

<Modal title={onlySheet ? 'Hoja de caligrafía' : 'Exportar'} onclose={() => { closed = true; onclose(); }}>
  <fieldset disabled={working}>
    {#if !onlySheet}
      <div role="radiogroup" aria-label="Qué exportar">
        <label class="kind">
          <input type="radio" bind:group={kind} value="sheet" disabled={!hasHanzi} />
          <span>Hoja de caligrafía<small>PDF con trazos y cuadrículas para escribir</small></span>
        </label>
        <label class="kind">
          <input type="radio" bind:group={kind} value="vocab" />
          <span>Fichas de vocabulario<small>PDF con la lista en una tabla</small></span>
        </label>
        <label class="kind">
          <input type="radio" bind:group={kind} value="csv" />
          <span>CSV<small>Para Anki u hojas de cálculo</small></span>
        </label>
      </div>
    {/if}
    {#if kind === 'sheet'}
      <label class="option">
        Tamaño de la casilla
        <select bind:value={settings.sheetCell}>
          <option value={12}>Pequeña, 12 mm</option>
          <option value={15}>Mediana, 15 mm</option>
          <option value={18}>Grande, 18 mm</option>
          <option value={25}>Muy grande, 25 mm</option>
        </select>
      </label>
      <label class="option">
        Casillas para calcar
        <select bind:value={settings.sheetTraced}>
          {#each [0, 1, 2, 3, 4, 5, 6] as n}<option value={n}>{n}</option>{/each}
        </select>
      </label>
      <label class="option">
        Filas por carácter
        <select bind:value={settings.sheetRows}>
          {#each [1, 2, 3, 4] as n}<option value={n}>{n}</option>{/each}
        </select>
      </label>
    {/if}
  </fieldset>

  <div class="status" role="status">
    {#if work !== null}Creando el PDF: {Math.round(work * 100)} %
    {:else if ready}PDF listo, {Math.max(1, Math.round(ready.length / 1000)).toLocaleString('es')} kB.
    {:else if kind === 'sheet'}{charCount} {charCount === 1 ? 'carácter' : 'caracteres'} sin repetir, {pages === 1 ? 'una página' : `unas ${pages} páginas`}.
    {:else}{words.length} {words.length === 1 ? 'palabra' : 'palabras'}.{/if}
  </div>
  {#if failed}<p role="alert">No se ha podido crear el PDF. Sin conexión hace falta haber descargado todo en Ajustes.</p>{/if}
  <div class="actions">
    {#if kind === 'csv'}<button class="button main" onclick={saveCsv}>Guardar o compartir</button>
    {:else if ready}<button class="button main" onclick={savePdf}>Guardar o compartir</button>
    {:else}<button class="button main" disabled={working} onclick={create}>Crear PDF</button>{/if}
  </div>
</Modal>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 52px;
    border-bottom: 1px solid var(--line);
  }
  .kind {
    padding: 8px 0;
  }
  .option {
    justify-content: space-between;
  }
  small {
    display: block;
    color: var(--muted);
    font-size: 0.88rem;
  }
  input {
    flex: none;
    width: 22px;
    height: 22px;
    margin: 0;
    accent-color: var(--ink);
  }
  select {
    height: 40px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .status {
    margin: 14px 0;
    color: var(--muted);
    font-size: 0.94rem;
    font-variant-numeric: tabular-nums;
  }
  .actions {
    margin-top: 14px;
  }
  .main {
    width: 100%;
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
  }
  .main:hover {
    background: var(--muted);
  }
  .main:disabled {
    opacity: 0.5;
  }
</style>
