<script lang="ts">
  import { toneParts } from '../lib/pinyin';
  let { num }: { num: string } = $props();
  const parts = $derived(toneParts(num));
</script>

<span lang="zh-Latn">{#each parts as part, i}{i ? ' ' : ''}<span style:color="var(--tone-{part.tone})">{part.text}</span>{/each}</span>
