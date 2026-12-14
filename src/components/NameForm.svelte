<script lang="ts">
  let { label, value = '', submit, onsave }: { label: string; value?: string; submit: string; onsave: (name: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(value);
</script>

<form onsubmit={(e) => { e.preventDefault(); if (name.trim()) { onsave(name.trim()); name = ''; } }}>
  <input bind:value={name} aria-label={label} placeholder={label} maxlength="60" autocomplete="off" />
  <button class="button" disabled={!name.trim()}>{submit}</button>
</form>

<style>
  form {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
</style>
