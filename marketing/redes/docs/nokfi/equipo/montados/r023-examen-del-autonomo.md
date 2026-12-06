# A6 · «Examen del autónomo» (r023) · montado 2026-12-06

- **Vídeo:** `marketing/redes/salida/PILOTOS/r023-examen-del-autonomo/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (7,0 s: pregunta 1 respondida), texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/r023-examen-del-autonomo.json` (`a1.mjs`, sin voz). Escenas `examen` (intro, 3 preguntas de 7,2 s: opciones 0-0,8, barra 0,8-4,8, ✓ y nota desde 4,8), `ventana` con la grabación y `final` (hoja con los tres ✓ y logo).
- **Código:** escena `examen` en `a1-piezas2.js`: hoja blanca, opciones con letra en círculo, barra azul que se vacía en 4 s y pasa a gris el último segundo (sin rojo ni parpadeo), ✓ dibujado en SVG, puntos de progreso 1/3-3/3 arriba a la derecha.
- **Grabación nueva:** `salida/video/_biblio-hd/a1/calc-ret-7.mp4|json` (réplica local, cuenta de demo, retención 7 %; marca `res`), grabada en la misma sesión que `calc-ret-15`. Lupa sobre «Total a cobrar 1.140,00 €».
- **Música:** Chill LoFi Theme (Howling_Hound_Music) desde 28,79 s (un golpe fuerte en el 0,8), pulso 0,922 s; tic por medio segundo durante la barra y `ding` en la respuesta.

## Comprobado
- Duración 28,8 s; −14,2 LUFS integrado (sin música −15,9), LRA 0,8; sin negros.
- Hojas de fotogramas (18) y 9 fotos `--foto`. Nada superpuesto (en la primera prueba el ✓ tapaba «que» en la opción C larga: arreglado reservando sitio al ✓). Preguntas arriba, hoja 640-1220, barra 1250, nota 1270-1420, rótulo 1530.
- Respuestas: B 7 % · B hasta el 15 de abril · C IVA que debo y deduzco; nota de la 3 con el alcance «Si deduces el IVA de tus gastos». Las preguntas 2 y 3 no se atribuyen a Nokfi.
- Cuentas: 1.000 + 210 − 70 = 1.140; 100 × 0,21 = 21.

## Pendiente / dudas
1. Los títulos de 4 líneas (pregunta 2) usan `revela: 2` para fijarse en ≈ 1 s.
2. La opción C de la pregunta 3 va a 38 px en dos líneas (más pequeña que las demás).
3. Se nombra «Meta» como en el plan (sin logo).
