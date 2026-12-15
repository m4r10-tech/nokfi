# 050-ciento-veinte-facturas · plan

Lo que sigue junta la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## Plan · G1 «El dueño al límite»: ciento veinte facturas a mano (con voz)

- **Modelo nuevo: G1 · El dueño al límite** (idea de Mario, 2026-12-07). Montador: `con-voz.mjs` (`"piezas":"v3"`),
  personaje `palito` de M2 con complemento nuevo **delantal** (tienda online). Nunca una persona real.
- **Id:** `050-ciento-veinte-facturas` · **texto de la voz:** `textos-voz/050-ciento-veinte-facturas.txt`.
- **Estructura (común a G1-G3):** calma falsa → queja que escala (2 picos de grito) → cortocircuito → negro y silencio
  0,5 s → respira → regla con voz tranquila → Nokfi al ≈ 72-80 % → llamada social. ≈ 30 s.
- **Tema:** n8n. **Problema:** una tienda online que hace a mano una factura por cada pedido pagado.
- **Regla de una línea:** «Si cada factura sale de un pedido, que la haga el pedido.» (Vale sin Nokfi: muchas tiendas y
  programas pueden emitirla solas al cobrar.)
- **Referencias de mecánica:** «Queja que escala a gritos» (escalada y corte seco), «Escalada y cortocircuito» (cortocircuito), «Suspense B2B con desenlace» (cartelas a negro, planos que se
  acortan), «Tipográfico que se apila» (la lista que se apila). Fichas en REFERENCIAS.md (solo la mecánica).
- **Rótulos «ejemplo»:** el contador de pedidos y el reloj de horas perdidas llevan debajo, pequeño (30 px, gris
  `#A3B3CA` sobre su base): «Ejemplo».

### Colores y efectos (reglas para los G)

- Paleta Nokfi: la queja sobre **marino** `#0B1A33` con grano fino (T17); la solución sobre **blanco/azul claro**
  `#EEF2F8`. Acentos azul `#2F7FE0` / `#1456A2`. **Sin fondos rojos.** Los flashes son **blancos** (T4) o **azul
  eléctrico** `#3D8BFF` al 70 %, nunca rojos.
- **Subtítulos** arriba (franja 290-420, `subsV3`: caja marino casi opaca, palabra activa en píldora azul). Van en la
  capa `#subs`, **fuera de `#mundo`**: el temblor y el golpe de zoom (`camara` global) no los mueven. El flash se pinta
  **entre** `#mundo` y `#subs` (no los tapa). Con el texto gritado en mayúsculas, bajar a 62 px si una línea no cabe.
- Como mucho **dos picos** de grito; cada pico = T2 golpe de zoom + T3 temblor; T4 flash, una sola vez. El giro siempre
  T10 → T11 → T18. En la solución, sin efectos de tensión: solo T20 (checks) y transiciones suaves.
- Volumen final −14/−16 LUFS; los golpes no pasan de −3 dBTP.

### Guion escena a escena (1080×1920)

Zonas: subtítulos 290-420; título 440-600; escena 600-1500; rótulo «Ejemplo» 1520-1560. Nada se toca (`--solapes`).
Tiempos orientativos: mandan las anclas de la voz (frase n).

| Frase / t | Título (440-600) | Escena (600-1500) | Efectos (catálogo) | Sonido |
|---|---|---|---|---|
| 1 · 0-1,2 | — | Palito con delantal, `neutro`, ante un portátil dibujado; cae **una** caja; contador «Pedidos: 1» | T1 calma falsa | tic-tac bajo |
| 2 · 1,2-4,5 | «¡120 PEDIDOS!» | Llueven cajas que se apilan (T16); el contador sube a **120** con golpes (T7); en «facturas» pose nueva **`grita`**; golpe de zoom a la cara | **Pico 1:** T2 + T3 + **T4 flash blanco** (una vez) | golpes de cartón, *thud*, platillo |
| 3 · 4,5-10 | «Nombre · importe · IVA · PDF · correo» (cada palabra entra al decirla, se apila) | Bucle con línea discontinua: pedido → factura → PDF → sobre → vuelta; 3 vueltas, cada una un 30 % más rápida (T9). Reloj «21:00 → 01:40» corriendo a la derecha (T8) con «Ejemplo» debajo. Planos que se acortan 1 → 0,5 → 0,25 s (T13) | T8, T9, T13 | *whoosh* por vuelta, tic-tac acelerado |
| 4 · 10-11,5 | «¿CUÁNDO TRABAJO YO?» | La línea del bucle se enreda hasta tapar la pantalla; palito en pose nueva **`cortocircuito`** (garabato encima, ojos ×1,6, vapor T14) | **Pico 2:** T2 + T3 + T10 (sin flash) | garabato + pitido agudo creciente |
| — · 11,5-12 | — | **Negro total 0,5 s** | T11 | **silencio absoluto** (también la música) |
| 5 · 12-13,5 | — | Se encienden las luces (fondo claro, T18); palito sentado en pose nueva **`respira`** (hombros bajan) | T18 | *clunk* de interruptor + acorde suave |
| 6 · 13,5-17 | «Si la factura sale de un pedido, que la haga el pedido» (2 líneas, marino sobre blanco) | Palito `senala` al título | — | lofi entra |
| 7 · 17-20 | «Mira si tu tienda la puede emitir sola al cobrar» | Tres cajas en fila unidas por flechas que se dibujan: «Pedido pagado → Factura emitida → PDF al cliente»; cada una se marca con ✓ (T20) | T20 | *ding* ascendente |
| 8 · 20-24 | «n8n + Nokfi» | `marco` blanco inclinado 2° con la grabación `n8n-factura-pedido` (3 s); palito `senala` al lado, sin tocar el marco. Rótulo pequeño bajo el marco: «Claves reales en Pro y Max · prueba gratis con clave de prueba» | — | — |
| 9 · 24-26,5 | «Mismo pedido = misma factura» | Dos cajas iguales chocan y sale **una** sola factura; nota: «con el número del pedido como clave · 30 días» | — | *pop* |
| 10 · 26,5-30 | «¿Cuántas haces tú a mano al mes?» | Palito `relax` dormido sobre las cajas vacías; contador «Facturas a mano: 0» | — | acorde final |

Nokfi aparece a los ≈ 20-26,5 s (≈ 67-88 %; la prueba con la app, 20-24 s ≈ 70-80 %).

### Grabación de la app (una, 3 s)

- `n8n-factura-pedido`: si hay n8n local con el nodo `n8n-nodes-nokfi` 0.4.0, captura del flujo «Invoice every paid
  order» (Trigger de pedido de la tienda → Nokfi *Invoice › Issue* con *Idempotency Key* `{{ $json.id }}` → Nokfi
  *Invoice › Download* → envío por correo) con clave `nk_test_`, y la factura `TEST-` resultante. Si no hay n8n local:
  la factura `TEST-` emitida con clave de prueba en la réplica (`backend/scripts/demo-account.js`) y el flujo **dibujado**
  como tres cajas (sin logos de Shopify, WooCommerce ni Gmail: iconos genéricos «tienda» y «correo»).

### Piezas (lo nuevo para el montador)

- **Poses nuevas de `palito`:** `grita` (boca enorme, ojos desorbitados, brazos arriba), `cortocircuito` (garabato
  sobre la cabeza, ojos ×1,6, vapor), `respira` (hombros abajo, ojos cerrados, pecho que sube y baja), y `duerme`
  (para el cierre; si no, `relax`).
- **Complemento nuevo:** `delantal` (como `casco` en `piezas/con-voz/v4.js`).
- **Efectos nuevos:** `flash` (capa blanca o `#3D8BFF` entre `#mundo` y `#subs`, 2 fotogramas al 80 % + 0,2 s de caída),
  `apagon` (negro total N s y **silencio de todo el audio**, incluida la música), `cortocircuito` (línea discontinua que
  se enreda hasta tapar la pantalla, 1-1,5 s), `lluvia` de objetos con rebote y apilado (cajas), `reloj` que corre
  («21:00 → 01:40»), `bucle` de iconos que acelera, planos que se acortan.
- Existentes: `camara` global `golpe` y `temblor` (`piezas/con-voz/pagina.html` `camaraGlobal`), `cifra` (contador),
  `marco`/`app`, `trazo`, `nota`, `palito`.
- **Sonidos** (gratis, con licencia; si no hay, sintetizados): *thud* grave, platillo corto, garabato de rotulador,
  pitido agudo creciente, *clunk* de interruptor, silbido de olla, tic-tac.
- **Música:** queja con `dark-synthwave.mp3` al 8 % (corta en seco en el negro); solución con `tokyo-sunset.mp3`
  al 11 %. Ambas en `licencias.md`.

### Comprobaciones

- Nodo n8n **0.4.0** (`integrations/n8n/package.json`). Caso de uso «Invoice every paid order» en
  `integrations/n8n/README.md:94`: el disparador del pedido es el de la tienda (nodo de n8n), no del Trigger de Nokfi.
- «Issuing and managing invoices uses no AI and no quota»; *Idempotency-Key* (p. ej. el id del pedido): **30 días** la
  misma clave devuelve la misma factura (`integrations/n8n/README.md:54`). Por eso el guion dice «no sale una factura
  repetida» y rotula «con el número del pedido como clave · 30 días».
- Con clave de prueba, numeración `TEST-` que no llega al libro (misma línea). Claves reales `nk_live_` en Pro y Max;
  `nk_test_` en todos los planes (`docs/api.md:635`, `:757`).
- **Quitado del borrador:** «En Nokfi se hace con n8n» (Nokfi no manda el correo: lo manda el flujo de n8n) → «Con n8n
  y el nodo de Nokfi…». No se cita ningún evento del Trigger de Nokfi.
- Las cifras (120 pedidos, 21:00 → 01:40) son de ejemplo y van rotuladas.

### Texto de la publicación (propuesta)

«¿Ciento veinte pedidos y ciento veinte facturas a mano? Si cada factura sale de un pedido, que la haga el pedido: mira
si tu tienda o tu programa la puede emitir sola al cobrar. Con n8n y Nokfi: pedido pagado, factura emitida, PDF enviado.
¿Cuántas haces tú a mano al mes? #autonomos #tiendaonline #facturas #automatizacion #n8n»

### Texto para ElevenLabs (v3, con etiquetas de emoción)

Comprobar el día de locutar qué etiquetas reconoce Eleven v3 y hacer dos tomas. Los números van en letra; «Nokfi» así
escrito. El silencio de 0,5 s lo pone el montaje, no la voz.

```
[calm] Bueno… otro pedido.
[shouting] ¡CIENTO VEINTE PEDIDOS! ¡Y CIENTO VEINTE FACTURAS! ¡A MANO!
[frustrated] Copio el nombre. El importe. El IVA. Saco el PDF. Lo mando por correo. ¡Y el siguiente! ¡Y el siguiente!
[shouting] ¡¿CUÁNDO TRABAJO YO?!
[sighs] Vale. Respira.
[calm] La regla: si cada factura sale de un pedido, que la haga el pedido.
Mira si tu tienda o tu programa la puede emitir sola cuando cobras.
Con n8n y el nodo de Nokfi: pedido pagado, factura emitida, PDF enviado. Sin tocar nada.
Y si el mismo pedido llega dos veces, no sale una factura repetida.
¿Cuántas facturas haces tú a mano al mes? Comenta.
```

#### Respaldo sin etiquetas (si v3 no las respeta o lee los corchetes)

```
Bueno… otro pedido.
¡CIENTO VEINTE PEDIDOS! ¡Y CIENTO VEINTE FACTURAS! ¡A MANO!
Copio el nombre. El importe. El IVA. Saco el PDF. Lo mando por correo. ¡Y el siguiente! ¡Y el siguiente!
¡¿CUÁNDO TRABAJO YO?!
Vale. Respira.
La regla: si cada factura sale de un pedido, que la haga el pedido.
Mira si tu tienda o tu programa la puede emitir sola cuando cobras.
Con n8n y el nodo de Nokfi: pedido pagado, factura emitida, PDF enviado. Sin tocar nada.
Y si el mismo pedido llega dos veces, no sale una factura repetida.
¿Cuántas facturas haces tú a mano al mes? Comenta.
```
