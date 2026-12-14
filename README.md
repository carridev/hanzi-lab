# Hanzi Lab

Herramienta personal y gratuita para aprender vocabulario chino. La especificación completa está en [SPEC.md](SPEC.md).

**Estado:** fases 1 (datos), 2 (buscador y ficha), 3 (trazos, desglose y palabras por nivel), 4 (sin conexión y despliegue), 5 (listas y copia de seguridad), 6 (práctica de trazos), 7 (flashcards) y 8 (exportar a PDF) terminadas.

## Uso

Requiere Node 18 o superior.

```bash
npm install
npm run data           # descarga las fuentes y genera public/data/
npm run data:refresh   # igual, pero vuelve a descargar las fuentes (CC-CEDICT se actualiza a diario)
npm run dev            # abre la app en http://localhost:5173
npm run build          # versión de producción en dist/
npm test               # necesita los datos generados
npm run check          # comprobación de tipos
```

## Instalar en el iPad

1. Abre la web publicada en **Safari**.
2. Pulsa Compartir › Añadir a pantalla de inicio.
3. Abre Hanzi Lab **desde el icono nuevo** y ve a Ajustes › Usar sin conexión › Descargar todo. Hazlo ahí y no en Safari: en el iPad no comparten datos.

En el Mac: Safari › Archivo › Añadir al Dock.

Cuando hay una versión nueva, la app avisa y se actualiza al pulsar «Actualizar».

## Desplegar

Cada `git push` a `main` ejecuta `.github/workflows/deploy.yml`: pruebas, compilación y publicación en GitHub Pages. En el repositorio, Settings › Pages › Source debe ser «GitHub Actions».

## Sin conexión

`src/sw.js` es un service worker propio, sin dependencias: guarda la app y el diccionario al instalarse, y cada carácter al abrirlo. «Descargar todo» baja 64 paquetes (`public/data/packs/`, que genera el build y no se suben al repositorio). No funciona con `npm run dev`; para probarlo, `npm run build` y `npm run preview`.

## Enlaces

La app usa rutas con `#`, así que cualquier ficha se puede enlazar: `#/w/你好` (palabra), `#/w/行/hang2` (una lectura concreta) y `#/c/好` (carácter).

## Listas y copia de seguridad

Las listas se guardan en IndexedDB, solo en el dispositivo. Cada palabra se identifica por su forma y su lectura (`行` + `hang2`), así que sobrevive a las actualizaciones del diccionario.

- **Copia (JSON):** en Ajustes. Incluye listas y progreso de las flashcards. Importar añade lo que falta, no borra nada y, de cada tarjeta, conserva el repaso más reciente.
- **CSV:** desde cada lista, con las cabeceras que Anki reconoce (Archivo › Importar).

## Práctica de trazos

Se abre desde una palabra, un carácter o una lista entera. Corrige trazo a trazo con el modo quiz de Hanzi Writer.

Hanzi Writer corta el trazo con cualquier contacto, así que `src/lib/pen-input.ts` filtra antes los punteros para que la palma no moleste al usar el Apple Pencil. Después de usar el Pencil, los dedos no dibujan durante 20 segundos.

## Flashcards

Cada lista es un mazo, con los tipos de tarjeta que se marquen en Estudiar. Los repasos los programa FSRS (`ts-fsrs` 5, porque la versión 6 pide Node 24).

- El progreso es de la palabra, no de la lista: si está en dos listas, se repasa una vez.
- Tipos: hanzi → pinyin y significado, significado → hanzi, pinyin → hanzi y audio → hanzi. Si no se ve el hanzi, se puede dibujar (se desactiva en Estudiar) y, con pinyin o audio, pedir el significado como pista.
- De cada palabra se estrena una tarjeta al día, para que una no dé la respuesta de otra. Es del tipo activado que menos se haya estrenado, para que se mezclen.
- «Practicar», en los ejercicios de una lista, lanza rondas de 20 palabras de un solo tipo. No cuenta para el límite diario ni cambia los repasos.
- El día de estudio cambia a las 4:00.
- En el Mac: espacio muestra la respuesta, 1–4 valora, R repite el audio y Z deshace.

## Hojas en PDF

Se crean en el navegador, desde una lista (Exportar) o desde la ficha de una palabra. `src/lib/pdf.ts` usa `pdf-lib`, que solo se carga al exportar.

- Los caracteres de caligrafía se dibujan con los mismos trazos que la práctica, no con la fuente.
- El resto del texto usa Noto Sans SC (SIL OFL 1.1). `npm run font` la reduce a los caracteres del diccionario, y cada PDF incrusta solo los que usa.
- `scripts/pad-glyphs.ts` alinea los glifos: sin eso, `fontkit` estropea la fuente al reducirla y salen cuadrados vacíos.

## Listas del HSK

`src/lib/presets.ts` calcula con el diccionario una lista por nivel y otra por cada categoría del nivel (`hsk:1`, `hsk:1:verbo`). No se pueden editar. Al añadir una a las propias solo se guarda su id, así que se actualiza con el diccionario. Una palabra con varias categorías sale en todas; las que no tienen, solo en la del nivel.

## Orden de resultados

Coincidencia exacta > HSK > frecuencia > longitud, con dos matices:

- Al buscar hanzi, dentro de cada nivel HSK van antes las palabras que empiezan por la consulta.
- Al buscar pinyin, un carácter suelto fuera del HSK no cuenta como coincidencia exacta; si no, `zhong` mostraría decenas de caracteres raros antes que 中国.

## Audio

Usa las voces chinas del dispositivo. En palabras con varias lecturas (行, 长…) la voz decide cuál pronuncia y la app no puede forzarla; la ficha lo avisa.

## Datos generados (`public/data/`, no editar a mano)

| Fichero | Contenido |
|---|---|
| `words-{versión}.json` | 123.197 palabras en tuplas compactas (`WordRow`), unos 5,2 MB en gzip. Se leen con `decodeWord` |
| `chars-{versión}/{codepoint}.json` | Ficha de cada carácter, p. ej. `597d.json` para 好 |
| `strokes/{codepoint}.json` | Trazos en el formato de Hanzi Writer |
| `meta.json` | Fecha de CC-CEDICT, versión del HSK y recuentos |

- La versión es una huella del contenido. Va en el nombre porque las fichas citan palabras por su posición, y así nunca se mezclan datos de dos versiones.
- El diccionario está ordenado por HSK > frecuencia > longitud y el `id` es la posición. **El id cambia al regenerar los datos**: las listas y el progreso del usuario deben guardar `simp` + `pinyinNum`.
- El nivel HSK `7` representa la banda conjunta 7–9, que el temario oficial no divide.
- `data/raw/report.txt` lista las palabras HSK cuyo pinyin oficial difiere del de CC-CEDICT (casi siempre tono neutro o sandhi de 一/不). Se muestra el de CC-CEDICT.
- Unos 3.500 caracteres muy raros no tienen trazos ni desglose en ninguna fuente: esos campos van a `null`. Todos los del vocabulario HSK los tienen.

- **Los significados en español son de calidad desigual**: parte de la fuente es traducción automática (种 = «amable», 受不了 = «aguantar»). Por eso, a diferencia de lo que pedía la especificación, la app muestra primero el inglés de CC-CEDICT y debajo el español, que se puede ocultar en Ajustes.

## Versión del HSK

Se usa el **HSK 3.0 en su revisión de noviembre de 2025** (11.000 entradas: 300 / 200 / 500 / 1.000 / 1.600 / 1.800 / 5.600). Las dos listas que proponía la especificación siguen el estándar de 2021, por eso no se usan. La lista elegida se contrastó con otra extracción independiente del temario (`chelsea6502/hsk-2025-data`) y sus formas coinciden al 100 %.

## Fuentes y licencias

| Dato | Fuente | Licencia |
|---|---|---|
| Palabras, pinyin y significados en inglés | [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) (MDBG) | CC BY-SA 4.0 |
| Vocabulario y caracteres HSK, categoría gramatical | [hsk3-vocabulary](https://github.com/itsyujay/hsk3-vocabulary), de Yujay (hanzidrill.com/open-data) | CC BY 4.0 |
| Significados en español | [hsk-vocab-es](https://github.com/nar-ran/hsk-vocab-es) | MIT |
| Frecuencia | [FrequencyWords](https://github.com/hermitdave/FrequencyWords), a partir de [OpenSubtitles 2018](http://opus.nlpl.eu/OpenSubtitles2018.php) | CC BY-SA 4.0 |
| Desglose, radical y etimología | [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) `dictionary.txt` | LGPL 3.0 o posterior |
| Trazos | [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) | Arphic Public License (copia en `public/data/strokes/ARPHICPL.TXT`) |

Los datos se han modificado: se han cruzado, limpiado y reordenado. `words.json` deriva de CC-CEDICT y se distribuye bajo CC BY-SA 4.0.
