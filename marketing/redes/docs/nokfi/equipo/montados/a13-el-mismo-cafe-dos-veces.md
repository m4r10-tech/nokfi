# A13 · «El mismo café dos veces» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `marketing/redes/salida/PILOTOS/a13-el-mismo-cafe-dos-veces/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a13-el-mismo-cafe-dos-veces.json` (sale de `video/herramientas/generar-ronda6.py`; `a1.mjs` + `a1-piezas3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** ilustración plana 2D sobre blanco. **Duración:** 20,0 s.
- **Sonido:** con música −14,2 LUFS, pico −1,4 dB; sin música −14,6 LUFS, pico −1,4 dB. Música: 1-chill-lofi desde 40,0 s.

- Escenas: dos tazas («¿Pagarías dos veces el mismo café?» → «Claro que no», la segunda tachada) → dos facturas 49,90 € del 3 y 6 nov → columnas Sep/Oct/Nov con «Mismo importe 2 veces en una semana» y «Sube sin avisar» → encuesta «¿Lo haces?» Sí / Aún no → «Nokfi lo marca» → «Envíaselo a quien paga sin mirar» + logo.
- La tarjeta «Fugas» es **dibujada** (no grabada): textos de la app («Posibles cargos duplicados», «mismo importe en menos de 7 días»), rótulo «Ejemplo» y pie «Tarjeta dibujada con los textos de la app · ejemplo». No se tocó el backend.
- Importes con «Importes de ejemplo» / «Ejemplo · mismo importe, a 3 días».

## Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `a1.mjs` (como en A4).

## Dudas / defectos
1. Arreglados antes del render: la raya de la barra de la encuesta cruzaba «Aún no» (quitada) y el marco azul de la tarjeta tocaba el texto (más margen).
