# r041 · Plan · S2 «Tres formas por turnos» (con voz) · id `s2-tres-formas-de-meter-una-factura`

- **Modelo:** S2 · reto por turnos (familia de `r018`/`b10`), montador `editor4.mjs` con `"piezas":"v3"` (piezas 1-4).
  Fondo marino `#0B1A33`; tarjetas blancas con texto marino; la activa en azul `#2F7FE0` con texto blanco.
- **Tema:** IA de Nokfi · lectura de facturas. **Problema:** pasar la factura de un proveedor a tus cuentas: teclearla,
  fotografiarla o pedir el archivo electrónico. **Regla de una línea:** «Si tu proveedor puede mandarte la factura
  electrónica, pídesela.» Lo bueno es la opción **sin IA**: así no pisa A3 («la IA lee, Nokfi comprueba») ni r032
  (descartado).
- **Mecánica tomada de la referencia** (`youtube.com/shorts/SelXlpLhlJs`, 107 k; solo la mecánica de turnos, sin sus
  imágenes generadas ni logos): una pregunta, tres «jugadores» que responden por turnos y voto en comentarios.
- **Jugadores (iconos propios, sin marcas):** lápiz (a mano), ojo (foto + IA), archivo `</>` (factura electrónica).
- **Duración:** ≈ 26 s. **Nokfi:** 19,5-22 s (≈ 75-85 %), 2,5 s de grabación en un `app` con
  `caja:{…, marco:"#FFFFFF", giro:2}`.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px, gris claro): «Ejemplo · factura de prueba».

## Guion escena a escena (1080×1920)

Zonas: subtítulos 290-420 (blancos con contorno, palabra que suena en `#8EC2FF`); título 440-600; escena 600-1500.
Nada se toca (`--solapes`).

| t (s) | Frase | Título (440-600), exacto | Escena (600-1500) |
|---|---|---|---|
| 0-3 | 1 | «¿Cómo la metes en tus cuentas?» | `objeto` `factura` (cab «FRA. 0147», `anim:"cae"`) cae al centro; debajo, `opciones` en fila (`fila`, 3 cajas de 280 px, y≈1180): «1 · A mano», «2 · Foto + IA», «3 · Electrónica» (sin emojis) |
| 3-7,5 | 2 | «1 · A mano» | La caja 1 se ilumina (`buena:0`) y la factura se va arriba a la izquierda (`mueve`); `apunte` (w 820, y≈760) escribe «Base `[[1.270,00]]`» y debajo «Factura: 1.240,00»; `tacha` sobre la cifra mal copiada (errata 7 ↔ 4) |
| 7,5-12 | 3 | «2 · Foto + IA» | `apunte` `limpia`; la caja 2 se ilumina; la factura vuela al centro (`mueve`, `arco`) y se convierte en una `nota` ficha «Emisor · NIF · Base · IVA · Total» con una casilla rodeada en gris (`rodea`) |
| 12-16 | 4 | «3 · Electrónica · sin IA» | La caja 3 se ilumina en azul y crece; la ficha sale entera de golpe con ✓ azul; sello `nota` «EXACTA · SIN IA» |
| 16-19,5 | 5 | «Pídele la factura electrónica» (azul `#8EC2FF`, 80 px) | Las cajas 1 y 2 `tacha` y bajan al 40 % (`opciones` `tacha:[0,1]`); queda la 3 |
| 19,5-22 | 6 | «En Nokfi entran las tres» | Grabación `import-xml` (2,5 s) en marco blanco inclinado 2° |
| 22-26 | 7 | «¿Tú cuál usas? Comenta 1, 2 o 3» | Vuelve la fila de las tres cajas, todas a tamaño normal; `golpe` suave en cada una al nombrarla |

## Grabación de la app (nueva, 2,5 s)

- `import-xml`: réplica local, cuenta demo (`backend/scripts/demo-account.js`), `/app/finanzas/libro` → «Leer
  facturas con IA» → subir `frontend/test/fixtures/einvoice/facturae.xml` (datos de prueba). Se ve la fila de revisión
  con «Factura electrónica: los datos vienen del propio archivo, sin IA.» y el aviso «Las facturas electrónicas
  (Facturae, UBL, Factur-X/ZUGFeRD en XML o PDF) se leen al instante, de forma exacta y sin gastar créditos.» No
  hace falta IA ni claves. No pulsar «Guardar». Tema claro. Guardar en `salida/video/_biblio-hd/ia/import-xml.mp4`.
  (Antes de grabar, mirar que el XML de prueba no lleve nombres ni NIF de empresas reales.)

## Piezas
`opciones` (con `fila`; si `buena` no se puede pasar de una caja a otra, iluminar con un `golpe` y un `marco` azul sobre la caja activa y dejar `buena:2` solo para el final), `objeto` (`factura`), `apunte` (`escribe`, `tacha`, `rodea`, `limpia`), `nota`, `app` con
marco, `golpe`. Todas existen (piezas4). Las tarjetas no llevan emojis de color: texto o dibujo propio en blanco/azul.

## Comprobaciones
- Lectura sin IA de XML y PDF con XML dentro: `frontend/src/components/finance/InvoiceImport.jsx:29` (`XML_EXT`), `:71`
  (`parseEmbeddedPdfInvoice`), `:88`; textos `frontend/src/i18n/es.js:1284` (`formats`, `xmlFree`) y `:1290`
  (`xmlNoPreview`). Lectura con IA de fotos y PDF: 1 crédito (`analyze.js`, tarea `invoices`).
- Sin cifras de tiempo inventadas (se quitan los «3 minutos» de la ficha). No se dice que la factura electrónica sea
  obligatoria ni se dan fechas: solo «si tu proveedor puede mandártela».

## Música
`1-chill-lofi-theme.mp3` (Pixabay, `musica-licencias.md`) al 11 %; voz a −15 LUFS.

## Texto de la publicación
«Tres formas de meter la factura de un proveedor en tus cuentas: a mano, con una foto que lee la IA o con la factura
electrónica, que trae los datos exactos y no hay que leer. Si tu proveedor puede mandártela, pídesela. ¿Tú cuál usas?
Comenta 1, 2 o 3 👇 #autonomos #facturas #facturaelectronica #ia #nokfi»

## Texto para ElevenLabs

```
Te llega la factura de un proveedor. ¿Cómo la metes en tus cuentas?
Uno: a mano. Lento. Y una cifra mal te descuadra el trimestre.
Dos: una foto, y que la lea la IA. Rápido. Pero revisa lo que ha leído.
Tres: la factura electrónica. El archivo ya trae los datos. Se leen exactos, sin IA.
La regla: si tu proveedor puede mandarte la factura electrónica, pídesela.
En Nokfi entran las tres. Y la electrónica no gasta créditos.
¿Tú cuál usas? ¿Uno, dos o tres? Comenta.
```
