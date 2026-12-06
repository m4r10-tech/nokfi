# A5 · «Mal / Bien: 4 fallos de factura» (r022) · montado 2026-12-06

- **Vídeo:** `marketing/redes/salida/PILOTOS/r022-factura-mal-bien/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (14,6 s: «3 · El IVA aparte»), texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/r022-factura-mal-bien.json` (`a1.mjs`, sin voz). Escenas `malbien` (intro, 4 parejas MAL/BIEN de 2,4 s, resumen, cierre) y `ventana` con la grabación.
- **Código:** escena `malbien` en `a1-piezas2.js`: factura fija (x 130, y 680, 820 × 780) en la que solo cambia un campo con fundido de 0,2 s; píldora «✗ MAL» gris `#3A4150` con borde blanco / «✓ BIEN» azul; marco gris punteado (MAL) o azul (BIEN) alrededor del campo, sin texto encima; factura anterior asomando arriba a la derecha («nº 1» → «F2026-0002»).
- **Grabación nueva:** `salida/video/_biblio-hd/a1/factura-emitida.mp4|json` (réplica local, cuenta de demo; antes de grabar, el grabador emite por la API tres facturas de ejemplo a «Empresa Cliente SL», la tercera «Diseño de logotipo» 1 × 800 €, IVA 21 %, sin retención, emitida el 3 dic con fecha de operación 28 nov → sale **F2026-0003**, el mismo número del vídeo). Se graba el detalle de la factura; lupa sobre «Factura F2026-0003».
- **Grabador:** `grabar-clips-hd.js` admite ahora `"preparar"` en el guion de grabación (llamadas a la API de la réplica antes de grabar y `{nombre.campo}` en las rutas). Solo en `marketing/redes/video/herramientas/`.
- **Música:** Bit Shift desde 111,95 s (la Music Promotion se quedó para r028, como pide su plan).

## Comprobado
- Duración 28,0 s; −14,4 LUFS integrado (sin música −16,1), LRA 3,3; sin negros.
- Hojas de fotogramas (12 + 11 fotos `--foto` + 6 tras el arreglo). Primera prueba: «Fecha de la operación» quedaba cortada en el borde de la factura y los marcos rozaban el texto → factura más alta, marcos con margen y separados entre sí; vuelto a mirar.
- Cuentas: 800 × 0,21 = 168; 800 + 168 = 968. No se citan letras del art. 6.

## Pendiente / dudas
1. El detalle de la factura en Nokfi no enseña «Fecha de la operación» (solo sale en el editor y en el PDF): la lupa va **solo al número**, no a la fecha como pedía el plan.
2. La nota «↑ el trabajo fue en noviembre» va **debajo** de la factura, no a la derecha (no cabe sin tocarla).
3. En la ventana de Nokfi se ve el resto del detalle oscurecido detrás de la lupa (estado «Pendiente», botones).
