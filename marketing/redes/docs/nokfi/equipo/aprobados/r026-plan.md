# r026 · Plan · A7 «Cuadrícula: el mismo encargo, cuatro métodos» (sin voz, en bucle)

- **Modelo nuevo: A7 · Cuadrícula 2×2** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). Arriba el encargo fijo;
  debajo, **cuatro paneles iguales** que calculan a la vez y se paran a distinto tiempo; «¿Cuál usas tú? Vota 1-4».
  Corto y en bucle, como el original (6-11 s). Nuevo frente a A3 (bucle de tarjetas): aquí se **comparan** cuatro
  respuestas al mismo problema.
- **Paneles = métodos, no marcas.** Ningún nombre ni logo de otra IA; no se insinúa que nadie se equivoque.
- **Tema:** caja. **Problema:** mirar el saldo del banco y creer que es lo que puedes gastar.
- **Regla de una línea:** «El saldo no es lo que puedes gastar: resta impuestos, pagos, gastos fijos y colchón.»
- **Duración:** 12,0 s (15 tiempos de 0,8 s), el último fotograma empalma con el primero. **Nokfi:** 9,6-12,0 s (80-100 %).
- **Rótulo fijo** abajo (y≈1540, 30 px): «Negocio de ejemplo de Nokfi (clave de prueba) · cifras del 06-12-2026».

## Cifras (respuesta real de `spendable_now` con clave de prueba, 2026-12-06)

`cash` 8.000 · `taxes` 615 · `payables` 0 · `recurring` 605 · `cushion` 1.000 → `spendable` **5.780**.
Los impuestos dependen de la fecha: **el día de montar, volver a pedirla y usar sus cifras** (las cuatro de los paneles
salen de las mismas partes).

| Panel | Método (rótulo, 40 px) | Cifra final (72 px) |
|---|---|---|
| 1 | «A ojo: el saldo» | 8.000 € |
| 2 | «− impuestos» | 7.385 € |
| 3 | «− impuestos − gastos fijos» | 6.780 € |
| 4 | «− impuestos − pagos − fijos − colchón» | 5.780 € |

## Guion (tema oscuro del A1)

Zonas: etiqueta `// ENCARGO` 290-340; encargo 350-560 (blanco, 60 px, 2 líneas); cuadrícula 600-1400 (4 paneles de
480 × 380 con 30 px de hueco, borde azul `#2F7FE0`, número del panel en un círculo arriba a la izquierda); línea de
abajo 1420-1500 (52 px). Nada se toca.

| t (s) | Encargo / línea de abajo | Cuadrícula | Sonido |
|---|---|---|---|
| 0-1,6 | Encargo: «Tengo 8.000 € en el banco.» / «¿Cuánto puedo gastar este mes?» | Los 4 paneles entran a la vez (escala 0,9 → 1) con su método | golpe en el 0,8 |
| 1,6-8,0 | igual | Las cuatro cifras cuentan desde 8.000 hacia abajo a la vez; se paran: panel 1 en el 2,4 (no baja), panel 2 en el 4,0, panel 3 en el 5,6, panel 4 en el 7,2. Cada parada, un golpe corto y la cifra crece un 6 % | tic por parada |
| 8,0-9,6 | Abajo: «Saldo − impuestos − pagos − fijos − colchón» | Quietos; el panel 4 con brillo azul | impacto |
| 9,6-12,0 | Abajo: «¿Cuál usas tú? Vota 1-4» | El panel 4 gira (eje Y, 0,4 s) y por detrás es una tarjeta de código (estilo `.codigo` del A1) con la respuesta real recortada: `"spendable": 5780`, `"cash": 8000`, `"taxes": 615`, `"payables": 0`, `"recurring": 605`, `"cushion": 1000`; etiqueta encima «Nokfi · spendable_now». A los 11,6 vuelve a girar al panel y empalma con el principio | zas |

## Grabación de la app

No hace falta: `spendable_now` no está en el Playground (`backend/routes/dev.js:154-166`). La tarjeta de código lleva la
respuesta real de la herramienta con clave de prueba (como hizo el A2): pedirla con una clave `nk_test_` en la réplica
local (`POST /api/v1/agent/spendable_now`) o con `node -e` sobre `services/agents/context.js` (`spendableNow`, `livemode:false`).

## Piezas

- **Escena nueva `cuadricula` (a1-piezas.js):** `{ tipo: "cuadricula", ini, fin, encargo: [l1, l2], paneles: [{ n, metodo, desde, hasta, paraEn }], abajo: [{ en, txt }], gira: { panel: 4, en, vuelve, codigo: [...], hl: [...] } }`.
  Contador con cifras de ancho fijo (tabular) para que no bailen. Comprobar en el móvil que se leen las 4 cifras.
- Reutilizar `.codigo` de `a1-pagina.html`.
- Música: **Bit Shift** (como A1/A4), un tramo distinto del de A1 y A4. Entregar también `video-sin-musica.mp4`.

## Comprobaciones

- `spendable_now`: `docs/api.md:771` (partes `cash`, `taxes`, `payables`, `recurring`, `cushion`); cálculo en
  `backend/services/agents/context.js:65-71` (saldo − impuestos con plazo abierto − facturas por pagar − gastos fijos −
  colchón; no cuenta cobros futuros); negocio de ejemplo `context.js:21-38` (saldo 8.000, colchón 1.000).
- Clave de prueba en todos los planes; reales en Pro y Max (`docs/api.md`, §10).
- Ninguna norma fiscal: solo una cuenta de caja.

## Texto de la publicación (propuesta)

«Mismo encargo, cuatro métodos: ¿cuánto puedo gastar si tengo 8.000 € en el banco? El saldo no es lo que puedes gastar:
resta impuestos, pagos, gastos fijos y colchón. El 4 es el único que no te da un susto en abril. ¿Cuál usas tú?
#autonomos #dinero #finanzas #ia #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
