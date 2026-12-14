<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
  const open = (node: HTMLDialogElement) => node.showModal();
</script>

<!-- El clic en el fondo llega al propio <dialog>, porque el contenido va dentro de .body. -->
<dialog use:open {onclose} aria-label={title} onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
  <div class="body">
    <header>
      <h2>{title}</h2>
      <button type="button" aria-label="Cerrar" onclick={(e) => e.currentTarget.closest('dialog')?.close()}><Icon name="close" /></button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    width: min(420px, calc(100vw - 32px));
    max-height: calc(100dvh - 64px);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--bg);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.4);
  }
  .body {
    padding: 12px 20px 20px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  h2 {
    font-size: 1.1rem;
  }
  header button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-right: -12px;
    border: 0;
    background: none;
    color: var(--muted);
  }
</style>
