<script lang="ts">
  import { speech } from '../lib/speech.svelte';
  import Icon from './Icon.svelte';
  import VoiceHelp from './VoiceHelp.svelte';

  let { text }: { text: string } = $props();
  let showHelp = $state(false);

  function play(slow: boolean) {
    if (speech.missing) showHelp = true;
    else speech.speak(text, { slow });
  }
</script>

<div class="buttons">
  <button class="button" class:playing={speech.speaking === `${text}:normal`} onclick={() => play(false)}>
    <Icon name="sound" /> Escuchar
  </button>
  <button class="button" class:playing={speech.speaking === `${text}:slow`} onclick={() => play(true)}>Lento</button>
</div>
{#if showHelp && speech.missing}<VoiceHelp />{/if}

<style>
  .buttons {
    display: flex;
    gap: 8px;
  }
  .playing {
    border-color: var(--ink);
    background: var(--hover);
  }
</style>
