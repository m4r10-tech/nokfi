# A14 · «Que te avise cuando pase» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `marketing/redes/salida/PILOTOS/a14-que-te-avise-cuando-pase/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a14-que-te-avise-cuando-pase.json` (sale de `video/herramientas/generar-ronda6.py`; `a1.mjs` + `a1-piezas3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** mapa de luz azul/blanco sobre marino liso (#0B1A33), sin rejilla. **Duración:** 18,0 s.
- **Sonido:** con música −14,1 LUFS, pico −3,6 dB; sin música −16,6 LUFS, pico −1,5 dB. Música: 3-music-promotion desde 18,0 s.

- Escenas: «¿Cuántas veces miras si ya te han pagado?» (flecha de recargar que gira) → «Que te avise cuando pase» → Factura cobrada (`invoice.paid`) enciende la hoja → Factura emitida (`invoice.issued`) el correo → Plazo fiscal en 7 días (`fiscal.deadline`) el chat → «No mires si ha pasado: que te avise cuando pase» → tarjeta real de Webhooks → «Webhooks reales en Pro y Max · de prueba, en todos los planes» + logo.
- Grabación nueva: `salida/video/_biblio-hd/ronda6/eventos-webhook.mp4|json` (Desarrolladores → Webhooks, modo prueba; se marcan «Factura cobrada», «Factura emitida» y «Plazo fiscal»).
- Cambios frente al plan: «Factura **cobrada**» (es el texto de la app) en vez de «Factura pagada»; el rótulo de la tarjeta dice «Nokfi Trigger en n8n · o Webhooks en Nokfi» porque la grabación es la página de Webhooks, no n8n.

## Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `a1.mjs` (como en A4).

## Dudas / defectos
1. No es bucle: empieza con el mapa apagado y acaba con el logo.
2. `video-sin-musica` a −16,6 LUFS (medio punto bajo −16; subirlo dejaría el pico por encima de −1 dB).
