# A2 · «El mapa que se recorre» (r002) · montado 2026-12-05

- **Vídeo:** `marketing/redes/salida/PILOTOS/a2-mapa-agente/video.mp4` (con música) y `video-sin-musica.mp4` (solo efectos);
  portada `portada.png` (23,6 s, mapa completo); texto de la publicación en `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/a2-mapa-agente.json` (biblio `a1`). Montador: `a1.mjs` + `a1-pagina.html` + `a1-piezas.js` (escena nueva `mapa`).
- **Música:** Bit Shift desde 73,55 s, igual que el piloto A1 (drop en el 3,2). No probé Music Promotion: mi medida de tempo
  (≈118 BPM) no cuadra con escenas de 3,2 s y no quise arriesgar cortes fuera de ritmo.

## Comprobado
- Duración 28,8 s; volumen integrado −13,7 LUFS, pico −1,4 dBFS, LRA 1,9; blackdetect sin negros.
- 17 fotogramas del vídeo final mirados (0,8 · 2,6 · 3,6 · 4,8 · 6,2 · 7,4 · 8,6 · 10,6 · 11,8 · 14,2 · 15,4 · 17,6 · 20,4 · 21,6 · 23,4 · 25 · 27,6)
  y otras ~30 fotos con `--foto`, también durante las entradas de las tarjetas y los vuelos de cámara.
- Mapa: 31 herramientas en 6 zonas con los nombres exactos del plan (17 + 14). Ningún chip ni rótulo se toca.
  Mientras está la tarjeta, el resto del mapa se aparta (fundido) para que nada quede debajo; el mapa va recortado a la franja 600-1500.
- Textos dentro de 290-600; rótulo «Datos de ejemplo · modo prueba» en las escenas con tarjeta.
- Facturas: grabación nueva `extract` (Playground, `invoices.extract`, modo prueba), lupa sobre `"totals_ok": true`.
  Impuestos: grabación `plazos`, lupa sobre `"date": "2027-01-20"`.
- Tu negocio: respuesta **real** de `spendable_now` en modo prueba (calculada con `backend/services/agents/context.js`, datos
  de ejemplo de las claves de prueba): spendable 5780 = cash 8000 − taxes 615 − payables 0 − recurring 605 − cushion 1000.
  Recortada a `value` con «…».
- Antes de actuar: ejemplo de `check_action` de `docs/api.md` (§13 bis), `"verdict": "block"`, `already_paid`.

## Cambios respecto al plan (dudas para Claude principal / Mario)
1. **Gancho:** «Todo lo que tu agente / puede hacer con Nokfi» se salía de la pantalla. Puesto «Lo que tu agente / *hace con Nokfi*».
2. **Permisos:** el worktree del grabador no tiene `/app/dev/agentes` (frontend antiguo, sin `services/agents`), y el
   `frontend/dist` del repo principal es del 30-11 y tampoco la tiene. No grabé la pantalla ni la inventé: la tarjeta
   muestra la respuesta real de `set_cash_balance` (`backend/services/agents/control.js:77`, 403
   `owner_approval_required`, `status: "pending"`, mensaje recortado).
3. **Texto de permisos:** «antes de tocar nada» no es exacto (las escrituras dentro de los límites no piden permiso,
   `control.js:62-66`); solo el saldo de caja lo pide siempre (`write.js:109`, `alwaysAsk`). Puesto «Te pide *permiso* / si toca tu caja».
4. Escala del mapa completo 0,68 (no 0,55) porque mi distribución es más compacta; el gancho a 0,45.
5. La grabación `extract` necesitó desplazar el recuadro de la respuesta (tiene scroll propio). El grabador no sabe:
   usé una copia temporal con un paso nuevo `bajarDentro` (ver la respuesta del montador). El guion `a2-hd.json` ya lo usa.
