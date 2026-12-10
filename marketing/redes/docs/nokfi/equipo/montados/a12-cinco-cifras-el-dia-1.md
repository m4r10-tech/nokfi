# A12 · «Cinco cifras el día 1» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `marketing/redes/salida/PILOTOS/a12-cinco-cifras-el-dia-1/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a12-cinco-cifras-el-dia-1.json` (sale de `video/herramientas/generar-ronda6.py`; `a1.mjs` + `a1-piezas3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** maqueta 3D del móvil sobre fondo claro (#EEF2F8). **Duración:** 22,0 s.
- **Sonido:** con música −14,5 LUFS, pico −1,7 dB (salía a −13,8: bajé 0,6 dB solo el audio de `video.mp4`; el vídeo se copia); sin música −15,2 LUFS, pico −1,5 dB. Música: 4-tokyo-sunset desde 14,0 s.

- Escenas: «Día 1. ¿Cómo cerraste el mes?» (móvil apagado cae) → «¿Dos horas de hoja de cálculo?» (hoja que se alarga y reloj «2 h · Ejemplo») → «Mejor: cinco cifras» (el móvil se despieza en 5 capas, cada una con su etiqueta: Resultado del mes, Impuestos del trimestre, Lo que te deben, Gastos fijos, Próximo plazo) → aviso «Tu resumen del mes» a las 08:30 → «Sin IA · en todos los planes» con la tarjeta real de Ajustes.
- Grabación nueva: `salida/video/_biblio-hd/ronda6/ajuste-resumen.mp4|json` (réplica local, cuenta demo; Ajustes → «Resumen mensual por email»).
- Pies: «Sin cifras: el correo trae las tuyas» y «Ajustes → Resumen mensual por email».

## Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `a1.mjs` (como en A4).

## Dudas / defectos
1. Las etiquetas de las capas se ven pequeñas en la hoja de contacto (32 px en el vídeo: se leen en el móvil).
