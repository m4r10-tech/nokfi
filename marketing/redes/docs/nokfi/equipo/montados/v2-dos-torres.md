# V2 · «Dos torres» (r006) · montado 2026-12-05

- **Vídeo:** `marketing/redes/salida/PILOTOS/v2-dos-torres/video.mp4` (+ portada, texto, título que saca `editor4.mjs`).
- **Guion:** `marketing/redes/video/guiones/v2-dos-torres.json` (`editor4.mjs`, `"piezas":"v3"`, biblio `agentes`).
- **Voz:** `video/voz/v2-dos-torres.wav` sin tocar. **Música:** `1-chill-lofi` a 0,1.
- **Piezas nuevas** en `editor4-piezas3.js`: `franja` (banda blanca del título «POV: tu agente de IA / lleva tus cuentas»,
  que cambia con barrido a «Tu agente propone. / Tú decides.») y `torres` (dos torres de bloques: la de la izquierda «Sin revisar»
  se agrieta y cae por un pago repetido; la de la derecha «Con Nokfi» pasa cada bloque por la puerta `check_action`, que
  muestra `block` para el pago repetido y «Permiso del dueño» con candado para el saldo de caja). Se usa también `rejilla3d`.
- **Grabación nueva:** `salida/video/_biblio-hd/agentes/oscuro/agentes.mp4|json` (pantalla Agentes: «Esperan tu permiso» con un
  `set_cash_balance` pendiente que se aprueba, y la clave «Mi agente» con sus límites y «Máximo por acción: 200,00 €»).
  Clave de prueba enmascarada (`nk_test_kpc2…`).

## Comprobado
- Duración 34,2 s; −15,8 LUFS integrado; blackdetect sin negros.
- 19 fotogramas del vídeo final mirados y unas 30 fotos con `--foto`.
- Subtítulos contra la voz (Whisper), coinciden.
- `--solapes`: 10 avisos, todos FUERA durante el acercamiento a la torre derecha (10,1-14,6 s): el montón de la izquierda y las
  etiquetas quedan cortados a propósito por el zoom, y los bloques que caen salen por el borde.
- Recuadros: «Aprobar» de 21,9 a 22,3 s (antes de que la lista cambie a «No hay nada esperando tu permiso») y «Máximo por
  acción: 200,00 €» a 25,8 s.

## Cambios respecto al plan / dudas
1. La pantalla Agentes no existe en el worktree del grabador: grabé con el backend y el `dist` del worktree de la S19
   (copia del grabador en el scratchpad, no en el repo).
2. Al caer la torre izquierda (≈10,5-11,1 s) un bloque baja un instante por debajo de las etiquetas, fuera de la ventana.
3. Tarjeta de la app pequeña (480 px de ancho): el texto se lee justo; el recuadro ayuda a guiar la vista.
