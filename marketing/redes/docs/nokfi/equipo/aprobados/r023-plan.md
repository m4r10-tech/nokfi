# r023 · Plan · A6 «Examen con barra de tiempo» (sin voz)

- **Modelo nuevo: A6 · Examen** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). Hoja de examen dibujada, una pregunta
  cada vez, tres opciones y una **barra de tiempo azul que se vacía**; al acabar, la buena se marca con un ✓ que se
  dibuja solo (sin mano). Nuevo frente al A4: no se pausa ni se elige al azar; se contesta con la cabeza contra reloj.
- **Tema:** tres dudas reales (retención de los nuevos, plazo de la factura, factura de Meta sin IVA).
- **Problema:** reglas que casi todo el mundo falla y nadie pregunta. Cada respuesta deja una regla de una línea.
- **Duración:** 28,8 s (36 tiempos de 0,8 s). **Nokfi:** 23,2-25,6 s (≈ 80-89 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 32 px): «Normas a diciembre de 2026 · cifras de ejemplo».

## Guion escena a escena (tema oscuro del A1, hoja blanca)

Zonas: etiqueta mono 290-400 (`// PREGUNTA 1/3`, azul `#5AA2FF`) y tres puntos de progreso a la derecha; título
440-600 (la pregunta, blanco, 60-64 px, 2-3 líneas); hoja 640-1300 con las tres opciones (tarjetas 860 × 150, 56 px);
barra de tiempo 1320-1350; nota de la respuesta 1370-1490 (44 px). Nada se toca.

| t (s) | Etiqueta | Título (exacto) | Hoja / barra / nota | Sonido |
|---|---|---|---|---|
| 0-1,6 | `// EXAMEN DEL AUTÓNOMO` | «3 preguntas.» / «¿Cuántas aciertas?» | Entra la hoja con «EXAMEN DEL AUTÓNOMO» y tres casillas vacías | golpe en el 0,8 |
| 1,6-2,4 | `// PREGUNTA 1/3` | «Te acabas de dar de alta como profesional. ¿Qué retención pones?» | Entran las opciones: «A · 15 %», «B · 7 %», «C · 0 %» | pop |
| 2,4-6,4 | igual | igual | Barra azul llena → vacía en 4 s | tic-tac |
| 6,4-8,8 | igual | igual | ✓ dibujado en **B**, que se pone azul; A y C bajan al 40 %. Nota: «El año de alta y los 2 siguientes, si se lo dices por escrito al cliente» | ding |
| 8,8-9,6 | `// PREGUNTA 2/3` | «Terminas un trabajo para una empresa el 20 de marzo. ¿Hasta cuándo puedes hacer la factura?» | «A · Ese mismo día», «B · Hasta el 15 de abril», «C · Cuando te pague» | pop |
| 9,6-13,6 | igual | igual | Barra 4 s | tic-tac |
| 13,6-16,0 | igual | igual | ✓ en **B**. Nota: «Cliente empresa o autónomo: antes del día 16 del mes siguiente» | ding |
| 16,0-16,8 | `// PREGUNTA 3/3` | «Te llega la factura de anuncios de Meta sin IVA. ¿Qué haces en tu 303?» | «A · Nada: no lleva IVA», «B · Le sumo el 21 % y lo pago», «C · Lo pongo como IVA que debo y que deduzco» | pop |
| 16,8-20,8 | igual | igual | Barra 4 s | tic-tac |
| 20,8-23,2 | igual | igual | ✓ en **C**. Nota: «100 € de anuncios: 21 € que debes − 21 € que deduces = 0 €» y debajo, 34 px: «Si deduces el IVA de tus gastos» | ding |
| 23,2-25,6 | `// COMPRUÉBALO` | «La 1, en la calculadora de Nokfi» | Escena `ventana` con la grabación `calc-ret-7`; `lupa` sobre «Total a cobrar 1.140,00 €» | zas |
| 25,6-28,8 | — | «¿Cuántas has acertado?» / «Comenta 0, 1, 2 o 3» | La hoja entera con los tres ✓; logo pequeño al final | cierre |

Las preguntas 2 y 3 **no** se atribuyen a Nokfi (no avisa del día 16 ni trata las facturas de Meta).

## Grabación de la app (una, 2,4 s; nueva)

- `calc-ret-7` (biblio `a1`, tema oscuro): réplica local, cuenta de demo, `/app/calculadoras`, pestaña «Retención de
  IRPF», base `1000`, IVA 21 %, retención **7 %**. Se ve «Total a cobrar 1.140,00 €» (1.000 + 210 − 70). Marca `res`.

## Piezas

- **Escena nueva `examen` (a1-piezas.js):** `{ tipo: "examen", ini, fin, paso: "1/3", pregunta, opciones: [...], barra: [ini, fin], buena: 1, nota, alcance? }`.
  Hoja DOM blanca; opciones con la letra en un círculo (se puede copiar el estilo de `opciones` de `editor4-piezas4.js`);
  ✓ como trazo SVG que se dibuja en 0,4 s; la barra baja de forma lineal y cambia a gris en el último segundo (sin rojo
  ni parpadeo).
- `ventana`, `lupa` y `final` del A4.
- Música: **Chill LoFi Theme** (Howling_Hound_Music, Pixabay, en `musica-licencias.md`), baja; el tic-tac marca el ritmo.
  Entregar también `video-sin-musica.mp4`.

## Fuentes y comprobaciones

- **Pregunta 1:** RIRPF (RD 439/2007), art. 95.1: 7 % «en el período impositivo de inicio de actividades y en los dos
  siguientes, siempre y cuando no hubieran ejercido actividad profesional alguna en el año anterior», con comunicación al
  pagador (https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820, bloque `a95`; banco nº 7). Solo profesionales: va en el
  enunciado («como profesional»).
- **Pregunta 2:** Reglamento de facturación, art. 11.1: si el destinatario es empresario o profesional, «antes del día 16
  del mes siguiente a aquél en que se haya producido el devengo» → 20 de marzo ⇒ hasta el 15 de abril (banco nº 11). No
  se menciona el devengo del IVA en marzo (confunde).
- **Pregunta 3:** LIVA arts. 84.Uno.2.º a) (inversión del sujeto pasivo cuando el prestador no está establecido) y
  97.Uno.4.º (se deduce si está consignado en la autoliquidación); DGT V2050-21 (banco nº 9). ROI y 349 **sin
  confirmar**: no salen. Alcance «si deduces el IVA de tus gastos» (las actividades exentas no deducen).
- Cuentas: 1.000 × 0,21 = 210; 1.000 × 0,07 = 70; 1.000 + 210 − 70 = 1.140. 100 × 0,21 = 21.
- Nokfi: opciones de retención `[15, 7, 19, 1, 0]` en `frontend/src/utils/spainRates.js:10`; `IrpfCalc` en
  `frontend/src/components/calculators.jsx`; «Total a cobrar» en `frontend/src/i18n/es.js:539`. Las calculadoras no
  gastan créditos.

## Texto de la publicación (propuesta)

«Examen del autónomo: 1) Recién dado de alta como profesional: 7 %, el año de alta y los dos siguientes, si se lo
comunicas por escrito al cliente. 2) Cliente empresa: la factura, antes del día 16 del mes siguiente. 3) Factura de
anuncios de Meta sin IVA: va en tu 303 como IVA que debes y que deduces, y sale 0 (si deduces el IVA). ¿Cuántas has
acertado? #autonomos #facturas #iva #retenciones #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
