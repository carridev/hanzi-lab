<script lang="ts">
  import Backup from '../components/Backup.svelte';
  import Pinyin from '../components/Pinyin.svelte';
  import VoiceHelp from '../components/VoiceHelp.svelte';
  import { offline } from '../lib/offline.svelte';
  import { pwa } from '../lib/pwa.svelte';
  import { resetToneColors, settings } from '../lib/settings.svelte';
  import { speech } from '../lib/speech.svelte';

  const tones = ['Primer tono', 'Segundo tono', 'Tercer tono', 'Cuarto tono', 'Tono neutro'];
  const examples = ['ma1', 'ma2', 'ma3', 'ma4', 'ma5'];
</script>

<div class="page">
  <h1>Ajustes</h1>

  <section>
    <h2>Aspecto</h2>
    <label class="row">
      Tema
      <select bind:value={settings.theme}>
        <option value="auto">Como el sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
      </select>
    </label>
    <label class="row">
      Mostrar también en español
      <input type="checkbox" bind:checked={settings.showSpanish} />
    </label>
  </section>

  <section>
    <h2>Colores de los tonos</h2>
    {#each tones as tone, i}
      <label class="row">
        <span>{tone} <span class="example"><Pinyin num={examples[i]!} /></span></span>
        <input type="color" bind:value={settings.toneColors[i]} />
      </label>
    {/each}
    <button class="button" onclick={resetToneColors}>Restablecer colores</button>
  </section>

  <section>
    <h2>Audio</h2>
    {#if speech.missing}
      <VoiceHelp />
    {:else}
      <label class="row">
        Voz
        <select bind:value={settings.voice}>
          <option value={null}>Automática{speech.voices[0] ? ` (${speech.voices[0].name})` : ''}</option>
          {#each speech.voices as voice (voice.voiceURI)}<option value={voice.voiceURI}>{voice.name}</option>{/each}
        </select>
      </label>
      <label class="row">
        Velocidad
        <span class="rate">
          <input type="range" min="0.5" max="1.3" step="0.1" bind:value={settings.rate} />
          <output>{settings.rate.toLocaleString('es', { minimumFractionDigits: 1 })}×</output>
        </span>
      </label>
      <button class="button" onclick={() => speech.speak('你好，很高兴认识你')}>Probar la voz</button>
    {/if}
  </section>

  <section>
    <h2>Copia de seguridad</h2>
    <Backup />
  </section>

  <section>
    <h2>Usar sin conexión</h2>
    {#if !pwa.installed}
      <p>
        Instala Hanzi Lab para abrirla como una app más. En el iPad, en Safari: Compartir › Añadir a pantalla de inicio.
        En el Mac, en Safari: Archivo › Añadir al Dock.
      </p>
      <p>Haz la descarga desde la app ya instalada: en el iPad no comparte datos con Safari.</p>
    {/if}
    <p>
      El buscador ya funciona sin conexión, igual que los trazos y desgloses que hayas abierto. Para tenerlos todos,
      descárgalos (unos 19 MB).
    </p>
    {#if offline.complete}
      <p role="status"><strong>Todo descargado.</strong></p>
    {:else if offline.status === 'downloading'}
      <p role="status">
        <progress max={offline.total} value={offline.done} aria-label="Descarga"></progress>
        {Math.round((offline.done / offline.total) * 100)} %
      </p>
    {:else}
      {#if offline.status === 'error'}
        <p role="alert">La descarga se ha interrumpido. Comprueba la conexión y continúa donde se quedó.</p>
      {/if}
      <button class="button" disabled={!offline.supported || offline.status === 'checking'} onclick={offline.download}>
        {offline.status === 'error' ? 'Continuar la descarga' : 'Descargar todo'}
      </button>
    {/if}
  </section>

  <section>
    <h2>Acerca de</h2>
    <a class="row" href="#/creditos">Créditos y licencias</a>
  </section>
</div>

<style>
  h1 {
    font-size: 1.6rem;
  }
  section {
    margin-top: 28px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 56px;
    border-bottom: 1px solid var(--line);
  }
  .row + .button {
    margin-top: 14px;
  }
  section p {
    max-width: 62ch;
    margin: 8px 0 12px;
  }
  progress {
    width: min(260px, 60vw);
    margin-right: 10px;
    accent-color: var(--ink);
  }
  .example {
    margin-left: 8px;
    font-size: 1.2rem;
  }
  select {
    min-width: 0;
    max-width: 60%;
    height: 44px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  input[type='checkbox'] {
    width: 26px;
    height: 26px;
    accent-color: var(--ink);
  }
  input[type='color'] {
    width: 60px;
    height: 44px;
    padding: 4px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .rate {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  input[type='range'] {
    width: min(220px, 40vw);
    height: 44px;
    accent-color: var(--ink);
  }
  output {
    min-width: 2.6em;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
</style>
