# 068-tres-formas-de-meter-una-factura · plan

Lo que sigue junta la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## «Las IA deciden» por turnos: tres formas de meter una factura en tus cuentas, ¿cuál usas?, con voz

### Referencias
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/SelXlpLhlJs` «Encuentras una cartera con 500€… ¿te la quedas? 💸 Las IAs deciden» | Raptor Gamesxd2 | 107.341 | 2026-12-05 | 132 s |
| `youtube.com/shorts/2SDdihAdqoU` «Tu Padre no pudo venir a tu partido... que harias? IA's reaccionan» (misma serie, no analizado) | Raptor Gamesxd2 | 284.700 | 2026-12-05 | 150 s |

La serie de esa cuenta saca 100-300 k en un día. Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. **Usa imágenes
generadas, logos de marcas y memes con personas: de ahí solo se toma la mecánica de turnos.**

### Mecánica segundo a segundo (SelXlpLhlJs)
| Tiempo | Qué pasa |
|---|---|
| 0-10 s | El dilema en viñetas con palabras grandes: «Encuentras una… quinientos euros… DNI de una… tu amigo te… ¿qué harías?» |
| 10-12 s | Aparece a la izquierda una **barra vertical con seis iconos** (los «jueces»); el que habla va **rodeado en rojo** |
| 12-40 s | Turno 1: su respuesta en viñetas, palabra a palabra arriba |
| 40-110 s | Turnos 2-6: cada uno responde distinto; entre turnos, memes de reacción |
| 110-132 s | El último turno, épico; texto de la publicación: «Comenta qué IA tiene razón» |

### Por qué engancha
- Una pregunta y varias respuestas por turnos: el espectador espera a ver si alguien dice lo que él piensa.
- La barra de turnos dice cuánto falta.
- Se vota en comentarios.

### Problema que resuelve
Saber qué es lo más rápido y fiable para pasar las facturas de proveedores a tus cuentas: teclearlas, que las lea una IA
o pedir el archivo electrónico.

### Aplicación a Nokfi CON VOZ: «Tres formas de meter una factura. ¿Cuál usas tú?»
Funciones: **facturas electrónicas sin IA** (XML Facturae/UBL/CII y PDF Factur-X: «al instante, de forma exacta y sin
gastar créditos») frente a **lectura con IA** de fotos y PDF (1 crédito, campos dudosos marcados).
Código: `frontend/src/components/finance/InvoiceImport.jsx` (`XML_EXT`, `parseEInvoiceXml`, `parseEmbeddedPdfInvoice`),
`frontend/src/i18n/es.js` (`finance.import.xmlFree`, `xmlNoPreview`: «los datos vienen del propio archivo, sin IA»),
`frontend/src/utils/invoiceDoubts.js`.

Sin marcas ni logos: los tres «jugadores» son iconos propios: un **lápiz** (a mano), un **ojo** (la IA lee la foto) y un
**archivo `</>`** (factura electrónica). Barra de turnos a la izquierda con el activo rodeado en azul Nokfi.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Factura de un proveedor que cae; «¿CÓMO LA METES EN TUS CUENTAS?» | «Te llega una factura de un proveedor. ¿Cómo la metes en tus cuentas?» |
| 3-8 s | Turno 1, el lápiz: cronómetro, 3 minutos, una errata en rojo | «Uno: a mano. Tres minutos y alguna errata.» |
| 8-14 s | Turno 2, el ojo: una foto se convierte en ficha en segundos; un campo en naranja «por revisar» | «Dos: una foto y que la lea la IA. Segundos. Pero hay que revisar lo que marque.» |
| 14-20 s | Turno 3, el archivo `</>`: la ficha sale entera, con check; «EXACTA · SIN IA» | «Tres, la que casi nadie usa: pídele al proveedor la factura electrónica. El archivo ya trae los datos: se leen exactos, sin IA.» |
| 20-23 s | Regla: «Pídele el XML» | «La regla: si tu proveedor puede mandarte la factura electrónica, pídesela.» |
| 23-27 s | Grabación 2 s: aviso «Las facturas electrónicas… se leen al instante, de forma exacta y sin gastar créditos» | «En Nokfi entran las tres. Y la electrónica no gasta créditos.» |
| 27-30 s | La barra de turnos con los tres iconos | «¿Tú cuál usas? ¿Uno, dos o tres? Comenta.» |

### Riesgos
- Toca la lectura de facturas, como «No copies la factura a mano» y A3: el ángulo aquí es **qué formato pedir al proveedor**, y lo bueno es la
  opción **sin IA**. Si el revisor aprueba «No copies la factura a mano», quizá sobra uno de los dos.
- No decir que la factura electrónica es obligatoria hoy para todos (la de B2B tiene calendario propio; el revisor no
  debe tocar esas fechas). Solo «si tu proveedor puede mandártela».
- Los «3 minutos» de teclear son una estimación: rótulo «ejemplo» o quitar la cifra.

## 2 · Preparación (plan de edición aprobado)

## Plan · S2 «Tres formas por turnos» (con voz) · id `068-tres-formas-de-meter-una-factura`

- **Modelo:** S2 · reto por turnos (familia de `066`/`067`), montador `con-voz.mjs` con `"piezas":"v3"` (piezas 1-4).
  Fondo marino `#0B1A33`; tarjetas blancas con texto marino; la activa en azul `#2F7FE0` con texto blanco.
- **Tema:** IA de Nokfi · lectura de facturas. **Problema:** pasar la factura de un proveedor a tus cuentas: teclearla,
  fotografiarla o pedir el archivo electrónico. **Regla de una línea:** «Si tu proveedor puede mandarte la factura
  electrónica, pídesela.» Lo bueno es la opción **sin IA**: así no pisa A3 («la IA lee, Nokfi comprueba») ni «No copies la factura a mano»
  (descartado).
- **Mecánica tomada de la referencia** (`youtube.com/shorts/SelXlpLhlJs`, 107 k; solo la mecánica de turnos, sin sus
  imágenes generadas ni logos): una pregunta, tres «jugadores» que responden por turnos y voto en comentarios.
- **Jugadores (iconos propios, sin marcas):** lápiz (a mano), ojo (foto + IA), archivo `</>` (factura electrónica).
- **Duración:** ≈ 26 s. **Nokfi:** 19,5-22 s (≈ 75-85 %), 2,5 s de grabación en un `app` con
  `caja:{…, marco:"#FFFFFF", giro:2}`.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px, gris claro): «Ejemplo · factura de prueba».

### Guion escena a escena (1080×1920)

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

### Grabación de la app (nueva, 2,5 s)

- `import-xml`: réplica local, cuenta demo (`backend/scripts/demo-account.js`), `/app/finanzas/libro` → «Leer
  facturas con IA» → subir `frontend/test/fixtures/einvoice/facturae.xml` (datos de prueba). Se ve la fila de revisión
  con «Factura electrónica: los datos vienen del propio archivo, sin IA.» y el aviso «Las facturas electrónicas
  (Facturae, UBL, Factur-X/ZUGFeRD en XML o PDF) se leen al instante, de forma exacta y sin gastar créditos.» No
  hace falta IA ni claves. No pulsar «Guardar». Tema claro. Guardar en `biblioteca/grabaciones/ia/import-xml.mp4`.
  (Antes de grabar, mirar que el XML de prueba no lleve nombres ni NIF de empresas reales.)

### Piezas
`opciones` (con `fila`; si `buena` no se puede pasar de una caja a otra, iluminar con un `golpe` y un `marco` azul sobre la caja activa y dejar `buena:2` solo para el final), `objeto` (`factura`), `apunte` (`escribe`, `tacha`, `rodea`, `limpia`), `nota`, `app` con
marco, `golpe`. Todas existen (`piezas/con-voz/v4.js`). Las tarjetas no llevan emojis de color: texto o dibujo propio en blanco/azul.

### Comprobaciones
- Lectura sin IA de XML y PDF con XML dentro: `frontend/src/components/finance/InvoiceImport.jsx:29` (`XML_EXT`), `:71`
  (`parseEmbeddedPdfInvoice`), `:88`; textos `frontend/src/i18n/es.js:1284` (`formats`, `xmlFree`) y `:1290`
  (`xmlNoPreview`). Lectura con IA de fotos y PDF: 1 crédito (`analyze.js`, tarea `invoices`).
- Sin cifras de tiempo inventadas (se quitan los «3 minutos» de la ficha). No se dice que la factura electrónica sea
  obligatoria ni se dan fechas: solo «si tu proveedor puede mandártela».

### Música
`chill-lofi-theme.mp3` (Pixabay, `licencias.md`) al 11 %; voz a −15 LUFS.

### Texto de la publicación
«Tres formas de meter la factura de un proveedor en tus cuentas: a mano, con una foto que lee la IA o con la factura
electrónica, que trae los datos exactos y no hay que leer. Si tu proveedor puede mandártela, pídesela. ¿Tú cuál usas?
Comenta 1, 2 o 3 👇 #autonomos #facturas #facturaelectronica #ia #nokfi»

### Texto para ElevenLabs

```
Te llega la factura de un proveedor. ¿Cómo la metes en tus cuentas?
Uno: a mano. Lento. Y una cifra mal te descuadra el trimestre.
Dos: una foto, y que la lea la IA. Rápido. Pero revisa lo que ha leído.
Tres: la factura electrónica. El archivo ya trae los datos. Se leen exactos, sin IA.
La regla: si tu proveedor puede mandarte la factura electrónica, pídesela.
En Nokfi entran las tres. Y la electrónica no gasta créditos.
¿Tú cuál usas? ¿Uno, dos o tres? Comenta.
```
