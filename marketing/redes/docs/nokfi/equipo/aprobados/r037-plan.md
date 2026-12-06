# r037 · Plan · M5 «Dinero visualizado» (con voz) · id `m5-una-carpeta-una-frase`

- **Modelo:** M5 · Dinero visualizado (referencia `salida/PILOTOS/x023-casi-4700-si-acabara-hoy-v3/`), montador
  `editor4.mjs` con `"piezas":"v3"` (tipo `mesa` con `pilas`: `cambios`, `mueve`, `cae`, `etiquetas`). Aquí las pilas
  son **de papeles (facturas)**, no de billetes.
- **Tema:** IA de Nokfi · analizar una carpeta entera. **Problema:** una carpeta con decenas de facturas y no saber
  cuánto le has pagado a cada proveedor ni qué queda sin pagar. **Regla de una línea:** «No preguntes cosa a cosa:
  pídelo todo en una frase.» Vale con cualquier IA.
- **Mecánica tomada de la referencia** (`youtube.com/shorts/LcrPS1-jacs`, maxmaxdata, 689 k): montaña de datos al
  principio y escalada en niveles («te subo el nivel»). Distinta de r038 (otra mecánica de la misma cuenta).
- **Duración:** ≈ 26 s. **Nokfi:** 19,5-22,5 s (≈ 75-86 %), 2,5-3 s de grabación en tarjeta con marco blanco sobre la mesa.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px): «Carpeta de ejemplo · proveedores inventados».

## Guion escena a escena (1080×1920)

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

## Grabación de la app (nueva, 2,5-3 s)

- `carpeta-frase`: réplica local, cuenta demo, `/app/excel/carpeta`. Elegir una carpeta de **facturas inventadas**
  (unas 10-20 en PDF o texto, proveedores sin nombre real) y escribir en «¿Qué quieres saber?»: «Hazme un resumen de
  estas facturas: total por proveedor y cuáles están sin pagar». Se ve el aviso «Se van a analizar n archivos. Gastará 1
  crédito aunque se procese por partes.» No hace falta pulsar «Analizar carpeta» (no necesita IA). Si la réplica tiene
  IA, se puede añadir 1 s del informe final, solo si sus cifras coinciden con las facturas de prueba.
- Tema claro. Guardar en `salida/video/_biblio-hd/ia/`.

## Piezas
`mesa` + `pilas` (M5), `objeto` (`caja` con `lleno` y `rompe`, `calendario`), `nota`/tarjetas numeradas, `app` con
marco. Pilas de papel en vez de billetes: si `mesa` solo dibuja billetes, el montador lo dice antes de crear pieza
nueva (alternativa: `objeto` `factura` apiladas).

## Comprobaciones
- Hasta 200 archivos: `frontend/src/pages/FolderAnalysis.jsx:29` (`MAX_FILES = 200`); `es.js` `folder.formats` («hasta
  200 archivos · abrir la carpeta no gasta análisis»).
- 1 crédito aunque vaya por partes: `es.js` `folder.costNotice`; `backend/services/ai/analyze.js:12-13, 103-119`
  (`folder_map` + `folder`).
- El informe trae resumen, cifras clave, prioridades y plan de acción: `backend/services/ai/prompts.js` (`buildFolder`,
  línea ~420). Ruta `/app/excel/carpeta` (`frontend/src/App.jsx:115`).
- No decir que los archivos «no salen de tu ordenador»: se leen en el navegador, pero su texto va a la IA para el análisis.

## Música
`3-music-promotion.mp3` (Pixabay, corporativa ligera) al 11 %.

## Texto de la publicación
«Una carpeta con 80 facturas no se pregunta factura a factura: pídelo todo en una frase. Total por proveedor, cuáles
están sin pagar y qué hacer primero. En Nokfi abres la carpeta (hasta 200 archivos) y gasta 1 crédito aunque vaya por
partes. Carpeta de ejemplo. ¿Qué le preguntarías tú a la tuya? 👇 #autonomos #facturas #ia #productividad #nokfi»

## Texto para ElevenLabs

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
