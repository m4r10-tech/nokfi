# A11 · «Que la haga el pedido» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `marketing/redes/salida/PILOTOS/a11-que-la-haga-el-pedido/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a11-que-la-haga-el-pedido.json` (sale de `video/herramientas/generar-ronda6.py`; `a1.mjs` + `a1-piezas3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** tipográfico sobre blanco liso. **Duración:** 14,4 s.
- **Sonido:** con música −14,1 LUFS, pico −4,6 dB; sin música −16,3 LUFS, pico −2,3 dB. Música: 5-technology-synthpop desde 10,0 s; corte en seco de todo el sonido en 7,2-7,6 s (`silencios`).

- Bucle: el primer y el último fotograma son iguales (PSNR 58,7 dB, solo compresión). El texto de empalme acaba 0,07 s antes del final.
- Escenas: pila de tareas por pedido (n.º 37 → 40, cada vez más rápida: filas a 0,26 s y luego 0,1 s) → 0,4 s en blanco (pausa buscada, no es negro) → «O que la factura la haga el pedido» → Pedido pagado → Factura emitida → PDF enviado con ✓ → «n8n + Nokfi» → logo.
- Rótulo del logo: «Claves reales en Pro y Max · prueba con clave de prueba».

## Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `a1.mjs` (como en A4).

## Dudas / defectos
1. El rótulo bajo el logo es pequeño (30 px): se lee, pero va justo.
