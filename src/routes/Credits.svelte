<script lang="ts">
  const CC_BY_SA = { license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es' };
  const sources = [
    {
      what: 'Palabras, pinyin y significados en inglés',
      name: 'CC-CEDICT, publicado por MDBG',
      url: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict',
      ...CC_BY_SA,
    },
    {
      what: 'Vocabulario, niveles y categorías gramaticales del HSK 3.0 (temario de noviembre de 2025)',
      name: 'hsk3-vocabulary, de Yujay (hanzidrill.com/open-data)',
      url: 'https://github.com/itsyujay/hsk3-vocabulary',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.es',
    },
    {
      what: 'Significados en español',
      name: 'hsk-vocab-es',
      url: 'https://github.com/nar-ran/hsk-vocab-es',
      license: 'MIT',
      licenseUrl: 'https://github.com/nar-ran/hsk-vocab-es/blob/main/LICENSE',
    },
    {
      what: 'Frecuencia de uso',
      name: 'FrequencyWords, de Hermit Dave, a partir de OpenSubtitles 2018',
      url: 'https://github.com/hermitdave/FrequencyWords',
      ...CC_BY_SA,
    },
    {
      what: 'Desglose, radical y etimología de los caracteres',
      name: 'Make Me a Hanzi, a partir de Unihan y CJKlib',
      url: 'https://github.com/skishore/makemeahanzi',
      license: 'LGPL 3.0 o posterior',
      licenseUrl: 'https://www.gnu.org/licenses/lgpl-3.0.html',
    },
    {
      what: 'Trazos de los caracteres',
      name: 'hanzi-writer-data, a partir de las fuentes de Arphic Technology',
      url: 'https://github.com/chanind/hanzi-writer-data',
      license: 'Arphic Public License',
      licenseUrl: `${import.meta.env.BASE_URL}data/strokes/ARPHICPL.TXT`,
    },
    {
      what: 'Fuente de los PDF',
      name: 'Noto Sans SC, de Adobe y Google, reducida a los caracteres del diccionario',
      url: 'https://fonts.google.com/noto/specimen/Noto+Sans+SC',
      license: 'SIL Open Font License 1.1',
      licenseUrl: `${import.meta.env.BASE_URL}data/font-OFL.txt`,
    },
  ];
</script>

<div class="page">
  <h1>Créditos y licencias</h1>
  <p>
    Hanzi Lab existe gracias a estos datos abiertos. Se han combinado, limpiado y reordenado; el diccionario resultante
    se comparte con la licencia CC BY-SA 4.0.
  </p>
  <dl>
    {#each sources as s}
      <div>
        <dt>{s.what}</dt>
        <dd><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a></dd>
        <dd>Licencia: <a href={s.licenseUrl} target="_blank" rel="noreferrer">{s.license}</a></dd>
      </div>
    {/each}
  </dl>
  <p class="note">HSK es una marca de CLEC. Hanzi Lab no está afiliada a CLEC ni a los autores de estas fuentes.</p>
</div>

<style>
  h1 {
    margin-bottom: 12px;
    font-size: 1.6rem;
  }
  dl {
    margin: 20px 0;
  }
  dl div {
    padding: 14px 0;
    border-top: 1px solid var(--line);
  }
  dt {
    font-weight: 600;
  }
  dd {
    margin: 0;
  }
  dd a {
    display: inline-block;
    padding: 6px 0;
  }
  .note {
    color: var(--muted);
    font-size: 0.94rem;
  }
</style>
