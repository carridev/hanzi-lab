# Hanzi Lab — Especificación

Herramienta personal y gratuita para aprender vocabulario chino (mandarín, caracteres simplificados). Inspirada en hanzicraft. Uso principal: **iPad con Apple Pencil**, y también Mac.

> Instrucciones para Claude Code: lee este documento entero antes de empezar. Construye por fases (sección 9) y valida cada fase antes de pasar a la siguiente. Si alguna fuente de datos no está disponible o su licencia no encaja, avisa y propón una alternativa en vez de improvisar.

---

## 1. Objetivo

- Buscar palabras y caracteres por **hanzi**, **pinyin** o **significado en inglés**.
- Ver una **ficha completa** de cada palabra: significado, categoría gramatical, nivel HSK, audio, orden de trazos, desglose de componentes y palabras relacionadas ordenadas por nivel HSK.
- **Estudiar**: practicar trazos, guardar palabras en listas, repasarlas con flashcards de repetición espaciada y exportar hojas en PDF para GoodNotes.

Requisitos no funcionales:
- **100 % gratis**, sin servidor, sin cuentas y sin APIs de pago.
- **Funciona sin conexión** una vez instalada (PWA).
- Interfaz en **español**. Los significados de las palabras estarán en inglés (fuente: CC-CEDICT).
- Rápida en el iPad: la búsqueda debe responder en menos de 100 ms y la ficha debe abrirse al instante.

## 2. Stack

- **Vite + TypeScript + Svelte** (o vanilla TS si lo ves más simple). Sin backend.
- **PWA** con service worker (p. ej. `vite-plugin-pwa`), para cachear la app y todos los datos y poder instalarla desde Safari en la pantalla de inicio.
- **IndexedDB** (p. ej. con `idb` o Dexie) para los datos del usuario: listas, favoritos y progreso de flashcards.
- **Hanzi Writer** para la animación de trazos y la práctica.
- **ts-fsrs** (algoritmo FSRS) para la repetición espaciada. Si da problemas, usar SM-2.
- **jsPDF** (o pdf-lib) para generar los PDF en el navegador.
- Despliegue en **GitHub Pages** (gratis), con un workflow de GitHub Actions.

## 3. Fuentes de datos (todas abiertas)

| Dato | Fuente | Licencia (verificar) |
|---|---|---|
| Diccionario: palabras, pinyin y significados en inglés | **CC-CEDICT** (MDBG) | CC BY-SA 4.0 |
| Trazos (SVG y medianas) | **hanzi-writer-data** / Make Me a Hanzi `graphics.txt` | Arphic Public License |
| Desglose, radical y etimología de caracteres | **Make Me a Hanzi** `dictionary.txt` | LGPL / Arphic |
| Lista HSK 3.0 (niveles 1–9), con categoría gramatical | **ivankra/hsk30** (`hsk30.csv`) o **drkameleon/complete-hsk-vocabulary** | MIT |
| Frecuencia de palabras y caracteres | SUBTLEX-CH, o la frecuencia que traiga la lista HSK | verificar |
| Audio | **Web Speech API** (`speechSynthesis`, `lang: zh-CN`) | nativo del navegador |

Notas importantes:
- **HSK 3.0 versión 2025**: el temario oficial se revisó en noviembre de 2025 y los primeros exámenes HSK 1–6 del nuevo formato son en diciembre de 2026. Comprueba si la lista elegida refleja la revisión de 2025. Si no, busca una que sí lo haga y anota en el README qué versión se usa.
- **Categoría gramatical**: solo estará disponible para las palabras HSK, porque CC-CEDICT no la incluye. Para las demás palabras, no mostrar el campo (no inventarlo).
- **Opcional**: existe en GitHub una librería JSON del vocabulario HSK 3.0 con significados en español. Si su licencia lo permite, añadir su traducción como campo adicional en las palabras HSK, mostrando el español primero y el inglés de CC-CEDICT debajo.
- Incluir una página **"Créditos y licencias"** con todas las atribuciones (CC BY-SA lo exige).

## 4. Pipeline de datos (paso de build)

Script en Node (`scripts/build-data.ts`) que descarga las fuentes, las cruza y genera ficheros optimizados en `public/data/`. Las fuentes en bruto no se suben al repo; se descargan al ejecutar el script.

Salidas:
1. `words.json` (o varios trozos): una entrada por palabra.
   ```ts
   type Word = {
     id: number;
     simp: string;          // 你好
     trad?: string;         // 你好
     pinyin: string;        // "nǐ hǎo" (con diacríticos)
     pinyinNum: string;     // "ni3 hao3"
     pinyinPlain: string;   // "nihao" (sin tonos ni espacios, para buscar)
     defs: string[];        // significados en inglés
     defsEs?: string[];     // opcional, si se integra la fuente en español
     pos?: string[];        // categoría gramatical, solo HSK, en español: "verbo", "sustantivo"…
     hsk?: number;          // 1–9 (7, 8 y 9 se agrupan como "7–9" si la fuente lo hace así)
     freq?: number;         // rango de frecuencia (menor = más frecuente)
   };
   ```
   Si una misma palabra tiene varias lecturas (p. ej. 行 xíng / háng), son entradas distintas.
2. `chars/{codepoint}.json`: un fichero por carácter, que se carga bajo demanda.
   ```ts
   type Char = {
     char: string;
     strokes: number;
     radical: string;
     decomposition: string;   // IDS, p. ej. "⿰女子"
     components: string[];    // componentes de primer nivel
     etymology?: { type: string; hint?: string; semantic?: string; phonetic?: string };
     hsk?: number;            // nivel HSK del carácter, si existe la lista de caracteres
     wordsByLevel: Record<string, number[]>; // ids de palabras que lo contienen, por nivel: "1".."9", "none"
   };
   ```
   Dentro de cada nivel, ordenar por frecuencia. Limitar "none" a unas 50 palabras, ordenadas por frecuencia.
3. Datos de trazos: usar los JSON por carácter de `hanzi-writer-data`, servidos localmente (no desde CDN) para que funcione sin conexión.
4. Índice de búsqueda: precalculado en el build si acelera la carga en el iPad.

Tamaño objetivo de la descarga inicial: menos de 15 MB comprimidos. Los ficheros por carácter se cachean a medida que se usan. Añadir también un botón "Descargar todo para usar sin conexión" en Ajustes.

## 5. Funcionalidades

### 5.1 Buscador (pantalla principal)
- Un único campo que detecta el tipo de consulta:
  - **Hanzi** → coincidencia exacta primero, luego palabras que empiezan por la consulta y luego palabras que la contienen.
  - **Pinyin**: aceptar todas estas formas como equivalentes:
    - `nihao`, `ni hao`, `ni3hao3`, `ni3 hao3`, `nǐhǎo`
    - `ü` escrita como `v` o `u:` (`nv3` = `nü3` = `nǚ`)
    - Si el usuario pone tonos, filtra por tono; si no, devuelve todos.
    - Coincidencia por prefijo de sílabas (`zhong` encuentra 中, 中国, 种…).
  - **Inglés** → buscar en los significados, priorizando las coincidencias de palabra completa.
- Orden de resultados: coincidencia exacta > nivel HSK (más bajo primero) > frecuencia > longitud.
- Cada resultado muestra hanzi, pinyin con colores de tono, el primer significado y una etiqueta HSK.
- Búsqueda en vivo mientras se escribe (con debounce) y paginación o scroll infinito.
- Historial de búsquedas recientes.

### 5.2 Ficha de palabra
- **Cabecera**: hanzi grande, pinyin con colores por tono (1 rojo, 2 verde, 3 azul, 4 morado, neutro gris; configurable), botón de audio, etiqueta HSK, categoría gramatical y botón ★ para añadir a una lista.
- **Significados**: lista numerada (español primero si existe y después inglés).
- **Caracteres**: una tarjeta por cada hanzi de la palabra, con:
  - Animación del orden de trazos (Hanzi Writer), con los botones reproducir, paso a paso y repetir.
  - Número de trazos, radical y desglose en componentes. Cada componente se puede pulsar para abrir su propia ficha.
  - Etimología o pista, si existe (semántico + fonético).
  - Botón "Practicar" (5.3).
- **Palabras con este carácter**: por cada hanzi, palabras agrupadas en secciones plegables por nivel HSK 1 → 9, y al final "Fuera del HSK". Cada palabra se puede pulsar para abrir su ficha.
- **Audio**: `speechSynthesis` con una voz `zh-CN`, a velocidad normal y lenta. Si no hay voz china instalada, mostrar un aviso con instrucciones para instalarla en iPadOS/macOS.
- Navegación con botón atrás y URLs enlazables (`#/w/你好`, `#/c/好`).

### 5.3 Práctica de trazos
- Modo quiz de Hanzi Writer: el usuario traza con el dedo o el Apple Pencil y la app corrige trazo a trazo.
- Opciones: mostrar contorno de guía, pista tras X fallos y cuadrícula 田字格 de fondo.
- Al terminar, mostrar resumen de errores por trazo y botón "Otra vez".
- Practicar una palabra entera, carácter a carácter.
- Optimizar el canvas para el Pencil: sin scroll accidental (`touch-action: none`) y buen tamaño en el iPad.

### 5.4 Listas y favoritos
- Lista por defecto "Favoritos", más listas propias (crear, renombrar, borrar).
- Añadir o quitar desde la ficha y desde los resultados de búsqueda (pulsación larga o botón).
- Vista de lista: palabras con pinyin y significado, ordenables por fecha, HSK o pinyin.
- Acciones de lista: estudiar (flashcards), practicar trazos, exportar a PDF y exportar a CSV (compatible con Anki).
- **Copia de seguridad**: exportar e importar todos los datos del usuario (listas y progreso) a un fichero JSON. Es importante porque Safari puede borrar los datos de webs que no se usan; recordar al usuario que instale la PWA en la pantalla de inicio.

### 5.5 Flashcards (repetición espaciada)
- Mazo = una lista (o varias). Algoritmo FSRS.
- Tres tipos de tarjeta, activables por mazo:
  1. Hanzi → pinyin + significado (reconocimiento)
  2. Significado → hanzi (producción), con la opción de escribirlo en el modo práctica
  3. Audio → hanzi + significado (comprensión oral)
- Valoración con 4 botones (Otra vez / Difícil / Bien / Fácil) y atajos de teclado en el Mac.
- Pantalla de inicio de estudio con tarjetas pendientes hoy, nuevas y racha.
- Límite configurable de tarjetas nuevas al día.

### 5.6 Exportar a PDF (para GoodNotes)
Generado en el navegador; el PDF se descarga o se comparte con el menú de compartir del iPad.
- **Hoja de caligrafía**: por cada carácter, una fila con:
  - La secuencia de trazos paso a paso (mini dibujos acumulativos).
  - Una fila de cuadrículas 田字格: la primera con el carácter completo, unas pocas en gris claro para calcar y el resto vacías.
  - Encabezado con pinyin y significado.
  - Opciones: tamaño de la cuadrícula, número de casillas para calcar y A4 vertical.
- **Fichas de vocabulario**: tabla de la lista con hanzi, pinyin, categoría, HSK y significado, en A4.
- Usar una fuente china embebida (p. ej. Noto Sans SC, subconjunto solo con los caracteres usados) para que el PDF se vea bien en GoodNotes.

### 5.7 Ajustes
- Colores de tono, mostrar u ocultar los significados en español, velocidad del audio y voz.
- Tema claro u oscuro (siguiendo el del sistema por defecto).
- Copia de seguridad (exportar/importar).
- Descargar todos los datos para usar sin conexión.
- Créditos y licencias.

## 6. Interfaz

- Diseño limpio, pensado primero para el iPad en horizontal y vertical; también debe funcionar en el móvil.
- Navegación: pestañas inferiores **Buscar · Listas · Estudiar · Ajustes**.
- En el iPad horizontal, buscador a la izquierda y ficha a la derecha (dos columnas).
- Tipografía china clara (Noto Sans SC / PingFang SC del sistema) y hanzi grandes.
- Objetivos táctiles de al menos 44 px.

## 7. Estructura del repo (orientativa)

```
hanzi-lab/
  scripts/build-data.ts      # descarga y procesa las fuentes
  public/data/               # datos generados (no editar a mano)
  src/
    lib/search.ts            # normalización de pinyin + ranking
    lib/pinyin.ts            # conversión num ↔ diacríticos, colores de tono
    lib/db.ts                # IndexedDB (listas, progreso)
    lib/srs.ts               # FSRS
    lib/pdf.ts               # hojas de caligrafía y fichas
    routes/                  # Buscar, Ficha, Listas, Estudiar, Práctica, Ajustes
  tests/                     # pruebas unitarias (Vitest)
  README.md                  # cómo construir, desplegar e instalar en el iPad
```

## 8. Pruebas mínimas

- `search`: `nihao`, `ni3hao3`, `nǐ hǎo` y `ni hao` devuelven 你好 en primer lugar; `nv3` encuentra 女; `zhong` encuentra 中 y 中国; `好` devuelve 好 y después 你好, 好看…
- `pinyin`: conversión `ni3` ↔ `nǐ` correcta en todos los tonos, incluidos ü y el tono neutro.
- La ficha de 好 muestra trazos, desglose ⿰女子 y palabras agrupadas por HSK.
- El SRS programa bien tras cada valoración (prueba con fechas simuladas).
- El PDF se genera con los hanzi visibles (no cuadrados vacíos).
- Sin conexión: tras instalar la PWA y activar el modo avión, la búsqueda y las fichas ya visitadas funcionan.

## 9. Fases

1. **Datos**: script de build, `words.json` y ficheros por carácter, con las pruebas de búsqueda en verde.
2. **Buscador + ficha** (sin trazos): navegación, audio y colores de tono.
3. **Trazos**: animación, desglose y palabras por nivel HSK.
4. **PWA + despliegue**: modo sin conexión, GitHub Pages e instrucciones para instalarla en el iPad.
5. **Listas + copia de seguridad**.
6. **Práctica de trazos**.
7. **Flashcards (FSRS)**.
8. **Exportar a PDF**.

Cada fase termina con la app desplegada y usable.

## 10. Fuera de alcance (v1)

- Caracteres tradicionales como modo principal (solo se muestran si existen en los datos).
- Frases de ejemplo, reconocimiento de escritura libre (dibujar un carácter para buscarlo) y sincronización entre dispositivos. Son candidatos para la v2; la sincronización se puede apañar con la copia de seguridad JSON vía iCloud Drive.
