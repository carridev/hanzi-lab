<script lang="ts">
  import type { WordRef } from '../lib/lists';
  import { lists } from '../lib/lists.svelte';
  import { saving } from '../lib/toast.svelte';
  import Modal from './Modal.svelte';
  import NameForm from './NameForm.svelte';

  let { word, onclose }: { word: WordRef; onclose: () => void } = $props();

  async function createAndAdd(name: string) {
    const id = await saving(lists.create(name));
    if (id) await saving(lists.toggle(id, word));
  }
</script>

<Modal title="Guardar {word.simp} en…" {onclose}>
  <ul>
    {#each lists.all as list (list.id)}
      <li>
        <label>
          <input type="checkbox" checked={lists.has(list.id, word)} onchange={() => saving(lists.toggle(list.id, word))} />
          {list.name}
        </label>
      </li>
    {/each}
  </ul>
  <NameForm label="Nombre de la lista nueva" submit="Crear" onsave={createAndAdd} />
</Modal>

<style>
  ul {
    list-style: none;
  }
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    border-bottom: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  input {
    flex: none;
    width: 24px;
    height: 24px;
    accent-color: var(--ink);
  }
</style>
