# 036-saldo-no-es-gastable · plan

Código de la investigación: `r026`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r026 · Cuadrícula 2×2: el mismo encargo, cuatro respuestas, «¿cuál gana?», sin voz

### Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/hxUexKZeK8w | AI Code Clash | **15 M** | 2026-04-07 | **6 s** |
| https://www.youtube.com/shorts/3NOkQQqKQP4 | Ramanpal Singh - Kwebby | 1,1 M | 2025-07-09 | 11 s |

- Son tan cortos que YouTube no publica hoja de imágenes: se vio **la portada** de cada uno y la descripción. Lo de dentro
  (si las cuatro animaciones se mueven a la vez) es **supuesto** por la descripción («Four AI models, one prompt»).
- Sin personas. Música y nada más (supuesto: no hay subtítulos de voz en la portada).

### Mecánica (portada + descripción)
| s | Qué pasa |
|---|---|
| 0-6 | Arriba, **«Prompt:»** y el encargo en 3 líneas («Create a recursive p5.js fractal tree…»). Debajo, una cuadrícula de **2×2 paneles iguales**, cada uno con su nombre (ChatGPT, Claude, Gemini, DeepSeek) y el resultado moviéndose a la vez. Abajo, «who won??». Bucle. |

En el de Kwebby: título «AI CODING WARS», paneles con marco de color distinto, el encargo abajo y «VOTE BELOW» en rojo.

### Por qué engancha
- **Comparar es automático:** el ojo salta de panel en panel y vuelve a empezar; con 6 s, el vídeo se ve 3-4 veces
  seguidas (bucle), que cuenta como retención alta.
- **«¿Quién ganó?»** empuja a comentar y a discutir en los comentarios sin que el autor conteste.
- El encargo escrito arriba hace que sea justo: todos parten de lo mismo.

### Voz
**Sin voz.** Solo texto y música.

### Cómo se aplicaría a Nokfi
**Problema:** el autónomo mira el saldo del banco y cree que eso es lo que puede gastar.

**Regla de una línea:** «El saldo del banco no es lo que puedes gastar: resta impuestos, pagos y colchón.»

- Arriba, **«Encargo:»** «Tengo 8.400 € en el banco. ¿Cuánto puedo gastar este mes?» (negocio de ejemplo, rotulado).
- Cuatro paneles iguales, dibujados, cada uno con un **método**, no con marcas de otras IA:
  1. «A ojo» → 8.400 €.
  2. «Restando el IVA» → la cifra baja.
  3. «Restando IVA y 130» → baja más.
  4. «Restando impuestos, pagos, gastos fijos y colchón» → la cifra real del negocio de ejemplo.
- Las cuatro cifras cuentan a la vez y se paran a distinto tiempo; la 4 la última. Abajo: «¿Cuál usas tú? Vota 1-4.»
- **Nokfi, al final (2 s):** el panel 4 se gira y es la respuesta real de `spendable_now` en el Playground con clave de
  prueba: `spendable` con sus partes `cash`, `taxes`, `payables`, `recurring`, `cushion` (`docs/api.md` §13 bis). Las
  cifras de los paneles 1-3 se calculan con esas mismas partes para que cuadren.
- 8-10 s en bucle, como el original. Texto de la publicación: la regla y «el 4 es el único que no te da un susto en abril».

### Riesgos
- No poner logotipos ni nombres de otras IA ni insinuar que se equivocan: los paneles son métodos.
- Con clave de prueba, `spendable_now` responde con el negocio de ejemplo de Nokfi: usar sus cifras, no inventarlas.
- Comprobar que 4 cifras en 2×2 se leen en el móvil (cada panel mide ~500 px de ancho).

## 2 · Preparación (plan de edición aprobado)

## r026 · Plan · A7 «Cuadrícula: el mismo encargo, cuatro métodos» (sin voz, en bucle)

- **Modelo nuevo: A7 · Cuadrícula 2×2** (familia A, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). Arriba el encargo fijo;
  debajo, **cuatro paneles iguales** que calculan a la vez y se paran a distinto tiempo; «¿Cuál usas tú? Vota 1-4».
  Corto y en bucle, como el original (6-11 s). Nuevo frente a A3 (bucle de tarjetas): aquí se **comparan** cuatro
  respuestas al mismo problema.
- **Paneles = métodos, no marcas.** Ningún nombre ni logo de otra IA; no se insinúa que nadie se equivoque.
- **Tema:** caja. **Problema:** mirar el saldo del banco y creer que es lo que puedes gastar.
- **Regla de una línea:** «El saldo no es lo que puedes gastar: resta impuestos, pagos, gastos fijos y colchón.»
- **Duración:** 12,0 s (15 tiempos de 0,8 s), el último fotograma empalma con el primero. **Nokfi:** 9,6-12,0 s (80-100 %).
- **Rótulo fijo** abajo (y≈1540, 30 px): «Negocio de ejemplo de Nokfi (clave de prueba) · cifras del 06-12-2026».

### Cifras (respuesta real de `spendable_now` con clave de prueba, 2026-12-06)

`cash` 8.000 · `taxes` 615 · `payables` 0 · `recurring` 605 · `cushion` 1.000 → `spendable` **5.780**.
Los impuestos dependen de la fecha: **el día de montar, volver a pedirla y usar sus cifras** (las cuatro de los paneles
salen de las mismas partes).

| Panel | Método (rótulo, 40 px) | Cifra final (72 px) |
|---|---|---|
| 1 | «A ojo: el saldo» | 8.000 € |
| 2 | «− impuestos» | 7.385 € |
| 3 | «− impuestos − gastos fijos» | 6.780 € |
| 4 | «− impuestos − pagos − fijos − colchón» | 5.780 € |

### Guion (tema oscuro del A1)

Zonas: etiqueta `// ENCARGO` 290-340; encargo 350-560 (blanco, 60 px, 2 líneas); cuadrícula 600-1400 (4 paneles de
480 × 380 con 30 px de hueco, borde azul `#2F7FE0`, número del panel en un círculo arriba a la izquierda); línea de
abajo 1420-1500 (52 px). Nada se toca.

| t (s) | Encargo / línea de abajo | Cuadrícula | Sonido |
|---|---|---|---|
| 0-1,6 | Encargo: «Tengo 8.000 € en el banco.» / «¿Cuánto puedo gastar este mes?» | Los 4 paneles entran a la vez (escala 0,9 → 1) con su método | golpe en el 0,8 |
| 1,6-8,0 | igual | Las cuatro cifras cuentan desde 8.000 hacia abajo a la vez; se paran: panel 1 en el 2,4 (no baja), panel 2 en el 4,0, panel 3 en el 5,6, panel 4 en el 7,2. Cada parada, un golpe corto y la cifra crece un 6 % | tic por parada |
| 8,0-9,6 | Abajo: «Saldo − impuestos − pagos − fijos − colchón» | Quietos; el panel 4 con brillo azul | impacto |
| 9,6-12,0 | Abajo: «¿Cuál usas tú? Vota 1-4» | El panel 4 gira (eje Y, 0,4 s) y por detrás es una tarjeta de código (estilo `.codigo` del A1) con la respuesta real recortada: `"spendable": 5780`, `"cash": 8000`, `"taxes": 615`, `"payables": 0`, `"recurring": 605`, `"cushion": 1000`; etiqueta encima «Nokfi · spendable_now». A los 11,6 vuelve a girar al panel y empalma con el principio | zas |

### Grabación de la app

No hace falta: `spendable_now` no está en el Playground (`backend/routes/dev.js:154-166`). La tarjeta de código lleva la
respuesta real de la herramienta con clave de prueba (como hizo el A2): pedirla con una clave `nk_test_` en la réplica
local (`POST /api/v1/agent/spendable_now`) o con `node -e` sobre `services/agents/context.js` (`spendableNow`, `livemode:false`).

### Piezas

- **Escena nueva `cuadricula` (piezas/sin-voz/v1.js):** `{ tipo: "cuadricula", ini, fin, encargo: [l1, l2], paneles: [{ n, metodo, desde, hasta, paraEn }], abajo: [{ en, txt }], gira: { panel: 4, en, vuelve, codigo: [...], hl: [...] } }`.
  Contador con cifras de ancho fijo (tabular) para que no bailen. Comprobar en el móvil que se leen las 4 cifras.
- Reutilizar `.codigo` de `piezas/sin-voz/pagina.html`.
- Música: **Bit Shift** (como A1/A4), un tramo distinto del de A1 y A4. Entregar también `video-sin-musica.mp4`.

### Comprobaciones

- `spendable_now`: `docs/api.md:771` (partes `cash`, `taxes`, `payables`, `recurring`, `cushion`); cálculo en
  `backend/services/agents/context.js:65-71` (saldo − impuestos con plazo abierto − facturas por pagar − gastos fijos −
  colchón; no cuenta cobros futuros); negocio de ejemplo `context.js:21-38` (saldo 8.000, colchón 1.000).
- Clave de prueba en todos los planes; reales en Pro y Max (`docs/api.md`, §10).
- Ninguna norma fiscal: solo una cuenta de caja.

### Texto de la publicación (propuesta)

«Mismo encargo, cuatro métodos: ¿cuánto puedo gastar si tengo 8.000 € en el banco? El saldo no es lo que puedes gastar:
resta impuestos, pagos, gastos fijos y colchón. El 4 es el único que no te da un susto en abril. ¿Cuál usas tú?
#autonomos #dinero #finanzas #ia #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A7 · «El saldo no es lo que puedes gastar» (r026) · montado 2026-12-06

- **Vídeo:** `videos/3-montados/036-saldo-no-es-gastable/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (8,6 s, los cuatro paneles parados), texto `texto.txt`.
- **Guion:** `videos/3-montados/036-saldo-no-es-gastable/guion.json` (`sin-voz.mjs`, sin voz, `"bucle": true`). Una sola escena `cuadricula` de 12,0 s.
- **Código:** escena `cuadricula` en `piezas/sin-voz/v2.js` (archivo nuevo, se carga detrás de `piezas/sin-voz/v1.js`); `sin-voz.mjs` copia `piezas/sin-voz/v2.js` y tiene efectos nuevos (`ding`, `zumbido`, `clic`, `timbre`, `golpe`); `piezas/sin-voz/pagina.html` carga `piezas2.js`. A1-A4 no cambian: fotogramas 3,1 y 17,5 s del A4 vueltos a pintar = idénticos al vídeo aprobado (diferencia de píxeles 0 en el 99 %; solo compresión).
- **Cifras:** pedidas de nuevo el 06-12-2026 a `POST /api/v1/agent/spendable_now` con una clave `nk_test_` en la réplica local (cuenta de demo, `backend/scripts/demo-account.js`, BD temporal): `cash` 8.000 · `taxes` 615 · `payables` 0 · `recurring` 605 · `cushion` 1.000 → `spendable` 5.780. Iguales a las del plan. Paneles: 8.000 / 7.385 / 6.780 / 5.780.
- **Música:** Bit Shift desde 99,15 s (tramo distinto de A1-A4), entrada y salida de 0,06 s para el bucle.

### Comprobado
- Duración 12,0 s; −14,1 LUFS integrado (sin música −14,6), LRA 0,8; blackdetect sin negros.
- Hoja de 8 fotogramas del vídeo final + 8 fotos `--foto`: título arriba (3 líneas, 362-560), cuadrícula 612-1410, línea de abajo 1432, rótulo 1530 en una línea. Nada se toca.
- El último fotograma (11,95 s) es igual que el primero: cuatro paneles a 8.000 €, escala 0,9.
- El panel 4 gira en el 9,6 y enseña la tarjeta `nokfi · spendable_now`; vuelve en el 11,6.

### Pendiente / dudas
1. La tarjeta enseña la respuesta **recortada** como pide el plan (`"spendable": 5780`…). La real lleva cada cifra dentro de un objeto (`"spendable": { "value": 5780, … }`).
2. El código de la tarjeta (27 px en un panel de 480) se lee justo en el móvil; si Mario lo quiere más grande, el giro podría ampliar el panel 4.
3. Durante el giro (≈ 9,8 y 11,8 s) el panel se ve de canto un instante: es la transición, no un fallo.
