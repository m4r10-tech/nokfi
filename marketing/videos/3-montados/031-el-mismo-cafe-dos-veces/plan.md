# 031-el-mismo-cafe-dos-veces · plan

Código de la investigación: `r048`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r048 · Metáfora plana sobre fondo claro + encuesta «Sí / Aún no» + móvil al final (motion 2D, fintech) · encargo B

### Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/watch?v=rlKrklvUoIo` «Diversify Your Income Stream With Al Ameen Funds App» | Al-Ameen Funds (2 k suscriptores) | 1.601.167 | 2026-11-21 | 38 s |

1,6 M en dos semanas con un canal de 2 k suscriptores: **casi seguro es promoción pagada** (no se puede comprobar).
Sirve por el estilo, no como prueba de viralidad orgánica. Visto en la hoja de fotogramas (≈1 por segundo), sin sonido.
Sin personas.

### Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-3 s | Fondo blanco-gris; «Would you put your entire month's grocery budget into just one item?» se escribe palabra a palabra; a la derecha, una cesta se llena de comida | Texto azul marino con **palabras clave en naranja**; ilustración plana |
| 3-6 s | La cesta se convierte en **un solo producto gigante** con un «?» | Metáfora absurda |
| 6-10 s | «Then why put all your investment money in one place?»: monedas caen en la cesta | Mismo objeto, nuevo sentido |
| 10-15 s | Aparece una línea de gráfico encima; baja y **la cesta vuelca**; desaparece | Física simple (caída, vuelco) |
| 15-24 s | Fondo azul: «Mutual funds can spread investments across different holdings» → la pila central se reparte en iconos alrededor → «That's diversification» con un anillo | Cambio de fondo = cambio de capítulo; **anillo de reparto** |
| 24-27 s | «It helps manage risk, but doesn't eliminate it» + velocímetro de riesgo | Matiz honesto con un indicador |
| 27-31 s | «Have you heard of diversification before?» con botones **Yes / Not yet**; un cursor pulsa «Yes»; aparece «Tell us below» y una caja de comentario | **Encuesta dibujada** que pide comentar |
| 31-38 s | Móvil con la app + botón «Download…»; aviso legal | Producto al final |

### Estilo visual
**Flat 2D sobre fondo claro**, dos colores de marca + uno de acento, iconos de línea, sin rejilla ni brillo. Muy
distinto del A1-A9.

### Por qué engancha
- Pregunta absurda de la vida diaria (toda la compra en un solo producto) que traduce un concepto financiero.
- La encuesta dibujada provoca el comentario sin pedirlo con palabras.

### Cómo se aplicaría a Nokfi (sin voz, estilo «claro plano»)
Tema que no se ha usado: **gastos recurrentes y cargos duplicados** (pantalla de fugas: «Posibles cargos duplicados»,
«Posibles subidas de precio», «Gastos recurrentes y suscripciones… Revisa si sigues usando todo lo que pagas»;
`frontend/src/i18n/es.js` `leaks.*`). «¿Pagarías dos veces el mismo café?» → la taza se duplica → «¿Y la misma factura
de un proveedor?» → dos facturas iguales con «mismo importe en menos de 7 días» → «Una vez al mes, compara cada
proveedor con el mes anterior» → encuesta «¿Lo haces? Sí / Aún no» → tarjeta con la pantalla real de fugas (cuenta
demo) 2-3 s. Colores: blanco, azul Nokfi y gris; acento azul claro (no naranja).

### Riesgos
- Las cifras del ejemplo deben salir de la cuenta demo o rotularse «ejemplo».
- Comprobar en la réplica local que la cuenta demo tiene un duplicado y una subida para grabar.

## 2 · Preparación (plan de edición aprobado)

## r048 · Plan · A13 «Metáfora plana + encuesta» (sin voz)

- **Modelo nuevo: A13 · Metáfora plana** (familia A, sin voz). **Estilo: ilustración plana 2D sobre fondo claro**
  (blanco `#FFFFFF` y azul claro `#DCE9FA`), formas simples sin contorno, sin rejilla ni código. Montador: `sin-voz.mjs` con
  `"tema": "claro"` (fondo liso) y escenas nuevas `plano2d` y `encuesta`.
- **Tema:** proveedores y fugas (hermano sin voz de `g3-plan.md`; publicar separados al menos una semana).
- **Problema:** pagar dos veces la misma factura de un proveedor sin darse cuenta.
- **Regla de una línea:** «Una vez al mes, compara cada proveedor con los meses anteriores.»
- **Duración:** ≈ 20 s. **Nokfi:** 15-20 s (75-100 %).
- **Referencia:** Al-Ameen Funds (app fintech), 1,6 M, 2026-11, probable pago (ficha
  `r048-metafora-plana-fondo-claro-encuesta.md`; solo la mecánica).

### Guion (1080×1920)

Zonas: pregunta arriba 300-560 (marino 76 px sobre ficha blanca); escena 620-1400; encuesta 1420-1560. Nada se toca.

| t (s) | Arriba | Escena (plana) | Sonido |
|---|---|---|---|
| 0-3 | «¿Pagarías dos veces el mismo café?» | Una taza plana azul en una mesa; aparece **otra igual** al lado con *pop* | *pop* |
| 3-5,5 | «Claro que no.» | Una de las tazas se tacha con un trazo gris oscuro `#3A4150` | trazo |
| 5,5-9 | «¿Y la misma factura de un proveedor?» | Las tazas se transforman en dos facturas planas iguales: «49,90 €» y «49,90 €», fechas a 3 días; «Ejemplo» debajo | *whoosh* |
| 9-12,5 | «Una vez al mes: compara cada proveedor» | Tres columnas (meses) de un proveedor; dos señales con ✓: «Mismo importe 2 veces en una semana» · «Sube sin avisar» | *ding* ×2 |
| 12,5-15 | «¿Lo haces?» | Encuesta: dos botones planos «Sí» / «Aún no»; el «Aún no» se llena hasta 70 % (animación, sin cifra real) | tic |
| 15-18 | «Nokfi lo marca» | Tarjeta con la pantalla de Fugas (ver abajo), 3 s | — |
| 18-20 | «Envíaselo a quien paga sin mirar» | Logo; las dos tazas de nuevo, una tachada (empalma con el principio) | acorde |

### Grabación de la app (3 s)

- Igual que `g3-plan.md`: la demo no tiene duplicados ni subidas. Opción A: en la réplica local, añadir al libro de la
  demo un cargo repetido del mismo importe a 3 días (y, si se quiere, un proveedor de software con 3-4 meses estables y un
  12 % más el último) y grabar Finanzas → **Fugas** («Posibles cargos duplicados», «mismo importe en menos de 7 días»).
  Opción B: tarjeta dibujada con esos textos y «Ejemplo».

### Piezas (lo nuevo)

- **Escena `plano2d`:** objetos planos (taza, factura, columnas, check) con *morph* simple (escala + fundido) de taza a
  factura; colores solo de la paleta.
- **Escena `encuesta`:** dos botones con barra que se llena (sin porcentaje inventado: solo la animación).
- Fondo liso claro (opción de r051). Música: `chill-lofi-theme.mp3`. Entregar también `video-sin-musica.mp4`.

### Comprobaciones

- `backend/utils/finance.js` `leaks()`: duplicado = mismo número o mismo importe en ≤ 7 días; subida con ≥ 3 meses.
  Textos de la app en `es.js` `leaks.*`; pestaña «Fugas» (`es.js:1224`); `GET /api/finance/leaks` en todos los planes.
- La encuesta no da ninguna cifra (la barra no lleva porcentaje).

### Texto de la publicación (propuesta)

«¿Pagarías dos veces el mismo café? ¿Y la misma factura de un proveedor? Una vez al mes, compara cada proveedor con los
meses anteriores: mismo importe dos veces en una semana o una subida sin avisar, pregunta. ¿Lo haces? #autonomos
#proveedores #ahorro #facturas»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A13 · «El mismo café dos veces» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `videos/3-montados/031-el-mismo-cafe-dos-veces/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `videos/3-montados/031-el-mismo-cafe-dos-veces/guion.json` (sale de `fabrica/montar/generar-automatizaciones.py`; `sin-voz.mjs` + `piezas/sin-voz/v3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** ilustración plana 2D sobre blanco. **Duración:** 20,0 s.
- **Sonido:** con música −14,2 LUFS, pico −1,4 dB; sin música −14,6 LUFS, pico −1,4 dB. Música: 1-chill-lofi desde 40,0 s.

- Escenas: dos tazas («¿Pagarías dos veces el mismo café?» → «Claro que no», la segunda tachada) → dos facturas 49,90 € del 3 y 6 nov → columnas Sep/Oct/Nov con «Mismo importe 2 veces en una semana» y «Sube sin avisar» → encuesta «¿Lo haces?» Sí / Aún no → «Nokfi lo marca» → «Envíaselo a quien paga sin mirar» + logo.
- La tarjeta «Fugas» es **dibujada** (no grabada): textos de la app («Posibles cargos duplicados», «mismo importe en menos de 7 días»), rótulo «Ejemplo» y pie «Tarjeta dibujada con los textos de la app · ejemplo». No se tocó el backend.
- Importes con «Importes de ejemplo» / «Ejemplo · mismo importe, a 3 días».

### Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `sin-voz.mjs` (como en A4).

### Dudas / defectos
1. Arreglados antes del render: la raya de la barra de la encuesta cruzaba «Aún no» (quitada) y el marco azul de la tarjeta tocaba el texto (más margen).
