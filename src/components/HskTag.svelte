<script lang="ts">
  import { hskLabel } from '../lib/types';
  let { hsk }: { hsk: number } = $props();
</script>

<span>HSK {hskLabel(hsk)}</span>

<style>
  span {
    flex: none;
    padding: 2px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 600;
    white-space: nowrap;
  }
</style>
