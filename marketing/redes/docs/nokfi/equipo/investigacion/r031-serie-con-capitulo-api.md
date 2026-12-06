# r031 · Serie con número de capítulo («lo que necesitas saber · Parte N»): la API en 30 s, con voz o sin ella

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/mUrJ98CELsc | Remnantov | 3,1 M («Part 2») | 2024-05-06 | 57 s |
| https://www.youtube.com/shorts/Npv7gJgT_M4 | Remnantov | 1,1 M («Part 3») | no comprobada | no comprobada |

- Título: «War Thunder Tips You NEED to Know | Part 2». Se vio la hoja de imágenes pública (1 fotograma por segundo), sin
  sonido. Es **todo grabación de pantalla del juego**, sin caras (salvo un clip de 2 s de una película al principio,
  que no se copia). Música: Vivaldi, «Invierno» (dominio público; la grabación puede no serlo). Subtítulo verde
  palabra a palabra: lleva **voz** (supuesto por el subtítulo).
- Es una **serie**: las partes 2 y 3 superan el millón cada una.

## Mecánica segundo a segundo (Part 2)
| s | Qué pasa |
|---|---|
| 0-3 | Gancho con queja: «Does War Thunder feel unfair?» sobre un golpe «HIT» con un círculo rojo. |
| 3-8 | Público concreto: «If you're grinding Silver Lions or trying to get a new vehicle, these tips are for you». Contador de moneda del juego (1.518.002) en la esquina. |
| 8-10 | Rótulo **«tip No. 1»** sobre el menú del juego. |
| 10-30 | El truco, grabado en el juego, con el subtítulo; termina con la recompensa en pantalla («Enemy Kill Assist +10»). |
| 30-57 | «tip No. 2», «tip No. 3»… con el mismo ritmo. |

Patrón: **queja → «esto es para ti si…» → tip No. N con prueba en pantalla → recompensa visible**. Siempre el mismo
título con «Part N» para que el espectador busque las demás.

## Por qué engancha
- **Serie:** «Part 2» hace pensar que hay una 1 y una 3: se ven las otras (más vídeos vistos por persona).
- El gancho nombra a **quién va dirigido**: el que no se siente aludido se va, el que sí se queda hasta el final.
- Cada truco termina en una **recompensa que se ve** (el «+10»).

## Voz
El original, con voz. **Se puede sin voz** al estilo del A1: cada capítulo es corto y la prueba es la pantalla.

## Cómo se aplicaría a Nokfi
**Problema (para quien conecta su facturación a n8n, Make o un agente):** errores típicos de integración que cuestan
dinero o tiempo. Cada capítulo deja **una regla de una línea** que vale con cualquier API.

Título fijo: **«API en 30 segundos · Capítulo N»**. Gancho de público: «Si conectas tus facturas a una automatización,
esto es para ti.»

| Capítulo | Queja (gancho) | Regla de una línea | Prueba en Nokfi (2 s) |
|---|---|---|---|
| 1 | «Mi flujo pregunta cada minuto si han pagado» | «No preguntes cada minuto: que te avisen.» (webhook) | Evento `invoice.paid` o `fiscal.deadline` (7 y 1 días antes) llegando firmado (`docs/api.md` §12) |
| 2 | «Se cortó la conexión y emití la factura dos veces» | «Manda siempre la misma `Idempotency-Key` al reintentar.» | Segundo envío con la misma clave → la misma factura y `Idempotent-Replayed: true`; en `invoices` es obligatoria (`docs/api.md`, §11) |
| 3 | «Me da miedo probar con mis datos reales» | «Prueba primero con datos inventados.» | Clave `nk_test_`: negocio de ejemplo, no toca nada real (`docs/api.md` §13 bis) |

- Recompensa visible al final de cada capítulo, como el «+10» del original: «0 consultas inútiles», «1 factura, no 2»,
  «0 datos reales tocados».
- Cierre: «Capítulo 2, mañana.» (solo si de verdad se publica la serie seguida).
- Planes: claves reales en Pro y Max; de prueba en todos.

## Riesgos
- La serie exige constancia: r015 se descartó en parte por eso. Proponer **3 capítulos montados de una vez** y
  publicarlos seguidos.
- No es la app a pantalla completa (lección I9): cada capítulo es un esquema animado y la prueba de 2 s va en un marco.
- Música: Vivaldi es de dominio público, pero las grabaciones no siempre; solo con licencia (ver `musica-licencias.md`).
