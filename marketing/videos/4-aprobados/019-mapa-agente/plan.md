# 019-mapa-agente · plan

Código de la investigación: `r002`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## El mapa gigante que se recorre con la cámara

- **Enlace:** `youtube.com/shorts/z0BHjqFYwWg`, «How 137 AI Agents Run an Entire Company», ReStructure AI. **465.930 visualizaciones**, **2026-11-13**, 105 s, canal de **36,8 k** (2026-12-05). Sin sonido; parece llevar voz.
- **Mecánica:**
  - 0-2 s: el organigrama entero, ilegible, bajo un titular enorme. El gancho es «aquí hay muchísimo».
  - 2-10 s: pantalla en blanco y el mapa se reconstruye pieza a pieza (iconos, cajas, flechas).
  - Desarrollo: la cámara se acerca y recorre cada departamento; en cada parada, una tarjeta de interfaz de lo que hace ese agente, unida con una línea a su caja.
  - Final: se aleja hasta el mapa completo, que conecta con el principio.
- **Por qué engancha:** el plano inicial abruma; cada zoom resuelve una parte (progreso, método); promesa fuerte; estilo de interfaz sin personas.
- **Aplicación a Nokfi:** «Todo lo que tu agente puede hacer con Nokfi»: mapa de las 17 herramientas MCP agrupadas, con API, webhooks y n8n alrededor. Zoom a IVA → Playground real; a Plazos → calendario fiscal; a Permisos → el agente pide permiso (función real, commit `31b7923`, comprobar). Variante: «el mapa de tu trimestre» (facturas → IVA → 303 → plazo). Fondo claro con tarjetas de la app.
- **Riesgos:** titular legible aunque el mapa no; solo herramientas que existen (17, comprobar en `docs/api.md`); se parece al A1, la diferencia es el plano maestro al que se vuelve.

## 2 · Preparación (plan de edición aprobado)

## r002 · Plan · A2 «El mapa que se recorre» (sin voz)

- **Modelo:** A2 · El mapa que se recorre (modelo nuevo de la familia A1: sin voz, música y efectos). Se diferencia del
  piloto A1 en que hay **un plano maestro** (el mapa entero) al que la cámara vuelve, en vez de escenas sueltas.
- **Tema:** MCP y agentes. «Todo lo que tu agente de IA puede hacer con Nokfi»: las **31 herramientas** del MCP
  agrupadas en 6 zonas.
- **Gancho (0-3,2 s):** el mapa entero, demasiado pequeño para leerlo, y encima «Todo lo que tu agente puede hacer con Nokfi».
- **Duración:** 28,8 s = 9 escenas de 3,2 s (4 tiempos a 75 BPM, `pulso` 0,8) si se usa Bit Shift como el piloto.
  Para variar, probar antes `music-promotion.mp3` (Pixabay, en `licencias.md`): medir su tempo y su «drop» y
  ajustar `pulso`/`primerTiempo`. Solo esas dos pistas o Chill LoFi: **ninguna otra música**.
- **Rótulo** (escenas con datos): «Datos de ejemplo · modo prueba».

### El mapa (plano maestro)

Lienzo virtual de 2160 × 2160 px (dentro de la zona de escena, y 600-1500, una vez escalado). En el centro, el nodo de
Nokfi (`nodo()` de `piezas/sin-voz/pagina.html`, el logo en el cuadrado azul). Alrededor, 6 zonas a 60° unas de otras, cada una
con su rótulo y sus herramientas en chips (`.chip`, mono). Líneas con paquetes que viajan (`linea()`) del centro a cada
zona. **Ningún chip ni rótulo se toca con otro** (separación mínima 24 px en el lienzo; comprobar en las fotos).

| Zona (rótulo en pantalla) | Herramientas (nombres exactos) | n.º |
|---|---|---|
| Facturas | `extract_invoices`, `list_invoices`, `get_invoice`, `issue_invoice`, `cancel_invoice`, `set_invoice_status` | 6 |
| Impuestos | `calculate_vat`, `calculate_withholding`, `estimate_model_130`, `fiscal_calendar`, `validate_tax_id` | 5 |
| Análisis | `analyze`, `list_analyses`, `get_analysis`, `rename_analysis`, `delete_analysis`, `get_usage` | 6 |
| Tu negocio | `business_briefing`, `spendable_now`, `get_client`, `simulate`, `get_tasks` | 5 |
| Antes de actuar | `check_action`, `get_owner_rules`, `list_agent_actions` | 3 |
| Apuntes | `add_ledger_entries`, `mark_entry_paid`, `set_cash_balance`, `import_bank_movements`, `undo_agent_entry`, `complete_task` | 6 |

Total 31 (17 + 14). La zona «Apuntes» lleva un candado pequeño junto al rótulo: son las que escriben y piden permiso.

### Guion escena a escena

Textos arriba con el sistema del piloto (`#etq` mono en y≈300, `#lineas` 96 px en y≈362-560; con dos líneas no pasa
de 600). `*palabra*` = en azul. Cada cambio de escena en un tiempo fuerte, con el destello y el desdoble de color del piloto.

| t (s) | Etiqueta | Líneas (texto exacto) | Qué se ve y cómo se mueve | Sonido |
|---|---|---|---|---|
| 0-3,2 | `// MCP · AGENTES` | «Todo lo que tu agente» / «*puede hacer con Nokfi*» | El mapa entero, pequeño (escala 0,42), girando muy despacio en Y (±6°); chips ilegibles a propósito; las líneas encendiéndose de una en una. | `subida` + `ruido` del piloto, música aún sin entrar |
| 3,2-6,4 | `// 31 HERRAMIENTAS` | «*31* herramientas» / «en una sola conexión» | Drop: destello, el mapa se borra y se reconstruye pieza a pieza al ritmo (centro → 6 rótulos → chips de 4 en 4 cada medio tiempo). Termina completo, a escala 0,55. | `impacto` en 3,2; un «tic» por grupo de chips |
| 6,4-9,6 | `// 01 · FACTURAS` | «Lee y emite» / «*facturas*» | La cámara vuela a la zona Facturas (escala 1,6). Al llegar (6,9 s) sale de la zona una tarjeta-ventana (`ventana()`, 600 px) unida por una línea al chip `extract_invoices`: grabación `extract` (ver abajo) con la lupa sobre `"totals_ok": true`. | `zas` al volar, `impacto` suave al llegar |
| 9,6-12,8 | `// 02 · IMPUESTOS` | «IVA, *130*» / «y cada plazo» | Vuelo a Impuestos. Tarjeta con la grabación `plazos` (ya grabada en `biblioteca/grabaciones/desarrolladores/`), lupa sobre el próximo plazo. | igual |
| 12,8-16,0 | `// 03 · TU NEGOCIO` | «Qué puedes» / «*gastar de verdad*» | Vuelo a Tu negocio. Tarjeta de código (estilo `.codigo` de la escena `codigo`) con la respuesta **real** de `spendable_now` con clave de prueba (negocio de ejemplo), resaltando `spendable` y sus partes (`cash`, `taxes`, `payables`, `recurring`, `cushion`). | igual |
| 16,0-19,2 | `// 04 · ANTES DE ACTUAR` | «Revisa *antes*» / «de pagar» | Vuelo a Antes de actuar. Tarjeta de código con la respuesta de `check_action` del ejemplo de `docs/api.md` (§13 bis): `"verdict": "block"`, `"already_paid"`, «Esta factura ya consta como pagada.» Lupa sobre el `verdict`. | `impacto` grave en el «block» |
| 19,2-22,4 | `// 05 · PERMISOS` | «Te pide *permiso*» / «antes de tocar nada» | Vuelo a Apuntes; el candado se ilumina. Tarjeta con la grabación `agentes` (ver abajo): el permiso pendiente con el botón «Aprobar» enmarcado (`.marco`). | `zas` + clic suave al aprobar |
| 22,4-25,6 | `// TODO CONECTADO` | «La IA pregunta.» / «*Nokfi comprueba.*» | La cámara se aleja hasta el mapa completo (escala 0,55): ahora se reconoce todo; paquetes viajando por todas las líneas a la vez; balanceo suave. Cierra el círculo con el gancho. | música a tope |
| 25,6-28,8 | `// MCP · API · n8n` | «Conecta tu agente» | Escena `cierre` del piloto: logo, `nokfi.app`, nota «Claves reales en Pro y Max». | anillos en cada tiempo |

### Grabaciones de la app (réplica local, cuenta de demo, modo prueba)

Formato de `biblioteca/grabaciones/desarrolladores/grabacion.json` (360×640 a escala 3, 30 fps, tema oscuro). Ya hay `plazos`.
Nuevas, en un `biblioteca/grabaciones/desarrolladores/grabacion-extract.json` (biblio `a2`):

1. `extract`: `/app/dev/playground` → elegir `#pg-op` = `invoices.extract`, modo Prueba, entrada de ejemplo (la que trae,
   `factura-017.txt`) → Ejecutar → bajar hasta el bloque `checks` → marca `res`. Respuesta esperada (ejemplo de prueba,
   `backend/services/testMode.js:84`): Recambios Norte, base 842,10, IVA 176,84, total 1.018,94, `totals_ok: true`.
2. `agentes`: `/app/dev/agentes` con **un permiso pendiente**. Preparación (solo en local, con
   `backend/scripts/demo-account.js`): crear una clave `nk_test_`, configurarla como agente (Desarrolladores → Agentes)
   y llamar una vez a `POST /api/v1/agent/set_cash_balance` con esa clave: pide permiso siempre y queda pendiente (en
   prueba los permisos sí se guardan). Grabar la lista con el botón «Aprobar» (marca `a`) y el clic (marca `b`).
3. JSON reales para las tarjetas de código: `POST /api/v1/agent/spendable_now` con la misma clave de prueba (copiar la
   respuesta tal cual, recortada a las líneas que se ven) y el ejemplo de `check_action` de `docs/api.md`.

Ojo: el grabador `redes-clips-hd.js` solo está en el worktree `.claude/worktrees/agent-ae24e263f5a0b5f13/backend/scripts/`,
no en `backend/scripts/` del repo principal. Claude principal debe traerlo antes de grabar.

### Piezas de montaje

- Reutilizar de `piezas/sin-voz/pagina.html`: `fondo()`, `textos()`, `ventana()`, `nodo()`, `linea()`, `.chip`, `.codigo`, `.lupa`,
  `.marco`, escena `cierre`, destello y desdoble.
- **Pieza nueva: escena `mapa`** en `ESC` de `piezas/sin-voz/pagina.html`. Guion:
  `{ tipo: "mapa", ini, fin, camara: [{ en, x, y, s, ry }], construye?: true, zona?: "facturas", tarjeta?: { clip | codigo, desde, crop, marca, zoom, lupaY } }`.
  - El mapa se define una vez en el guion (`g.mapa = { zonas: [{ id, rotulo, ang, radio, chips: [...] , candado? }] }`) y
    se pinta en un contenedor de 2160 × 2160 con `transform: translate3d(...) scale(s) rotateY(ry)`; la cámara
    interpola entre los puntos de `camara` con `eio`, **siempre continua entre escenas** (la escena siguiente empieza
    donde acabó la anterior).
  - `construye`: aparición por tiempos (centro, rótulos, chips de 4 en 4 cada `P/2`).
  - `tarjeta`: la ventana entra desde el chip con `back()` y una `linea()` la une a él; se coloca en la mitad de la escena
    que no tapa la zona enfocada, **sin tocar los chips visibles** (si no cabe, la cámara desplaza la zona a un lado).
  - Las tarjetas de código reutilizan `.codigo` con el JSON pasado en el guion (`codigo: ["línea", ...]`, `hl: [índices]`).
- `sin-voz.mjs` ya admite varias escenas y clips; solo hay que añadir el tipo al recuento de `usados` si la tarjeta lleva `clip`.

### Comprobaciones hechas en el código

- 31 herramientas: 17 en `backend/routes/mcp.js:36-248` (`TOOLS`) + 14 de agentes añadidas en
  `backend/routes/mcp.js:256` (`TOOLS.push(...Agents.MCP_TOOLS)`), definidas en `backend/services/agents/index.js:35-66`.
  `docs/api.md:738` y `:753` dicen lo mismo («31 herramientas»).
- Lectura de facturas con comprobación sin IA: `backend/services/invoiceChecks.js:3-4` («La IA lee; Nokfi comprueba»),
  `:44-71` (`totals_ok`, `nif_valid`, `date_valid`, `vat_rate_valid`); se aplican en `backend/routes/v1.js:227,241`.
  En prueba no llama a la IA: `backend/routes/v1.js:234` (`sampleInvoices`).
- Playground: operación `invoices.extract` en `frontend/src/utils/devSnippets.js:22`; ruta `/app/dev/agentes` en
  `frontend/src/App.jsx:141`; botón Aprobar en `frontend/src/pages/dev/DevAgents.jsx:86`.
- `check_action` con `already_paid`: `backend/services/agents/check.js:62`; deja comprobante: `check.js:131`.
- Permiso siempre en el saldo: `backend/services/agents/control.js:59` y `backend/services/agents/write.js:109`.
- Claves: `nk_live_` Pro y Max, `nk_test_` todos (`docs/api.md` §10 y §13 bis; `backend/routes/dev.js:180`).
- **No decir** que funciona con un cliente concreto (Claude, ChatGPT…): `docs/api.md` §13 bis, «Límites conocidos»,
  dice que aún no se ha probado en clientes reales. Por eso «tu agente», sin marcas.

## 3 · Montaje (notas)

## A2 · «El mapa que se recorre» (r002) · montado 2026-12-05

- **Vídeo:** `videos/4-aprobados/019-mapa-agente/entrega/video.mp4` (con música) y `video-sin-musica.mp4` (solo efectos);
  portada `portada.png` (23,6 s, mapa completo); texto de la publicación en `texto.txt`.
- **Guion:** `videos/4-aprobados/019-mapa-agente/guion.json` (biblio `a1`). Montador: `sin-voz.mjs` + `piezas/sin-voz/pagina.html` + `piezas/sin-voz/v1.js` (escena nueva `mapa`).
- **Música:** Bit Shift desde 73,55 s, igual que el piloto A1 (drop en el 3,2). No probé Music Promotion: mi medida de tempo
  (≈118 BPM) no cuadra con escenas de 3,2 s y no quise arriesgar cortes fuera de ritmo.

### Comprobado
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

### Cambios respecto al plan (dudas para Claude principal / Mario)
1. **Gancho:** «Todo lo que tu agente / puede hacer con Nokfi» se salía de la pantalla. Puesto «Lo que tu agente / *hace con Nokfi*».
2. **Permisos:** el worktree del grabador no tiene `/app/dev/agentes` (frontend antiguo, sin `services/agents`), y el
   `frontend/dist` del repo principal es del 30-11 y tampoco la tiene. No grabé la pantalla ni la inventé: la tarjeta
   muestra la respuesta real de `set_cash_balance` (`backend/services/agents/control.js:77`, 403
   `owner_approval_required`, `status: "pending"`, mensaje recortado).
3. **Texto de permisos:** «antes de tocar nada» no es exacto (las escrituras dentro de los límites no piden permiso,
   `control.js:62-66`); solo el saldo de caja lo pide siempre (`write.js:109`, `alwaysAsk`). Puesto «Te pide *permiso* / si toca tu caja».
4. Escala del mapa completo 0,68 (no 0,55) porque mi distribución es más compacta; el gancho a 0,45.
5. La grabación `extract` necesitó desplazar el recuadro de la respuesta (tiene scroll propio). El grabador no sabe:
   usé una copia temporal con un paso nuevo `bajarDentro` (ver la respuesta del montador). El guion `biblioteca/grabaciones/desarrolladores/grabacion-extract.json` ya lo usa.
