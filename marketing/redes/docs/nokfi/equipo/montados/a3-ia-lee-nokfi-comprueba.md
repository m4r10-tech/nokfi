# A3 · «Micro-demo en bucle» (r005) · montado 2026-12-05

- **Vídeo:** `marketing/redes/salida/PILOTOS/a3-ia-lee-nokfi-comprueba/video.mp4` (con música) y `video-sin-musica.mp4`;
  portada `portada.png` (7,2 s, las tres facturas con sus sellos); texto en `texto.txt` (el que propone el plan).
- **Guion:** `marketing/redes/video/guiones/a3-ia-lee-nokfi-comprueba.json` (`tema: "claro"`, `bucle: true`).
  Escena nueva `tarjetas` y tema claro en `marketing/redes/video/herramientas/a1-piezas.js`.
- **Música:** Bit Shift desde 79,95 s (el drop del piloto + 4 tiempos), 12,8 s = 16 tiempos, fundidos de 60 ms al principio y al final.

## Comprobado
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

## Cambios respecto al plan / dudas
1. La grabación `extract-claro` (tema claro) es de **una** factura (`factura-017.txt`, la entrada de ejemplo); la lupa enseña
   `totals_ok` y `nif_valid` de esa. Escribir tres archivos en el Playground carácter a carácter alargaba mucho la grabación.
2. Las tarjetas ya están en su sitio en el 0 (si entraran desde abajo, el primer fotograma no sería igual al último); la
   entrada desde abajo ocurre al final (11,3-12,3 s), así que en la reproducción en bucle se ve entrar.
3. La operación sale también en la tercera factura (el plan la pide en las dos primeras).
4. En la respuesta grabada aparece `"ai_used": true` aunque es modo prueba (frontend y backend antiguos del worktree). Queda en
   la parte baja de la ventana, sin resaltar; si molesta, recortar con `crop.h` menor.
