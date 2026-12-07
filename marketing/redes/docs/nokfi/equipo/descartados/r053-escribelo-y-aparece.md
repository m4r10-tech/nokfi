**DESCARTADO (revisor, 2026-12-08):** roza r033/r034/r038/r039 (lo que hace la IA) y la referencia es un anuncio pagado de 18 M basado en imagen generada (estudio que se materializa): no se puede replicar sin generar imágenes.

# r053 · «Escríbelo y aparece»: una frase escrita que se convierte en el resultado (anuncio de IA de un SaaS) · encargo B

## Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/-i0xQKHmhO8` «Type it, Make It – Create with AI Tools from Squarespace» | Squarespace (109 k suscriptores) | 18.135.053 | 2026-10-08 | 15 s |

18 M con 109 k suscriptores: **es un anuncio con promoción pagada** (no se puede separar lo orgánico). Visto en la hoja
de fotogramas (≈1 por segundo), sin sonido. Sale una persona real y la imagen final la genera la IA del producto:
**solo se toma la mecánica**.

## Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-2 s | Fondo de estudio blanco; una persona pequeña en el centro con un portátil; logo | Mucho aire, plano general |
| 2-5 s | La frase «Make an image of a lush garden in full bloom» se escribe **detrás** del personaje, en blanco y grande | **Texto que se escribe en el decorado** |
| 5-9 s | Plano cenital del portátil: la imagen aparece en la web | Resultado dentro de la interfaz |
| 9-11 s | **El jardín aparece de verdad alrededor del personaje** en el estudio | **Lo escrito se materializa** en la escena |
| 11-15 s | «A website makes it real» → logo | Tipografía final |

## Por qué engancha
- La promesa entera en una imagen: escribes → aparece. Se entiende sin sonido en 10 s.
- El estudio vacío que se llena es un antes/después instantáneo.

## Cómo se aplicaría a Nokfi (sin voz, estilo «estudio blanco»)
Para el **asistente con tus cifras** o para **emitir una factura** desde n8n:
- Estudio blanco vacío, el palito con un portátil; detrás se escribe «¿Quién me debe y desde cuándo?» → plano del chat
  real en la cuenta demo (2-3 s) → alrededor del palito **aparecen** las tarjetas con cada cliente, importe y días
  (las mismas del libro) → «Tus cifras, no las de un manual». Chat: no gasta créditos (`backend/routes/chat.js`).
- Variante n8n: se escribe «Cada día 1, factura a Estudio Lima por 600 €» → aparecen la factura numerada, el PDF y el
  sobre volando (Schedule Trigger de n8n + `Invoice › Issue`).
**Cuidado:** el chat se pisa con r038 (aprobada) y r039 (en espera); la variante n8n es tema pendiente («Esta factura se
emite sola»).

## Riesgos
- n8n no «entiende» frases: la frase escrita es el **rótulo** de lo que hace el flujo, no un prompt. No prometer que se
  le habla a n8n.
- Nada de imágenes generadas: las tarjetas son piezas propias.
