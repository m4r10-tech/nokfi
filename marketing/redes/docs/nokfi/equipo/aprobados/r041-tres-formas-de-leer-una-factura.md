# r041 · «Las IA deciden» por turnos: tres formas de meter una factura en tus cuentas, ¿cuál usas?, con voz

## Referencias
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/SelXlpLhlJs` «Encuentras una cartera con 500€… ¿te la quedas? 💸 Las IAs deciden» | Raptor Gamesxd2 | 107.341 | 2026-12-05 | 132 s |
| `youtube.com/shorts/2SDdihAdqoU` «Tu Padre no pudo venir a tu partido... que harias? IA's reaccionan» (misma serie, no analizado) | Raptor Gamesxd2 | 284.700 | 2026-12-05 | 150 s |

La serie de esa cuenta saca 100-300 k en un día. Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. **Usa imágenes
generadas, logos de marcas y memes con personas: de ahí solo se toma la mecánica de turnos.**

## Mecánica segundo a segundo (SelXlpLhlJs)
| Tiempo | Qué pasa |
|---|---|
| 0-10 s | El dilema en viñetas con palabras grandes: «Encuentras una… quinientos euros… DNI de una… tu amigo te… ¿qué harías?» |
| 10-12 s | Aparece a la izquierda una **barra vertical con seis iconos** (los «jueces»); el que habla va **rodeado en rojo** |
| 12-40 s | Turno 1: su respuesta en viñetas, palabra a palabra arriba |
| 40-110 s | Turnos 2-6: cada uno responde distinto; entre turnos, memes de reacción |
| 110-132 s | El último turno, épico; texto de la publicación: «Comenta qué IA tiene razón» |

## Por qué engancha
- Una pregunta y varias respuestas por turnos: el espectador espera a ver si alguien dice lo que él piensa.
- La barra de turnos dice cuánto falta.
- Se vota en comentarios.

## Problema que resuelve
Saber qué es lo más rápido y fiable para pasar las facturas de proveedores a tus cuentas: teclearlas, que las lea una IA
o pedir el archivo electrónico.

## Aplicación a Nokfi CON VOZ: «Tres formas de meter una factura. ¿Cuál usas tú?»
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

## Riesgos
- Toca la lectura de facturas, como r032 y A3: el ángulo aquí es **qué formato pedir al proveedor**, y lo bueno es la
  opción **sin IA**. Si el revisor aprueba r032, quizá sobra uno de los dos.
- No decir que la factura electrónica es obligatoria hoy para todos (la de B2B tiene calendario propio; el revisor no
  debe tocar esas fechas). Solo «si tu proveedor puede mandártela».
- Los «3 minutos» de teclear son una estimación: rótulo «ejemplo» o quitar la cifra.
