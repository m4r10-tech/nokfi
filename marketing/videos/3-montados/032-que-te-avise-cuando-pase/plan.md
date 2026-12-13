# 032-que-te-avise-cuando-pase · plan

Código de la investigación: `r054`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r054 · Cada venta enciende el mapa: lo pequeño (una compra) se une a lo enorme (el globo con datos en vivo) · encargo B

### Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/f7Sq6qiPUXo` «Real-time Black Friday sales light up world's largest LED screen» | Shopify (494 k suscriptores) | 1.343.409 | 2025-11-28 | 62 s |

Pieza de marca (probablemente con promoción). Visto en la hoja de fotogramas (≈1 por segundo), sin sonido. Personas
reales y una pantalla gigante: **solo se toma la mecánica**.

### Mecánica segundo a segundo
| Tiempo | Qué pasa | Recurso |
|---|---|---|
| 0-9 s | Caras que miran hacia arriba, iluminadas por algo que no se ve | Expectación |
| 9-12 s | Un artesano; un móvil con un producto y el botón de compra | Una sola venta, pequeña |
| 12-18 s | Corte al globo enorme con líneas de luz entre ciudades | **De lo pequeño a lo enorme** |
| 18-30 s | Notificación «nuevo pedido» en el móvil → la línea de luz sale de esa ciudad y llega al globo | **Cada evento = una línea que vuela** |
| 30-48 s | Más ventas, más líneas; el globo se llena; gente celebrando | Acumulación |
| 48-62 s | Ojo en primer plano con el reflejo del globo → la marca en el globo | Cierre en el símbolo |

### Por qué engancha
- Hace visible algo invisible (datos que viajan) y lo hace bonito.
- Cada notificación tiene consecuencia visual inmediata.

### Cómo se aplicaría a Nokfi (sin voz, estilo «mapa de luz» en azul y blanco; no rejilla hacker)
**Webhooks**, tema pendiente «Que tu flujo se entere solo»: un móvil pequeño recibe «Factura pagada» → sale una línea de
luz hacia un mapa de tu negocio (iconos: tu hoja de cálculo, tu chat de equipo, tu correo) → «Factura emitida», «Plazo
del 303 en 7 días» → cada evento enciende su línea. Eventos reales del Trigger de n8n (`NokfiTrigger.node.ts`):
`invoice.issued`, `invoice.paid`, `invoice.unpaid`, `fiscal.deadline` (7 y 1 días antes), `analysis.completed`,
`quota.threshold`. Cierre: «Cada cosa que pasa en Nokfi puede avisar a tus herramientas.» Plan: Pro y Max (claves
reales); prueba con `nk_test_`.

### Riesgos
- Sin logos de otras marcas (ni Slack ni Google): iconos genéricos.
- `invoice.overdue` y `leak.detected` existen como webhooks pero **no** están en el Trigger de n8n 0.4.0: no
  enseñarlos como opción del nodo.

## 2 · Preparación (plan de edición aprobado)

## r054 · Plan · A14 «Mapa de luz: cada cosa que pasa avisa» (sin voz)

- **Modelo nuevo: A14 · Mapa de luz** (familia A, sin voz). **Estilo: mapa de luz azul y blanco** sobre marino liso
  `#0B1A33`, líneas de luz que vuelan en arco; **sin rejilla, sin código, sin texto que se descifra** (no es el
  futurista/hacker del A1/A2). Montador: `sin-voz.mjs` con escena nueva `mapaLuz` (no reutilizar el `mapa` del A2, que lleva
  rejilla y tarjetas de JSON).
- **Tema pendiente:** webhooks / Trigger de n8n, «que tu flujo se entere solo».
- **Problema:** enterarse tarde (o a mano) de que una factura se ha pagado o de que llega un plazo.
- **Regla de una línea:** «No mires si ha pasado: que te avise cuando pase.»
- **Duración:** ≈ 18 s. **Nokfi:** 13-18 s (72-100 %).
- **Referencia:** Shopify, 1,3 M, 2025-11 (ficha `r054-cada-venta-enciende-el-mapa.md`).

### Guion (1080×1920)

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

### Grabación de la app (2,5 s)

- `trigger-eventos`: si hay n8n local con `n8n-nodes-nokfi` 0.4.0, el desplegable *Events* del **Nokfi Trigger** con
  «Invoice Paid», «Invoice Issued», «Fiscal Deadline» marcados. Si no: réplica local, cuenta de demo, Desarrolladores →
  Webhooks en modo prueba, con esos tres eventos. Sin claves visibles.

### Piezas (lo nuevo)

- **Escena `mapaLuz`:** iconos genéricos con halo, líneas de luz en arco (trazo con brillo que avanza y deja estela),
  encendido por evento; pasos `{ en, evento, hacia, etiqueta }`. Sin logos de otras marcas.
- Música: `music-promotion.mp3` (distinta de la Bit Shift del A1-A4). Entregar también `video-sin-musica.mp4`.

### Comprobaciones

- Eventos del **Trigger de n8n 0.4.0** (`integrations/n8n/nodes/NokfiTrigger/NokfiTrigger.node.ts:51-63`):
  `invoice.paid`, `invoice.issued`, `fiscal.deadline` («7 days or 1 day away») están. **No usar** `invoice.overdue` ni
  `leak.detected`: existen como webhooks pero no en el Trigger 0.4.0.
- Webhooks reales en Pro y Max; en modo prueba con `nk_test_` en todos los planes (`docs/api.md:657`, `:723`).
- **Corregido de la ficha:** «Cada cosa que pasa en Nokfi puede avisar…» → «elige los eventos» (no todo evento está en el
  Trigger).

### Texto de la publicación (propuesta)

«No mires si ya te han pagado: que te avise cuando pase. Con el Nokfi Trigger de n8n, una factura pagada, una emitida o
un plazo a 7 días encienden tu hoja, tu correo o el chat del equipo. #automatizacion #n8n #autonomos #webhooks»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A14 · «Que te avise cuando pase» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `videos/3-montados/032-que-te-avise-cuando-pase/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `videos/3-montados/032-que-te-avise-cuando-pase/guion.json` (sale de `fabrica/montar/generar-automatizaciones.py`; `sin-voz.mjs` + `piezas/sin-voz/v3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** mapa de luz azul/blanco sobre marino liso (#0B1A33), sin rejilla. **Duración:** 18,0 s.
- **Sonido:** con música −14,1 LUFS, pico −3,6 dB; sin música −16,6 LUFS, pico −1,5 dB. Música: 3-music-promotion desde 18,0 s.

- Escenas: «¿Cuántas veces miras si ya te han pagado?» (flecha de recargar que gira) → «Que te avise cuando pase» → Factura cobrada (`invoice.paid`) enciende la hoja → Factura emitida (`invoice.issued`) el correo → Plazo fiscal en 7 días (`fiscal.deadline`) el chat → «No mires si ha pasado: que te avise cuando pase» → tarjeta real de Webhooks → «Webhooks reales en Pro y Max · de prueba, en todos los planes» + logo.
- Grabación nueva: `biblioteca/grabaciones/automatizaciones/eventos-webhook.mp4|json` (Desarrolladores → Webhooks, modo prueba; se marcan «Factura cobrada», «Factura emitida» y «Plazo fiscal»).
- Cambios frente al plan: «Factura **cobrada**» (es el texto de la app) en vez de «Factura pagada»; el rótulo de la tarjeta dice «Nokfi Trigger en n8n · o Webhooks en Nokfi» porque la grabación es la página de Webhooks, no n8n.

### Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `sin-voz.mjs` (como en A4).

### Dudas / defectos
1. No es bucle: empieza con el mapa apagado y acaba con el logo.
2. `video-sin-musica` a −16,6 LUFS (medio punto bajo −16; subirlo dejaría el pico por encima de −1 dB).
