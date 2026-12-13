# 020-ia-lee-nokfi-comprueba · plan

Código de la investigación: `r005`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## Micro-demo de interfaz en 11 segundos

- **Enlace:** `youtube.com/shorts/y0DMsRT2U1U`, «SaaS product demo video (UI animation)», Motion Swell. **396.855 visualizaciones**, **2025-08-25**, 11 s, canal de **2,4 k** (2026-12-05). Solo vista la miniatura grande y una hoja pequeña: mecánica en parte **supuesta**.
- **Mecánica:**
  - 0-2 s: degradado azul a celeste y tres tarjetas blancas redondeadas apiladas, cada una con icono, nombre de archivo y «Analyzing…».
  - Desarrollo (supuesto): las tarjetas cambian de estado, se reordenan y dejan paso a un panel con el resultado, siempre centrado y con margen.
  - Final: el panel queda quieto y vuelve a empezar (bucle de 11 s).
- **Por qué engancha:** cabe entero antes de deslizar (repeticiones), casi nada que leer, espera mínima, interfaz limpia.
- **Aplicación a Nokfi (A1 corto):** «La IA lee; Nokfi comprueba las cuentas»: «factura-proveedor.pdf · Leyendo…», «ticket-gasolina.jpg · Leyendo…», «factura-cliente.pdf · Leyendo…» → «✓ Base 100 · IVA 21 · Total 121 · cuadra» → resumen del trimestre real en tarjeta con margen. Variante API: `POST /invoices` → «201 · cifras comprobadas».
- **Riesgos:** el mensaje debe caber en 5 palabras; enseñar la lectura de facturas tal y como funciona (confirmar en producción); conviene ver el original en movimiento.

## 2 · Preparación (plan de edición aprobado)

## r005 · Plan · A3 «Micro-demo en bucle» (sin voz)

- **Modelo:** A3 · Micro-demo en bucle (familia A1, sin voz). Nuevo por: 12,8 s, **fondo claro** (degradado azul Nokfi
  a celeste muy claro, no la rejilla negra del A1), tarjetas blancas centradas con margen, casi nada que leer y el
  último fotograma igual al primero para que se vea varias veces seguidas.
- **Tema:** «La IA lee. Nokfi comprueba.» (tema pendiente «Cifras comprobadas»): tres facturas se leen y Nokfi comprueba
  las cuentas de cada una sin IA.
- **Gancho (0-1,6 s):** tres tarjetas apiladas con «Leyendo…» y una barra que avanza; arriba «La IA lee.»
- **Duración:** 12,8 s (16 tiempos de 0,8 s con Bit Shift; o music-promotion.mp3 si su tempo cuadra). Corte del
  audio también en bucle: elegir un tramo de 12,8 s que empalme (fundido de 60 ms al principio y al final).
- **Rótulo fijo** abajo (y≈1530): «Datos de ejemplo · modo prueba».

### Guion escena a escena

Arriba solo dos frases en todo el vídeo, en la zona de título (y 440-600), 96 px, marino `#0B1A33` sobre el claro.
Nada en 290-420 salvo la etiqueta mono (`// FACTURAS`, azul `#1456A2`, y≈330).

| t (s) | Texto arriba (exacto) | Qué se ve y cómo se mueve | Sonido |
|---|---|---|---|
| 0-1,6 | «La IA *lee*.» | Tres tarjetas blancas (r 28 px, sombra suave, 860 × 200, en y 700 / 940 / 1180) entran de una en una desde abajo, inclinadas 6° en X que se enderezan. Cada una: icono de documento, nombre (`factura-017.txt`, `asesoria-sept.txt`, `luz-agosto.txt`) y «Leyendo…» con barra azul que se llena. | tres «tic» |
| 1,6-4,8 | igual | Al llenarse cada barra (1,6 / 2,4 / 3,2 s), la tarjeta se abre en altura y aparecen sus cifras (una línea por cifra, mono): **Recambios Norte** — Base 842,10 € · IVA 21 % 176,84 € · Total 1.018,94 €; **Asesoría Martín** — Base 120,00 € · IVA 25,20 € · Retención −18,00 € · Total 127,20 €; **Energía Sur** — Base 210,50 € · IVA 44,21 € · Total 254,71 €. Las tarjetas se separan para que **nada se toque** (pasan a y 640 / 930 / 1220, alto 260). | un «blip» por cifra, muy bajo |
| 4,8-8,0 | «Nokfi *comprueba*.» (corte con desplazamiento, como el A1) | Una línea de luz azul baja por las tres tarjetas (escáner). A su paso, en cada tarjeta, una fila de cuatro sellos: «Cuadra el total ✓», «NIF ✓», «Fecha ✓», «IVA 21 % ✓» (azul `#2F7FE0` con texto blanco; nunca verde). La operación de la primera se escribe un instante: «842,10 + 176,84 = 1.018,94». En la segunda: «120 + 25,20 − 18 = 127,20». | `impacto` suave en cada sello |
| 8,0-11,2 | igual | Las tres tarjetas se apilan y se van al fondo; entra la ventana de la app (tarjeta con margen, 860 px, marco blanco) con la grabación `extract`: la respuesta del Playground bajando hasta `"checks"`; lupa sobre `"totals_ok": true` y `"nif_valid": true` (pieza `.lupa` del A1, adaptada a claro). | `zas` + `impacto` |
| 11,2-12,8 | «La IA *lee*.» vuelve | La ventana sale hacia arriba y las tres tarjetas vacías con «Leyendo…» quedan exactamente en la posición de 0,2 s: **último fotograma = primero**. Sin logo ni cierre (va en el texto de la publicación y en la portada). | fundido que empalma |

Texto de la publicación (propuesta): «La IA lee tus facturas. Nokfi comprueba las cuentas con reglas fijas: que base,
IVA y retención cuadren con el total, el NIF, la fecha y el tipo de IVA. Pruébalo con una clave de prueba en cualquier
plan; claves reales en Pro y Max. Datos de ejemplo.»

### Grabaciones de la app

- `extract` (nueva, igual que en el plan r002; se graba una vez para los dos): réplica local, cuenta de demo,
  `/app/dev/playground` → `#pg-op` = `invoices.extract`, modo Prueba. Para que salgan las **tres** facturas, cambiar la
  entrada a tres archivos de texto (`factura-017.txt`, `asesoria-sept.txt`, `luz-agosto.txt`): en prueba la respuesta
  da las tres facturas de ejemplo en ese orden. Ejecutar, bajar hasta el primer `"checks"` (marca `res`).
- Versión clara de la app (tema `light`) para que case con el fondo claro.

### Piezas de montaje

- **Nuevo tema claro en `piezas/sin-voz/pagina.html`**: `g.tema = "claro"` → `fondo()` pinta un degradado `#2F7FE0` → `#DCEBFD`
  con puntos de luz suaves en vez de rejilla; `#lineas` en `#0B1A33` con acento `#1456A2`; `#vin` sin oscurecer.
- **Escena nueva `tarjetas`**: `{ tipo: "tarjetas", ini, fin, items: [{ nombre, lineas: [[texto, importe]], sellos: [...], operacion }], fases: { lee, cifras, escaner, apila } }`
  con tarjetas DOM (texto real, nada de imágenes), barras de progreso, sellos y la línea de escáner. Posiciones fijas de
  la tabla de arriba para que no se toquen.
- Escena `ventana` del A1 para la grabación (con `lupa`), con marco blanco en tema claro.
- **Bucle**: `sin-voz.mjs` debe pintar `t = total` igual que `t = 0` (comprobar con `--foto 0 12.79`) y no añadir cola.

### Comprobaciones hechas en el código

- Cifras de las tres facturas: `backend/services/testMode.js:84-86` (`INVOICES`); se devuelven en el orden de los
  archivos (`testMode.js:90-94`). Comprobadas: 842,10 × 21 % = 176,84 y 842,10 + 176,84 = 1.018,94; 120 + 25,20 − 18 =
  127,20; 210,50 + 44,21 = 254,71.
- Qué comprueba Nokfi y cómo (sin IA): `backend/services/invoiceChecks.js:44-71`: total (base + IVA − retención, margen
  0,05 €, `:49`), NIF/CIF con su dígito de control (`:16`, `:55`), fecha (`:60-63`), tipo de IVA conocido (`:41`, `:68`).
  Se aplica a toda factura leída: `backend/routes/v1.js:227,241`.
- En modo prueba no se usa la IA ni se gasta crédito: `backend/routes/v1.js:234`; `docs/api.md` §11.
- En real la lectura sí usa IA y créditos (`routes/v1.js:236`): por eso el vídeo dice «La IA lee», y no «sin IA».
- Lee PDF, imagen o texto (con IA) y XML sin IA: `docs/api.md` §11 («Facturas recibidas»).

## 3 · Montaje (notas)

## A3 · «Micro-demo en bucle» (r005) · montado 2026-12-05

- **Vídeo:** `videos/4-aprobados/020-ia-lee-nokfi-comprueba/entrega/video.mp4` (con música) y `video-sin-musica.mp4`;
  portada `portada.png` (7,2 s, las tres facturas con sus sellos); texto en `texto.txt` (el que propone el plan).
- **Guion:** `videos/4-aprobados/020-ia-lee-nokfi-comprueba/guion.json` (`tema: "claro"`, `bucle: true`).
  Escena nueva `tarjetas` y tema claro en `marketing/fabrica/montar/piezas/sin-voz/v1.js`.
- **Música:** Bit Shift desde 79,95 s (el drop del piloto + 4 tiempos), 12,8 s = 16 tiempos, fundidos de 60 ms al principio y al final.

### Comprobado
- Duración 12,8 s; −14,3 LUFS, pico −1,4 dBFS, LRA 0,6; blackdetect sin negros.
- 16 fotogramas del vídeo final mirados (0,1 a 12,75) y unas 25 fotos más con `--foto`.
- **Bucle:** foto 0 y 12,77 iguales salvo el cursor que parpadea en la etiqueta: tres tarjetas vacías con «Leyendo…» y la barra a cero.
- Cifras de `backend/services/testMode.js:84-86`; los tres `checks` salen `true` y sin avisos (lo comprobé ejecutando
  `sampleInvoices`). Operaciones: 842,10 + 176,84 = 1.018,94 · 120 + 25,20 − 18 = 127,20 · 210,50 + 44,21 = 254,71.
- Sellos azules (#2F7FE0), nunca verdes. Fondo claro (blanco azulado arriba → azul Nokfi abajo) para que el título marino tenga
  contraste: el plan decía «azul a celeste» y con el azul arriba el marino no se leía bien.
- Nada superpuesto: las tarjetas no se tocan (posiciones fijas que solo crecen hacia su hueco), los cambios de texto van uno tras
  otro (sin fundido cruzado), al apilarse cada tarjeta se va al fondo en su sitio, y la ventana entra y sale por el fondo
  (no cruza ni el título ni el rótulo).

### Cambios respecto al plan / dudas
1. La grabación `extract-claro` (tema claro) es de **una** factura (`factura-017.txt`, la entrada de ejemplo); la lupa enseña
   `totals_ok` y `nif_valid` de esa. Escribir tres archivos en el Playground carácter a carácter alargaba mucho la grabación.
2. Las tarjetas ya están en su sitio en el 0 (si entraran desde abajo, el primer fotograma no sería igual al último); la
   entrada desde abajo ocurre al final (11,3-12,3 s), así que en la reproducción en bucle se ve entrar.
3. La operación sale también en la tercera factura (el plan la pide en las dos primeras).
4. En la respuesta grabada aparece `"ai_used": true` aunque es modo prueba (frontend y backend antiguos del worktree). Queda en
   la parte baja de la ventana, sin resaltar; si molesta, recortar con `crop.h` menor.
