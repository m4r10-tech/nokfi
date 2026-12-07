# r054 · Cada venta enciende el mapa: lo pequeño (una compra) se une a lo enorme (el globo con datos en vivo) · encargo B

## Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/f7Sq6qiPUXo` «Real-time Black Friday sales light up world's largest LED screen» | Shopify (494 k suscriptores) | 1.343.409 | 2025-11-28 | 62 s |

Pieza de marca (probablemente con promoción). Visto en la hoja de fotogramas (≈1 por segundo), sin sonido. Personas
reales y una pantalla gigante: **solo se toma la mecánica**.

## Mecánica segundo a segundo
| Tiempo | Qué pasa | Recurso |
|---|---|---|
| 0-9 s | Caras que miran hacia arriba, iluminadas por algo que no se ve | Expectación |
| 9-12 s | Un artesano; un móvil con un producto y el botón de compra | Una sola venta, pequeña |
| 12-18 s | Corte al globo enorme con líneas de luz entre ciudades | **De lo pequeño a lo enorme** |
| 18-30 s | Notificación «nuevo pedido» en el móvil → la línea de luz sale de esa ciudad y llega al globo | **Cada evento = una línea que vuela** |
| 30-48 s | Más ventas, más líneas; el globo se llena; gente celebrando | Acumulación |
| 48-62 s | Ojo en primer plano con el reflejo del globo → la marca en el globo | Cierre en el símbolo |

## Por qué engancha
- Hace visible algo invisible (datos que viajan) y lo hace bonito.
- Cada notificación tiene consecuencia visual inmediata.

## Cómo se aplicaría a Nokfi (sin voz, estilo «mapa de luz» en azul y blanco; no rejilla hacker)
**Webhooks**, tema pendiente «Que tu flujo se entere solo»: un móvil pequeño recibe «Factura pagada» → sale una línea de
luz hacia un mapa de tu negocio (iconos: tu hoja de cálculo, tu chat de equipo, tu correo) → «Factura emitida», «Plazo
del 303 en 7 días» → cada evento enciende su línea. Eventos reales del Trigger de n8n (`NokfiTrigger.node.ts`):
`invoice.issued`, `invoice.paid`, `invoice.unpaid`, `fiscal.deadline` (7 y 1 días antes), `analysis.completed`,
`quota.threshold`. Cierre: «Cada cosa que pasa en Nokfi puede avisar a tus herramientas.» Plan: Pro y Max (claves
reales); prueba con `nk_test_`.

## Riesgos
- Sin logos de otras marcas (ni Slack ni Google): iconos genéricos.
- `invoice.overdue` y `leak.detected` existen como webhooks pero **no** están en el Trigger de n8n 0.4.0: no
  enseñarlos como opción del nodo.
