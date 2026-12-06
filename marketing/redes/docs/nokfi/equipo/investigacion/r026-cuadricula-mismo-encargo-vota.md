# r026 · Cuadrícula 2×2: el mismo encargo, cuatro respuestas, «¿cuál gana?», sin voz

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/hxUexKZeK8w | AI Code Clash | **15 M** | 2026-04-07 | **6 s** |
| https://www.youtube.com/shorts/3NOkQQqKQP4 | Ramanpal Singh - Kwebby | 1,1 M | 2025-07-09 | 11 s |

- Son tan cortos que YouTube no publica hoja de imágenes: se vio **la portada** de cada uno y la descripción. Lo de dentro
  (si las cuatro animaciones se mueven a la vez) es **supuesto** por la descripción («Four AI models, one prompt»).
- Sin personas. Música y nada más (supuesto: no hay subtítulos de voz en la portada).

## Mecánica (portada + descripción)
| s | Qué pasa |
|---|---|
| 0-6 | Arriba, **«Prompt:»** y el encargo en 3 líneas («Create a recursive p5.js fractal tree…»). Debajo, una cuadrícula de **2×2 paneles iguales**, cada uno con su nombre (ChatGPT, Claude, Gemini, DeepSeek) y el resultado moviéndose a la vez. Abajo, «who won??». Bucle. |

En el de Kwebby: título «AI CODING WARS», paneles con marco de color distinto, el encargo abajo y «VOTE BELOW» en rojo.

## Por qué engancha
- **Comparar es automático:** el ojo salta de panel en panel y vuelve a empezar; con 6 s, el vídeo se ve 3-4 veces
  seguidas (bucle), que cuenta como retención alta.
- **«¿Quién ganó?»** empuja a comentar y a discutir en los comentarios sin que el autor conteste.
- El encargo escrito arriba hace que sea justo: todos parten de lo mismo.

## Voz
**Sin voz.** Solo texto y música.

## Cómo se aplicaría a Nokfi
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

## Riesgos
- No poner logotipos ni nombres de otras IA ni insinuar que se equivocan: los paneles son métodos.
- Con clave de prueba, `spendable_now` responde con el negocio de ejemplo de Nokfi: usar sus cifras, no inventarlas.
- Comprobar que 4 cifras en 2×2 se leen en el móvil (cada panel mide ~500 px de ancho).
