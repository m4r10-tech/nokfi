# Piezas 5 · lote 11 (IA de Nokfi, ronda 5) · montador, 2026-12-08

Piezas para los planes r034, r037, r038, r040 y r041 (esperan la voz). Archivo nuevo
`video/herramientas/editor4-piezas5.js`, cargado por `editor4.mjs` detrás de piezas4 con `"piezas": "v3"`.
**Solo cambian algo si el guion usa los parámetros nuevos**: sin ellos, opciones, mesa y móvil llaman al código de antes.
No hay vídeos montados (faltan las voces): solo fotogramas de prueba.

## Piezas

| Pieza | Parámetros nuevos | Para |
|---|---|---|
| `opciones` | pasos `{en, activa: i}` (la tarjeta se ilumina en azul **sin ✓**; la anterior se apaga en 0,3 s: la luz «pasa» de una a otra) · `{en, buena: [i…]}` (varias con ✓ a la vez) · `{en, apaga: 1}` (todas a blanco) · `{en, golpe: i \| [i…]}` (bote suave al nombrarla; suena «golpe») | r041 (1 → 2 → 3 por turnos; `buena: 2` al final; `golpe` en el cierre), r038 (fila Nombre/Cifra/Fecha: `buena: 1` y luego `buena: [0,1,2]`) |
| `objeto` forma `calculadora` | `txt` va en la pantalla (`tamTxt` para cifras largas); vale `tiembla` y `{en, txt}` | r034 (calculadora con «?») |
| `hojaCalculo` (tipo nuevo) | `x`, `y`, `w` 760, `nFilas` 8, `alto` 62 (fila), `cols`, `anchos`, `datos`, `total`, `tam` 34, `altoMax` 860, `giro`. Pasos: `{en, alarga: n}` (crece hacia abajo; con muchas filas se ve como hoja de lejos, con barras) · `{en, foco: [desde, hasta], txt}` (oscurece el resto, marco azul claro y etiqueta blanca) · `{en, foco: null}` · `{en, total: '…'}` (cambia y tiembla; `quieto: true` sin temblor) · `{en, ok: 1}` (✓ a la derecha del total) · `{en, formula: '=SUMA(B2:B2000)'}` (se escribe en la barra fx) | r034 (hoja azul con cuadrícula blanca, total que cambia, foco «solo mira esto», fórmula y ✓) |
| `mesa` con `papel: true` | pilas de **facturas** (hojas en 3D isométrico, «FACTURA» y «EJEMPLO», sin cifras) en vez de billetes. Por pila, además de lo de siempre (`n`, `cambios`, `mueve` con `dur`, `cae`, `semilla`, `de`): `desorden` 0-1 (montaña revuelta) y `grises: [{en, n}]` (las n de arriba se levantan y se ponen grises: «sin pagar») | r037 (montaña de 80 → 4 pilas; nivel 2 con grises) |
| `movil` | `pantallas: [{en, tipo: 'subir' \| 'nube' \| 'nada', cuenta: [{en, n}], txt}]` (subir: factura con cliente/NIF/importe difuminados y botón «Subir»; nube: hojas que vuelan a una nube y contador con «facturas»; nada: vuelve el bloqueo). En `notis`: `icono: 'pregunta'` (cuadro azul con «?») y `ok: en` (✓ azul a la derecha) | r040 |

`editor4.mjs`: carga piezas5 y resuelve las anclas de `pilas[].grises[].en`, `notis[].ok` y `pantallas[].en` /
`pantallas[].cuenta[].en`.

## Comprobaciones

- **Sin cambios en lo aprobado:** fotogramas de V1 y x031-v3 a 2 · 8,5 · 15 · 22 · 30 · 37 s con el código de antes y el
  nuevo, **idénticos píxel a píxel** (md5 de los píxeles decodificados).
- Fotogramas de prueba en `pruebas/piezas5-*.jpg` (guion `pruebas/prueba-piezas5.json`, generado con
  `pruebas/generar-prueba-piezas5.py`; su `video/voz/prueba-piezas5.tiempos.json` temporal ya está borrado). Revisados a ojo.
- No se ha pasado `--solapes` ni se ha oído el sonido (no hubo montaje completo).

## Avisos para montar

- `hojaCalculo` usa `nFilas`, **no** `filas`: editor4.mjs trata `filas` como lista de pasos y falla.
- `opciones` en `fila` con letras («1 · A mano») deja poco sitio al texto con 3 cajas en 900 px: mejor sin letra
  («A mano») o con `\n` («1\nA mano»), o `tam` ≈ 44.
- `hojaCalculo` a 2.000 filas: el foco debe abarcar bastantes filas (p. ej. `[0, 300]`) para verse «un trozo»; tiene alto
  mínimo de 140 px. La ✓ del total sale 104 px a la derecha de la hoja: dejar sitio.
- Notificaciones del móvil: con ✓, el texto tiene menos ancho; si la segunda línea es larga, `alto: 230` en esa noti.
- `mesa` con `papel`: todas sus pilas son de papel (no mezcla con billetes).
- Las «tres tarjetas numeradas que salen de las pilas» (r037) y la «barra de texto» (r037, `busca`) ya existían.
- Mascota: `duda`, `ok` y `susto` sí son poses de la **mascota** (M1); no del monigote.
