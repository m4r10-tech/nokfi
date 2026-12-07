# r050 · Plan · A12 «Maqueta 3D del móvil que se despieza» (sin voz)

- **Modelo nuevo: A12 · Maqueta 3D** (familia A, sin voz). **Estilo: maqueta 3D sencilla sobre fondo claro** (blanco
  roto `#EEF2F8`, sombra blanda), sin rejilla ni código. Distinto de M4 (móvil de frente con voz): aquí el móvil gira y
  se despieza en capas. Montador: `a1.mjs` con `"tema": "claro"` (fondo liso) y escena nueva `movil3d`.
- **Tema:** cierre de mes / resumen mensual (hermano sin voz de `g2-plan.md`; publicar separados al menos una semana).
- **Problema:** no saber cómo cerró el mes hasta pasar horas con la hoja de cálculo.
- **Regla de una línea:** «Cierra el mes el día 1 con cinco cifras. Siempre las mismas.»
- **Duración:** ≈ 22 s. **Nokfi:** 16-22 s (≈ 73-100 %).
- **Referencia:** portafolio de motion, 240 k, 2023 (ficha `r050-maqueta-3d-movil-fondo-claro.md`).

## Guion (1080×1920)

Zonas: rótulo arriba 300-560 (marino `#0B1A33`, 72 px, en su ficha blanca); escena 620-1450; línea de abajo 1480-1560.
Las etiquetas de cada capa van **a la derecha** de su capa, nunca encima. Nada se toca.

| t (s) | Rótulo arriba | Escena | Sonido |
|---|---|---|---|
| 0-2,5 | «Día 1. ¿Cómo cerraste el mes?» | Un móvil 3D (marco gris metal, pantalla oscura) cae sobre la mesa clara con rebote y sombra | golpe suave |
| 2,5-5 | «¿Dos horas de hoja de cálculo?» + «Ejemplo» | El móvil se enciende con una hoja de cálculo que se alarga y baja de la pantalla; reloj «2 h» | tic-tac |
| 5-7 | «Mejor: cinco cifras. Siempre las mismas.» | La hoja se recoge; la pantalla queda en blanco | *whoosh* |
| 7-15 | (se mantiene) | El móvil **gira 30°** y se **despieza en cinco capas** que se separan en vertical, una cada 1,5 s, con su etiqueta: 1 «Resultado del mes» · 2 «Impuestos del trimestre» · 3 «Lo que te deben» · 4 «Gastos fijos» · 5 «Próximo plazo». Sin cifras (o rotuladas «Ejemplo») | *clic* por capa |
| 15-16 | — | Las capas vuelven a juntarse; el móvil gira de frente | *zip* |
| 16-19 | «Nokfi te las manda el día 1 por correo» | En la pantalla llega un aviso «Tu resumen del mes» con un sobre (dibujado, sin cifras) | *ding* |
| 19-22 | «Sin IA · en todos los planes» / abajo: «Ajustes → Resumen mensual por email» | Tarjeta con la grabación `ajuste-resumen` (2 s) junto al móvil; logo | acorde |

## Grabación de la app (una, 2 s)

- `ajuste-resumen` (la misma que `g2-plan.md`): réplica local, cuenta de demo, Ajustes → «Resumen mensual por email».

## Piezas (lo nuevo)

- **Escena nueva `movil3d` (a1-piezas):** móvil con volumen (canto, cristal, sombra), CSS 3D (`a1-pagina.html` ya
  trabaja con transformaciones 3D); pasos `{ en, cae }`, `{ en, gira: grados }`, `{ en, despieza: n, etiquetas: [...] }`,
  `{ en, junta }`, `{ en, pantalla: "hoja"|"blanco"|"aviso" }`.
- Fondo liso claro (misma opción `"fondo": "liso"` que r051).
- Música: `4-tokyo-sunset.mp3` (suave). Entregar también `video-sin-musica.mp4`.

## Comprobaciones

- `backend/services/monthlySummary.js:1-11`: día 1, resultado del mes, impuestos del trimestre, cobros pendientes,
  gastos recurrentes, caja y próximo plazo; «la IA no interviene». Se envía a toda licencia activa con la casilla puesta
  (sin filtro de plan) y viene activado por defecto (`schema4.js:277`). La caja solo sale si hay saldo puesto: por eso
  la quinta capa es «Próximo plazo» y no «Caja».

## Texto de la publicación (propuesta)

«Día 1: ¿cómo cerraste el mes? Cinco cifras, siempre las mismas: resultado, impuestos del trimestre, lo que te deben,
gastos fijos y próximo plazo. Nokfi te las manda por correo el día 1, sin IA. #autonomos #finanzas #pymes»

Sin voz (modelo A): no lleva texto para ElevenLabs.
