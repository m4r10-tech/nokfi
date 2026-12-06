# r002 · Plan · A2 «El mapa que se recorre» (sin voz)

- **Modelo:** A2 · El mapa que se recorre (modelo nuevo de la familia A1: sin voz, música y efectos). Se diferencia del
  piloto A1 en que hay **un plano maestro** (el mapa entero) al que la cámara vuelve, en vez de escenas sueltas.
- **Tema:** MCP y agentes. «Todo lo que tu agente de IA puede hacer con Nokfi»: las **31 herramientas** del MCP
  agrupadas en 6 zonas.
- **Gancho (0-3,2 s):** el mapa entero, demasiado pequeño para leerlo, y encima «Todo lo que tu agente puede hacer con Nokfi».
- **Duración:** 28,8 s = 9 escenas de 3,2 s (4 tiempos a 75 BPM, `pulso` 0,8) si se usa Bit Shift como el piloto.
  Para variar, probar antes `3-music-promotion.mp3` (Pixabay, en `musica-licencias.md`): medir su tempo y su «drop» y
  ajustar `pulso`/`primerTiempo`. Solo esas dos pistas o Chill LoFi: **ninguna otra música**.
- **Rótulo** (escenas con datos): «Datos de ejemplo · modo prueba».

## El mapa (plano maestro)

Lienzo virtual de 2160 × 2160 px (dentro de la zona de escena, y 600-1500, una vez escalado). En el centro, el nodo de
Nokfi (`nodo()` de `a1-pagina.html`, el logo en el cuadrado azul). Alrededor, 6 zonas a 60° unas de otras, cada una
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

## Guion escena a escena

Textos arriba con el sistema del piloto (`#etq` mono en y≈300, `#lineas` 96 px en y≈362-560; con dos líneas no pasa
de 600). `*palabra*` = en azul. Cada cambio de escena en un tiempo fuerte, con el destello y el desdoble de color del piloto.

| t (s) | Etiqueta | Líneas (texto exacto) | Qué se ve y cómo se mueve | Sonido |
|---|---|---|---|---|
| 0-3,2 | `// MCP · AGENTES` | «Todo lo que tu agente» / «*puede hacer con Nokfi*» | El mapa entero, pequeño (escala 0,42), girando muy despacio en Y (±6°); chips ilegibles a propósito; las líneas encendiéndose de una en una. | `subida` + `ruido` del piloto, música aún sin entrar |
| 3,2-6,4 | `// 31 HERRAMIENTAS` | «*31* herramientas» / «en una sola conexión» | Drop: destello, el mapa se borra y se reconstruye pieza a pieza al ritmo (centro → 6 rótulos → chips de 4 en 4 cada medio tiempo). Termina completo, a escala 0,55. | `impacto` en 3,2; un «tic» por grupo de chips |
| 6,4-9,6 | `// 01 · FACTURAS` | «Lee y emite» / «*facturas*» | La cámara vuela a la zona Facturas (escala 1,6). Al llegar (6,9 s) sale de la zona una tarjeta-ventana (`ventana()`, 600 px) unida por una línea al chip `extract_invoices`: grabación `extract` (ver abajo) con la lupa sobre `"totals_ok": true`. | `zas` al volar, `impacto` suave al llegar |
| 9,6-12,8 | `// 02 · IMPUESTOS` | «IVA, *130*» / «y cada plazo» | Vuelo a Impuestos. Tarjeta con la grabación `plazos` (ya grabada en `_biblio-hd/a1/`), lupa sobre el próximo plazo. | igual |
| 12,8-16,0 | `// 03 · TU NEGOCIO` | «Qué puedes» / «*gastar de verdad*» | Vuelo a Tu negocio. Tarjeta de código (estilo `.codigo` de la escena `codigo`) con la respuesta **real** de `spendable_now` con clave de prueba (negocio de ejemplo), resaltando `spendable` y sus partes (`cash`, `taxes`, `payables`, `recurring`, `cushion`). | igual |
| 16,0-19,2 | `// 04 · ANTES DE ACTUAR` | «Revisa *antes*» / «de pagar» | Vuelo a Antes de actuar. Tarjeta de código con la respuesta de `check_action` del ejemplo de `docs/api.md` (§13 bis): `"verdict": "block"`, `"already_paid"`, «Esta factura ya consta como pagada.» Lupa sobre el `verdict`. | `impacto` grave en el «block» |
| 19,2-22,4 | `// 05 · PERMISOS` | «Te pide *permiso*» / «antes de tocar nada» | Vuelo a Apuntes; el candado se ilumina. Tarjeta con la grabación `agentes` (ver abajo): el permiso pendiente con el botón «Aprobar» enmarcado (`.marco`). | `zas` + clic suave al aprobar |
| 22,4-25,6 | `// TODO CONECTADO` | «La IA pregunta.» / «*Nokfi comprueba.*» | La cámara se aleja hasta el mapa completo (escala 0,55): ahora se reconoce todo; paquetes viajando por todas las líneas a la vez; balanceo suave. Cierra el círculo con el gancho. | música a tope |
| 25,6-28,8 | `// MCP · API · n8n` | «Conecta tu agente» | Escena `cierre` del piloto: logo, `nokfi.app`, nota «Claves reales en Pro y Max». | anillos en cada tiempo |

## Grabaciones de la app (réplica local, cuenta de demo, modo prueba)

Formato de `marketing/redes/video/guiones/a1-hd.json` (360×640 a escala 3, 30 fps, tema oscuro). Ya hay `plazos`.
Nuevas, en un `a2-hd.json` (biblio `a2`):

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

## Piezas de montaje

- Reutilizar de `a1-pagina.html`: `fondo()`, `textos()`, `ventana()`, `nodo()`, `linea()`, `.chip`, `.codigo`, `.lupa`,
  `.marco`, escena `cierre`, destello y desdoble.
- **Pieza nueva: escena `mapa`** en `ESC` de `a1-pagina.html`. Guion:
  `{ tipo: "mapa", ini, fin, camara: [{ en, x, y, s, ry }], construye?: true, zona?: "facturas", tarjeta?: { clip | codigo, desde, crop, marca, zoom, lupaY } }`.
  - El mapa se define una vez en el guion (`g.mapa = { zonas: [{ id, rotulo, ang, radio, chips: [...] , candado? }] }`) y
    se pinta en un contenedor de 2160 × 2160 con `transform: translate3d(...) scale(s) rotateY(ry)`; la cámara
    interpola entre los puntos de `camara` con `eio`, **siempre continua entre escenas** (la escena siguiente empieza
    donde acabó la anterior).
  - `construye`: aparición por tiempos (centro, rótulos, chips de 4 en 4 cada `P/2`).
  - `tarjeta`: la ventana entra desde el chip con `back()` y una `linea()` la une a él; se coloca en la mitad de la escena
    que no tapa la zona enfocada, **sin tocar los chips visibles** (si no cabe, la cámara desplaza la zona a un lado).
  - Las tarjetas de código reutilizan `.codigo` con el JSON pasado en el guion (`codigo: ["línea", ...]`, `hl: [índices]`).
- `a1.mjs` ya admite varias escenas y clips; solo hay que añadir el tipo al recuento de `usados` si la tarjeta lleva `clip`.

## Comprobaciones hechas en el código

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
