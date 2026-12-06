# A7 · «El saldo no es lo que puedes gastar» (r026) · montado 2026-12-06

- **Vídeo:** `marketing/redes/salida/PILOTOS/r026-saldo-no-es-gastable/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (8,6 s, los cuatro paneles parados), texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/r026-saldo-no-es-gastable.json` (`a1.mjs`, sin voz, `"bucle": true`). Una sola escena `cuadricula` de 12,0 s.
- **Código:** escena `cuadricula` en `a1-piezas2.js` (archivo nuevo, se carga detrás de `a1-piezas.js`); `a1.mjs` copia `a1-piezas2.js` y tiene efectos nuevos (`ding`, `zumbido`, `clic`, `timbre`, `golpe`); `a1-pagina.html` carga `piezas2.js`. A1-A4 no cambian: fotogramas 3,1 y 17,5 s del A4 vueltos a pintar = idénticos al vídeo aprobado (diferencia de píxeles 0 en el 99 %; solo compresión).
- **Cifras:** pedidas de nuevo el 06-12-2026 a `POST /api/v1/agent/spendable_now` con una clave `nk_test_` en la réplica local (cuenta de demo, `backend/scripts/demo-account.js`, BD temporal): `cash` 8.000 · `taxes` 615 · `payables` 0 · `recurring` 605 · `cushion` 1.000 → `spendable` 5.780. Iguales a las del plan. Paneles: 8.000 / 7.385 / 6.780 / 5.780.
- **Música:** Bit Shift desde 99,15 s (tramo distinto de A1-A4), entrada y salida de 0,06 s para el bucle.

## Comprobado
- Duración 12,0 s; −14,1 LUFS integrado (sin música −14,6), LRA 0,8; blackdetect sin negros.
- Hoja de 8 fotogramas del vídeo final + 8 fotos `--foto`: título arriba (3 líneas, 362-560), cuadrícula 612-1410, línea de abajo 1432, rótulo 1530 en una línea. Nada se toca.
- El último fotograma (11,95 s) es igual que el primero: cuatro paneles a 8.000 €, escala 0,9.
- El panel 4 gira en el 9,6 y enseña la tarjeta `nokfi · spendable_now`; vuelve en el 11,6.

## Pendiente / dudas
1. La tarjeta enseña la respuesta **recortada** como pide el plan (`"spendable": 5780`…). La real lleva cada cifra dentro de un objeto (`"spendable": { "value": 5780, … }`).
2. El código de la tarjeta (27 px en un panel de 480) se lee justo en el móvil; si Mario lo quiere más grande, el giro podría ampliar el panel 4.
3. Durante el giro (≈ 9,8 y 11,8 s) el panel se ve de canto un instante: es la transición, no un fallo.
