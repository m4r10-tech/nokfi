# r054 · Plan · A14 «Mapa de luz: cada cosa que pasa avisa» (sin voz)

- **Modelo nuevo: A14 · Mapa de luz** (familia A, sin voz). **Estilo: mapa de luz azul y blanco** sobre marino liso
  `#0B1A33`, líneas de luz que vuelan en arco; **sin rejilla, sin código, sin texto que se descifra** (no es el
  futurista/hacker del A1/A2). Montador: `a1.mjs` con escena nueva `mapaLuz` (no reutilizar el `mapa` del A2, que lleva
  rejilla y tarjetas de JSON).
- **Tema pendiente:** webhooks / Trigger de n8n, «que tu flujo se entere solo».
- **Problema:** enterarse tarde (o a mano) de que una factura se ha pagado o de que llega un plazo.
- **Regla de una línea:** «No mires si ha pasado: que te avise cuando pase.»
- **Duración:** ≈ 18 s. **Nokfi:** 13-18 s (72-100 %).
- **Referencia:** Shopify, 1,3 M, 2025-11 (ficha `r054-cada-venta-enciende-el-mapa.md`).

## Guion (1080×1920)

Zonas: rótulo arriba 300-520 (blanco 72 px sobre ficha marino opaca); mapa 600-1450; pie 1480-1560.

| t (s) | Arriba | Mapa | Sonido |
|---|---|---|---|
| 0-2,5 | «¿Cuántas veces miras si ya te han pagado?» | Mapa oscuro: en el centro, un icono «Nokfi» pequeño; alrededor, apagados, tres iconos genéricos: «hoja de cálculo», «chat del equipo», «correo» | pulso grave |
| 2,5-4,5 | «Que te avise cuando pase.» | — (se mantiene) | — |
| 4,5-7 | Etiqueta del evento: «Factura pagada» (`invoice.paid`) | Sale una línea de luz en arco del centro a «hoja de cálculo»; el icono se enciende (blanco) | *whoosh* + campanita |
| 7-9,5 | «Factura emitida» (`invoice.issued`) | Línea a «correo»; se enciende | *whoosh* |
| 9,5-12 | «Plazo del 303 en 7 días» (`fiscal.deadline`) | Línea a «chat del equipo»; se enciende | *whoosh* |
| 12-13 | — | Las tres líneas laten a la vez; zoom out suave: el mapa entero iluminado | acorde |
| 13-16 | «Nokfi Trigger en n8n: elige los eventos» | Tarjeta con la grabación `trigger-eventos` (2,5 s) | — |
| 16-18 | «Pro y Max · prueba con clave de prueba» | Logo; las líneas se apagan una a una (empalma con el principio) | — |

## Grabación de la app (2,5 s)

- `trigger-eventos`: si hay n8n local con `n8n-nodes-nokfi` 0.4.0, el desplegable *Events* del **Nokfi Trigger** con
  «Invoice Paid», «Invoice Issued», «Fiscal Deadline» marcados. Si no: réplica local, cuenta de demo, Desarrolladores →
  Webhooks en modo prueba, con esos tres eventos. Sin claves visibles.

## Piezas (lo nuevo)

- **Escena `mapaLuz`:** iconos genéricos con halo, líneas de luz en arco (trazo con brillo que avanza y deja estela),
  encendido por evento; pasos `{ en, evento, hacia, etiqueta }`. Sin logos de otras marcas.
- Música: `3-music-promotion.mp3` (distinta de la Bit Shift del A1-A4). Entregar también `video-sin-musica.mp4`.

## Comprobaciones

- Eventos del **Trigger de n8n 0.4.0** (`integrations/n8n/nodes/NokfiTrigger/NokfiTrigger.node.ts:51-63`):
  `invoice.paid`, `invoice.issued`, `fiscal.deadline` («7 days or 1 day away») están. **No usar** `invoice.overdue` ni
  `leak.detected`: existen como webhooks pero no en el Trigger 0.4.0.
- Webhooks reales en Pro y Max; en modo prueba con `nk_test_` en todos los planes (`docs/api.md:657`, `:723`).
- **Corregido de la ficha:** «Cada cosa que pasa en Nokfi puede avisar…» → «elige los eventos» (no todo evento está en el
  Trigger).

## Texto de la publicación (propuesta)

«No mires si ya te han pagado: que te avise cuando pase. Con el Nokfi Trigger de n8n, una factura pagada, una emitida o
un plazo a 7 días encienden tu hoja, tu correo o el chat del equipo. #automatizacion #n8n #autonomos #webhooks»

Sin voz (modelo A): no lleva texto para ElevenLabs.
