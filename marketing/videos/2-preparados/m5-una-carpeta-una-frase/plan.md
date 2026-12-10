# m5-una-carpeta-una-frase · plan

Código de la investigación: `r037`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r037 · «Te subo el nivel»: una carpeta de facturas y una sola frase, con voz

### Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/LcrPS1-jacs` «TRUCO CLAUDE EXCEL AUTOMATIZADO» | maxmaxdata | 689.083 | 2026-01-22 | 153 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Pantalla partida con presentador: solo la mecánica.

### Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | «TRUCO CLAUDE · AUTOMATIZA EXCEL»; «de manera superprofesional, sin que sepas ni media fórmula, y en tiempo récord» |
| 6-14 s | **El problema:** «abro un archivo Excel como este de ventas… quinientas y pico líneas… y no tengo ni idea de lo que contiene» |
| 14-30 s | «PASO #2/3»: lo instala desde el menú (flechas rojas) |
| 30-50 s | Nivel 1: «crea una columna para sacar el IVA» → la columna aparece «sin tocar ni media celda» |
| 50-80 s | «Pues permíteme que te suba el nivel»: tablas dinámicas con gráficos y mapas de calor |
| 80-130 s | «Espera, que quieres todavía más»: pestaña de **resumen ejecutivo**: «el total de ventas…», «el país que más…», «en septiembre con el lanzamiento…» |
| 130-153 s | «Te recomiendo que lo guardes» y cierre |

### Por qué engancha
- Arranca con una montaña de datos que nadie quiere leer.
- Escalada en tres niveles («te subo el nivel», «espera, que quieres más»): cada uno sorprende más.
- Termina en algo que se puede enseñar a otro (el resumen).

### Problema que resuelve
Tener una carpeta con decenas de facturas, extractos y hojas, y no saber cuánto has gastado con cada proveedor ni qué
queda sin pagar sin abrirlas una a una.

### Aplicación a Nokfi CON VOZ: «Una carpeta con 80 facturas. Una frase.»
Función: **analizar una carpeta entera** con una petición libre. Hasta 200 archivos (PDF, Excel, CSV, ODS, texto) que se
leen en el navegador; abrir la carpeta no gasta; el análisis gasta 1 crédito aunque vaya por partes.
Código: `frontend/src/pages/FolderAnalysis.jsx`, `backend/services/ai/analyze.js` (tareas `folder_map` y `folder`),
`backend/services/ai/prompts.js` (`buildFolderMap`, `buildFolder`); textos en `frontend/src/i18n/es.js` (`folder.*`,
ejemplo literal: «Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar»).

Modelo sugerido: M5 (la carpeta como montaña de papeles que se ordena en pilas por proveedor).

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Carpeta dibujada que revienta y suelta 80 papeles | «Ochenta facturas en una carpeta. ¿Cuánto le has pagado a cada proveedor?» |
| 3-7 s | Contador de papeles abiertos de uno en uno, 1… 2… 3… | «Abrirlas una a una es una tarde perdida.» |
| 7-11 s | «NIVEL 1»: escribe la frase «total por proveedor» → pilas por proveedor con su total | «Nivel uno: pide el total por proveedor.» |
| 11-15 s | «NIVEL 2»: «y cuáles están sin pagar» → algunas hojas se ponen en rojo | «Nivel dos: en la misma frase, cuáles están sin pagar.» |
| 15-19 s | «NIVEL 3»: un informe con prioridades y un plan | «Nivel tres: qué hacer primero.» |
| 19-24 s | Grabación 2-2,5 s: pantalla «Analizar una carpeta» con la frase escrita | «En Nokfi abres la carpeta, escribes eso en una frase, y gasta un solo crédito aunque sean doscientos archivos.» |
| 24-27 s | La carpeta, ordenada | «¿Qué le preguntarías tú a tu carpeta? Comenta.» |

### Riesgos
- No inventar cifras del resultado: grabar en la réplica local con una carpeta de facturas de prueba y enseñar lo que
  salga de verdad.
- Los archivos se leen en el navegador, pero su texto se manda a la IA para el análisis: no decir «no sale de tu
  ordenador».

## 2 · Preparación (plan de edición aprobado)

## r037 · Plan · M5 «Dinero visualizado» (con voz) · id `m5-una-carpeta-una-frase`

- **Modelo:** M5 · Dinero visualizado (referencia `videos/4-aprobados/x023-casi-4700-si-acabara-hoy/entrega/`), montador
  `editor4.mjs` con `"piezas":"v3"` (tipo `mesa` con `pilas`: `cambios`, `mueve`, `cae`, `etiquetas`). Aquí las pilas
  son **de papeles (facturas)**, no de billetes.
- **Tema:** IA de Nokfi · analizar una carpeta entera. **Problema:** una carpeta con decenas de facturas y no saber
  cuánto le has pagado a cada proveedor ni qué queda sin pagar. **Regla de una línea:** «No preguntes cosa a cosa:
  pídelo todo en una frase.» Vale con cualquier IA.
- **Mecánica tomada de la referencia** (`youtube.com/shorts/LcrPS1-jacs`, maxmaxdata, 689 k): montaña de datos al
  principio y escalada en niveles («te subo el nivel»). Distinta de r038 (otra mecánica de la misma cuenta).
- **Duración:** ≈ 26 s. **Nokfi:** 19,5-22,5 s (≈ 75-86 %), 2,5-3 s de grabación en tarjeta con marco blanco sobre la mesa.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px): «Carpeta de ejemplo · proveedores inventados».

### Guion escena a escena (1080×1920)

Mesa 3D sencilla en perspectiva sobre fondo de estudio liso azul tinta; cámara que se acerca a cada pila. Subtítulos
arriba (y≈330); título 440-600; mesa 600-1500.

| t (s) | Frase | Título (440-600), exacto | Mesa (600-1500) |
|---|---|---|---|
| 0-3 | 1 | «80 facturas · ¿cuánto a cada proveedor?» | `objeto` `caja` «FACTURAS» (`lleno`) cae y `rompe`: los papeles se esparcen por la mesa en una montaña |
| 3-6,5 | 2 | «Una a una: una tarde» | Contador 1… 2… 3… mientras papeles sueltos se levantan de uno en uno; `objeto` `calendario` pequeño a la derecha que pasa de mañana a tarde |
| 6,5-9 | 3 | «Pídelo en una frase» | Barra de texto dibujada sobre la mesa donde se escribe la frase (letra a letra) |
| 9-12 | 4 | «NIVEL 1 · Total por proveedor» | La montaña se reparte en 4 pilas con `etiquetas`: «Proveedor A», «B», «C», «D» y su total debajo (cifras de ejemplo que sumen) |
| 12-15 | 5 | «NIVEL 2 · Sin pagar» | En dos pilas, algunos papeles se levantan y se ponen grises con la etiqueta «sin pagar» (gris oscuro `#3A4150`, nada de rojo) |
| 15-19,5 | 6 | «NIVEL 3 · Qué hacer primero» | Tres tarjetas numeradas salen de las pilas y se ordenan 1-2-3 encima de la mesa |
| 19,5-22,5 | 7 | «Un crédito · hasta 200 archivos» | Tarjeta con la grabación `carpeta-frase` |
| 22,5-26 | 8 | «¿Qué le preguntarías a tu carpeta?» | La mesa ordenada; la cámara se aleja |

Cifras de ejemplo para las pilas (que cuadren): A 1.240,00 € · B 860,50 € · C 615,20 € · D 410,00 € (total 3.125,70 €).

### Grabación de la app (nueva, 2,5-3 s)

- `carpeta-frase`: réplica local, cuenta demo, `/app/excel/carpeta`. Elegir una carpeta de **facturas inventadas**
  (unas 10-20 en PDF o texto, proveedores sin nombre real) y escribir en «¿Qué quieres saber?»: «Hazme un resumen de
  estas facturas: total por proveedor y cuáles están sin pagar». Se ve el aviso «Se van a analizar n archivos. Gastará 1
  crédito aunque se procese por partes.» No hace falta pulsar «Analizar carpeta» (no necesita IA). Si la réplica tiene
  IA, se puede añadir 1 s del informe final, solo si sus cifras coinciden con las facturas de prueba.
- Tema claro. Guardar en `fabrica/recursos/grabaciones/ia/`.

### Piezas
`mesa` + `pilas` (M5), `objeto` (`caja` con `lleno` y `rompe`, `calendario`), `nota`/tarjetas numeradas, `app` con
marco. Pilas de papel en vez de billetes: si `mesa` solo dibuja billetes, el montador lo dice antes de crear pieza
nueva (alternativa: `objeto` `factura` apiladas).

### Comprobaciones
- Hasta 200 archivos: `frontend/src/pages/FolderAnalysis.jsx:29` (`MAX_FILES = 200`); `es.js` `folder.formats` («hasta
  200 archivos · abrir la carpeta no gasta análisis»).
- 1 crédito aunque vaya por partes: `es.js` `folder.costNotice`; `backend/services/ai/analyze.js:12-13, 103-119`
  (`folder_map` + `folder`).
- El informe trae resumen, cifras clave, prioridades y plan de acción: `backend/services/ai/prompts.js` (`buildFolder`,
  línea ~420). Ruta `/app/excel/carpeta` (`frontend/src/App.jsx:115`).
- No decir que los archivos «no salen de tu ordenador»: se leen en el navegador, pero su texto va a la IA para el análisis.

### Música
`3-music-promotion.mp3` (Pixabay, corporativa ligera) al 11 %.

### Texto de la publicación
«Una carpeta con 80 facturas no se pregunta factura a factura: pídelo todo en una frase. Total por proveedor, cuáles
están sin pagar y qué hacer primero. En Nokfi abres la carpeta (hasta 200 archivos) y gasta 1 crédito aunque vaya por
partes. Carpeta de ejemplo. ¿Qué le preguntarías tú a la tuya? 👇 #autonomos #facturas #ia #productividad #nokfi»

### Texto para ElevenLabs

```
Ochenta facturas en una carpeta. ¿Cuánto le has pagado a cada proveedor?
Abrirlas una a una es una tarde perdida.
El truco: no preguntes cosa a cosa. Pídelo todo en una frase.
Nivel uno: el total por proveedor.
Nivel dos: en la misma frase, cuáles están sin pagar.
Nivel tres: qué hacer primero.
En Nokfi abres la carpeta, escribes esa frase, y gasta un solo crédito. Aunque sean doscientos archivos.
¿Qué le preguntarías tú a tu carpeta? Comenta.
```
