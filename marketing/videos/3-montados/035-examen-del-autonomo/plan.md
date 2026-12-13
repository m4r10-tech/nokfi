# 035-examen-del-autonomo · plan

Código de la investigación: `r023`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r023 · El examen con barra de tiempo («¿cuántas aciertas?»), sin voz

### Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/jQCBixTpbPY | Liberty Quiz | 3,1 M | 2026-09-01 | 57 s |
| https://www.youtube.com/shorts/C2XYmwRlx60 | Liberty Quiz | 1 M | 2026-11-28 | 56 s |

Canal en español («Quiz de cultura general»). Se vio la hoja de imágenes pública (1 fotograma por segundo), sin sonido:
**no se sabe si lleva voz**. Sale una mano con un rotulador que marca las respuestas: nosotros la quitamos.

### Mecánica segundo a segundo (C2XYmwRlx60)
| s | Qué pasa |
|---|---|
| 0-2 | Una hoja de examen blanca, a pantalla casi completa, sobre fondo verde. Título «CULTURA GENERAL». Se ven las preguntas 1-3 con tres opciones cada una y un icono (globo terráqueo, pagoda). |
| 2-4 | La pregunta 1 se subraya en rojo. Debajo aparece una **barra de tiempo roja** que se vacía (unos 5 s). |
| 4-9 | La barra se acaba; la respuesta correcta se marca con un ✓ rojo (Rusia). |
| 9-50 | Se repite con las preguntas 2-5; la hoja se desplaza hacia arriba para enseñar la siguiente. Al final, la hoja entera con todos los ✓. |
| 50-56 | (supuesto) Recuento «¿cuántas has acertado?». |

### Por qué engancha
- **Reto personal con reloj:** el espectador contesta mentalmente antes de que se acabe la barra. Cada pregunta es un
  bucle de 8-10 s con su propio final.
- La hoja entera se ve desde el principio: el espectador sabe cuántas faltan y se queda hasta la última.
- Comentarios gratis: «yo saqué 4/5».

### Voz
**Funciona sin voz:** las preguntas están escritas, la barra marca el ritmo y un «tic-tac» y un «ding» bastan.

### Cómo se aplicaría a Nokfi
**Problema:** reglas del autónomo que casi todo el mundo falla y que nadie se atreve a preguntar.

Hoja de examen dibujada, «EXAMEN DEL AUTÓNOMO · 3 preguntas», sin mano: el ✓ se dibuja solo (trazo de M2). Barra de
tiempo en azul Nokfi.

| Pregunta | Opciones | Correcta | Fuente (en el banco de problemas) |
|---|---|---|---|
| 1. Primer año como profesional: ¿qué retención pones? | 15 % · 7 % · 0 % | **7 %**, el año de alta y los dos siguientes, si se lo comunicas por escrito al cliente | RIRPF art. 95.1 (banco nº 7) |
| 2. Trabajo para una empresa terminado el 20 de marzo: ¿hasta cuándo puedes hacer la factura? | El mismo día · Antes del 16 de abril · Cuando cobres | **Antes del 16 de abril** | RF art. 11.1 (banco nº 11) |
| 3. La factura de anuncios de Meta llega sin IVA: ¿qué haces en tu 303? | Nada · La pago con IVA · Lo pongo como devengado y deducible: se anula | **La tercera** | LIVA arts. 84.Uno.2.º y 97.Uno.4.º (banco nº 9) |

- Cierre (al 80 %): «Las tres, comprobadas en Nokfi»: 2 s de la calculadora de retención con el 7 % elegido
  (`frontend/src/utils/spainRates.js`, opción 7 %). Las preguntas 2 y 3 solo se nombran: Nokfi no avisa del día 16 ni
  trata las facturas de Meta.
- **Llamada social:** «¿Cuántas has acertado? Comenta 0, 1, 2 o 3.»
- Rótulos de alcance fijos: «profesionales» (pregunta 1), «cliente empresa o autónomo» (pregunta 2).

### Riesgos
- Más de 3 preguntas no cabe en 25-30 s con 8 s por pregunta.
- La hoja con preguntas y opciones tiene mucho texto: comprobar que se lee en el móvil (letra de 54 px o más).

## 2 · Preparación (plan de edición aprobado)

## r023 · Plan · A6 «Examen con barra de tiempo» (sin voz)

- **Modelo nuevo: A6 · Examen** (familia A, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). Hoja de examen dibujada, una pregunta
  cada vez, tres opciones y una **barra de tiempo azul que se vacía**; al acabar, la buena se marca con un ✓ que se
  dibuja solo (sin mano). Nuevo frente al A4: no se pausa ni se elige al azar; se contesta con la cabeza contra reloj.
- **Tema:** tres dudas reales (retención de los nuevos, plazo de la factura, factura de Meta sin IVA).
- **Problema:** reglas que casi todo el mundo falla y nadie pregunta. Cada respuesta deja una regla de una línea.
- **Duración:** 28,8 s (36 tiempos de 0,8 s). **Nokfi:** 23,2-25,6 s (≈ 80-89 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 32 px): «Normas a diciembre de 2026 · cifras de ejemplo».

### Guion escena a escena (tema oscuro del A1, hoja blanca)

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

### Grabación de la app (una, 2,4 s; nueva)

- `calc-ret-7` (biblio `a1`, tema oscuro): réplica local, cuenta de demo, `/app/calculadoras`, pestaña «Retención de
  IRPF», base `1000`, IVA 21 %, retención **7 %**. Se ve «Total a cobrar 1.140,00 €» (1.000 + 210 − 70). Marca `res`.

### Piezas

- **Escena nueva `examen` (piezas/sin-voz/v1.js):** `{ tipo: "examen", ini, fin, paso: "1/3", pregunta, opciones: [...], barra: [ini, fin], buena: 1, nota, alcance? }`.
  Hoja DOM blanca; opciones con la letra en un círculo (se puede copiar el estilo de `opciones` de `piezas/con-voz/v4.js`);
  ✓ como trazo SVG que se dibuja en 0,4 s; la barra baja de forma lineal y cambia a gris en el último segundo (sin rojo
  ni parpadeo).
- `ventana`, `lupa` y `final` del A4.
- Música: **Chill LoFi Theme** (Howling_Hound_Music, Pixabay, en `licencias.md`), baja; el tic-tac marca el ritmo.
  Entregar también `video-sin-musica.mp4`.

### Fuentes y comprobaciones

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

### Texto de la publicación (propuesta)

«Examen del autónomo: 1) Recién dado de alta como profesional: 7 %, el año de alta y los dos siguientes, si se lo
comunicas por escrito al cliente. 2) Cliente empresa: la factura, antes del día 16 del mes siguiente. 3) Factura de
anuncios de Meta sin IVA: va en tu 303 como IVA que debes y que deduces, y sale 0 (si deduces el IVA). ¿Cuántas has
acertado? #autonomos #facturas #iva #retenciones #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A6 · «Examen del autónomo» (r023) · montado 2026-12-06

- **Vídeo:** `videos/3-montados/035-examen-del-autonomo/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (7,0 s: pregunta 1 respondida), texto `texto.txt`.
- **Guion:** `videos/3-montados/035-examen-del-autonomo/guion.json` (`sin-voz.mjs`, sin voz). Escenas `examen` (intro, 3 preguntas de 7,2 s: opciones 0-0,8, barra 0,8-4,8, ✓ y nota desde 4,8), `ventana` con la grabación y `final` (hoja con los tres ✓ y logo).
- **Código:** escena `examen` en `piezas/sin-voz/v2.js`: hoja blanca, opciones con letra en círculo, barra azul que se vacía en 4 s y pasa a gris el último segundo (sin rojo ni parpadeo), ✓ dibujado en SVG, puntos de progreso 1/3-3/3 arriba a la derecha.
- **Grabación nueva:** `biblioteca/grabaciones/desarrolladores/calc-ret-7.mp4|json` (réplica local, cuenta de demo, retención 7 %; marca `res`), grabada en la misma sesión que `calc-ret-15`. Lupa sobre «Total a cobrar 1.140,00 €».
- **Música:** Chill LoFi Theme (Howling_Hound_Music) desde 28,79 s (un golpe fuerte en el 0,8), pulso 0,922 s; tic por medio segundo durante la barra y `ding` en la respuesta.

### Comprobado
- Duración 28,8 s; −14,2 LUFS integrado (sin música −15,9), LRA 0,8; sin negros.
- Hojas de fotogramas (18) y 9 fotos `--foto`. Nada superpuesto (en la primera prueba el ✓ tapaba «que» en la opción C larga: arreglado reservando sitio al ✓). Preguntas arriba, hoja 640-1220, barra 1250, nota 1270-1420, rótulo 1530.
- Respuestas: B 7 % · B hasta el 15 de abril · C IVA que debo y deduzco; nota de la 3 con el alcance «Si deduces el IVA de tus gastos». Las preguntas 2 y 3 no se atribuyen a Nokfi.
- Cuentas: 1.000 + 210 − 70 = 1.140; 100 × 0,21 = 21.

### Pendiente / dudas
1. Los títulos de 4 líneas (pregunta 2) usan `revela: 2` para fijarse en ≈ 1 s.
2. La opción C de la pregunta 3 va a 38 px en dos líneas (más pequeña que las demás).
3. Se nombra «Meta» como en el plan (sin logo).
