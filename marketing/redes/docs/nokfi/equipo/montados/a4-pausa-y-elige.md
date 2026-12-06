# A4 · «Pausa y elige» (r013) · montado 2026-12-05

- **Vídeo:** `marketing/redes/salida/PILOTOS/a4-pausa-y-elige/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a4-pausa-y-elige.json` (`a1.mjs`, sin voz). Escenas: pausa (0-1,6) → tres ruletas
  (área, nivel, máximo por acción) que se paran en Facturas · Actúa solo · Sin máximo → «Sin máximo = siempre pregunta» →
  ventana «Así se ve en Nokfi» con lupa sobre la fila de «Mi agente» → final «¿Qué te ha tocado? Coméntalo» con el consejo
  «empieza en "Prepara y pregunta" y pon un máximo por acción».
- **Código:** bloque A4 añadido al final de `a1-piezas.js` (solo se activa si el guion tiene `ficha`): ficha «Mi agente de IA»,
  aviso, escenas `pausa`, `ruleta` y `final`, y tamaño de título por línea (`tamL`). No toca las escenas que ya había.
- **Música:** Bit Shift desde 75,95 s (`primerTiempo` 0,8, el drop cae en el primer cambio de escena).
- **Grabación nueva:** `salida/video/_biblio-hd/a1/agentes-a4.mp4|json` (pantalla Agentes con la clave «Mi agente»: Facturas
  Actúa solo, el resto Prepara y pregunta, Sin máximo: siempre pregunta). Clave enmascarada (`nk_test_NDyb…`).

## Comprobado
- Duración 20,8 s; −16,0 LUFS integrado (salía a −14,4: bajé 1,6 dB solo el audio de `video.mp4`, el vídeo se copia tal cual), LRA 1,0;
  blackdetect sin negros.
- 19 fotogramas del vídeo final mirados y 22 fotos con `--foto` (entradas de título con letras revueltas, ruletas, lupa).
- Nada superpuesto; títulos arriba, ruleta y ficha en 600-1500. `a1.mjs` no tiene `--solapes`: revisado a ojo.
- Rótulo de abajo: «Niveles reales de Nokfi · claves de prueba en todos los planes, reales en Pro y Max».

## Dudas
1. Igual que en V2: la pantalla Agentes solo existe en el worktree de la S19; grabé con ese backend y `dist`.
2. `video-sin-musica.mp4` se queda con el volumen que saca `a1.mjs`.
