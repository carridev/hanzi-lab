<script lang="ts">
  import { BackupError, parseBackup, toBackup } from '../lib/backup';
  import { lists } from '../lib/lists.svelte';
  import { dateStamp, saveFile } from '../lib/save-file';
  import { load, save } from '../lib/storage';

  const KEY = 'hanzilab:last-backup';
  let last = $state(load<number | null>(KEY, null));
  let result = $state<{ ok: boolean; text: string } | null>(null);

  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  async function exportAll() {
    result = null;
    const now = new Date();
    if (await saveFile(`hanzilab-copia-${dateStamp(now)}.json`, 'application/json', toBackup(lists.snapshot(), now))) {
      last = now.getTime();
      save(KEY, last);
    }
  }

  async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    result = null;
    try {
      const added = await lists.importBackup(parseBackup(await file.text()));
      result = {
        ok: true,
        text:
          added.lists || added.items || added.cards
            ? `Copia importada: ${count(added.lists, 'lista nueva', 'listas nuevas')}, ${count(added.items, 'palabra añadida', 'palabras añadidas')} y ${count(added.cards, 'tarjeta actualizada', 'tarjetas actualizadas')}.`
            : 'Ya tenías todo lo que contiene la copia.',
      };
    } catch (error) {
      result = { ok: false, text: error instanceof BackupError ? error.message : 'No se ha podido importar la copia.' };
    }
    input.value = ''; // permite volver a elegir el mismo fichero
  }
</script>

<p>
  Guarda tus listas y tu progreso en un fichero, por ejemplo en iCloud Drive, para recuperarlos o pasarlos a otro
  dispositivo. Al importar se añade lo que falta, no se borra nada y de cada tarjeta queda el repaso más reciente.
</p>
<p class="last">
  {last ? `Última copia: ${new Date(last).toLocaleDateString('es', { dateStyle: 'long' })}.` : 'Todavía no has hecho ninguna copia.'}
</p>
<div class="actions">
  <button class="button" disabled={lists.status !== 'ready'} onclick={exportAll}>Exportar copia</button>
  <label class="button">
    Importar copia
    <input type="file" accept=".json,application/json" disabled={lists.status !== 'ready'} onchange={importFile} />
  </label>
</div>
{#if result}<p role={result.ok ? 'status' : 'alert'}><strong>{result.text}</strong></p>{/if}

<style>
  p {
    max-width: 62ch;
    margin: 8px 0 12px;
  }
  .last {
    color: var(--muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  label {
    position: relative;
    cursor: pointer;
  }
  label:focus-within {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  input {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
  }
</style>
