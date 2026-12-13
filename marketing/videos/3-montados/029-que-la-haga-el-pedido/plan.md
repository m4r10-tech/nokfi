# 029-que-la-haga-el-pedido · plan

Código de la investigación: `r051`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r051 · Tipográfico puro que se apila: la frase se escribe, se repite en filas y termina en el nombre · encargo B

### Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/eH8t7ZQQaNg` «spotify motion graphics ad» | Matheus De Angelis (234 suscriptores) | 463.929 | 2020-03-28 | 13 s |

Anuncio no oficial hecho como ejercicio por un motion designer. Visto en la hoja de fotogramas (en este vídeo
YouTube da ≈8 imágenes por segundo), sin sonido. Sin personas ni imágenes.

### Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-3 s | Fondo negro; «The best music streaming service in the world» se escribe palabra a palabra | Tipografía blanca, grande |
| 3-5 s | La frase se **repite en filas** y las filas se inclinan | Repetición como ritmo |
| 5-7 s | Fondo verde de marca y el logo; las filas cambian a «all your favorite singers / bands / playlists / podcasts» | **Una palabra cambia y el resto se queda** |
| 7-11 s | «Free. Everywhere.» en pantallas que se suceden | Palabras sueltas a golpe |
| 11-13 s | Precio y logo | Cierre |

### Estilo visual
**Tipográfico grande sin rejilla**: solo texto, un color de fondo y uno de marca, cortes a ritmo. Es el estilo
«tipográfico grande» de la lista de Mario.

### Por qué engancha
- Solo texto, pero con ritmo de música: se lee entero sin esfuerzo y dura 13 s.
- La frase que se repite cambiando una palabra hace de estribillo.

### Cómo se aplicaría a Nokfi (sin voz, 12-15 s, en bucle)
Una frase-plantilla con la palabra que cambia, sobre fondo blanco y azul Nokfi:
«Copiar **el nombre**. Copiar **el importe**. Copiar **el IVA**. Copiar **el PDF**. Copiar **el correo**.» (filas que se
apilan y aceleran) → corte en seco a «**O que lo haga el pedido.**» → «Pedido pagado → factura emitida → PDF enviado»
(n8n + nodo Nokfi, `Invoice › Issue`) → logo y «claves reales en Pro y Max». Es la versión sin voz y corta de G1;
puede ir de pieza hermana.

### Riesgos
- Texto que va rápido: cada palabra clave, mínimo 0,6 s en pantalla para que se lea en el móvil.
- Música con pulso marcado (ver `MUSICA.md`), con licencia.

## 2 · Preparación (plan de edición aprobado)

## r051 · Plan · A11 «Tipográfico que se apila» (sin voz, en bucle)

- **Modelo nuevo: A11 · Tipográfico** (familia A, sin voz). **Estilo: tipográfico grande sobre fondo blanco liso**, sin
  rejilla, sin código ni texto que se descifra. Montador: `sin-voz.mjs` con `"tema": "claro"` y escena nueva `apila`.
- **Tema:** n8n (hermano corto y sin voz de `g1-plan.md`; publicar separados al menos una semana).
- **Problema:** copiar a mano los mismos datos de cada pedido a cada factura.
- **Regla de una línea:** «Que la factura la haga el pedido.»
- **Duración:** 14,4 s (18 tiempos de 0,8 s), el último fotograma empalma con el primero. **Nokfi:** 10,4-14,4 s
  (72-100 %).
- **Referencia:** Spotify (no oficial), 464 k, 2020 (ficha `r051-tipografico-que-se-apila.md`).

### Guion (1080×1920, fondo `#FFFFFF`; letra marino `#0B1A33`; palabra que cambia en azul `#2F7FE0`)

Zonas: texto apilado 300-1300 (la mitad superior manda: las filas nuevas entran arriba y empujan hacia abajo); línea de
cierre 1350-1500. Tipografía de sistema de la marca en negrita, 96 px las filas, 120 px la palabra azul. Cada palabra
clave, **mínimo 0,6 s** quieta en pantalla. Nada se toca.

| t (s) | Pantalla | Movimiento | Sonido |
|---|---|---|---|
| 0-0,8 | «Pedido n.º 37» (gris `#526178`, 60 px) | entra de golpe | golpe |
| 0,8-1,6 | «Copiar **el nombre.**» | fila entra arriba con golpe de escala 1,08 → 1 | tic |
| 1,6-2,4 | «Copiar **el importe.**» | empuja la anterior hacia abajo | tic |
| 2,4-3,2 | «Copiar **el IVA.**» | igual | tic |
| 3,2-4,0 | «Sacar **el PDF.**» | igual | tic |
| 4,0-4,8 | «Mandar **el correo.**» | igual | tic |
| 4,8-7,2 | «Pedido n.º 38… 39… 40» | las cinco filas se repiten dos veces más deprisa (0,5 s y 0,35 s por fila) y la pila se comprime; la palabra azul se mantiene ≥ 0,6 s solo en la última vuelta | tics que aceleran |
| 7,2-7,6 | Pantalla en **blanco** | corte en seco | silencio |
| 7,6-10,4 | «O que la factura **la haga el pedido.**» (2 líneas, 110 px) | entra sola, centrada en 600-900 | golpe grave |
| 10,4-13,2 | Tres cajas finas con borde azul, en columna: «Pedido pagado» → «Factura emitida» → «PDF enviado», flechas que se dibujan y ✓ uno a uno; abajo «n8n + Nokfi» | — | *ding* ×3 |
| 13,2-14,4 | Logo Nokfi + «Claves reales en Pro y Max · prueba con clave de prueba» (34 px, gris); el último fotograma = «Pedido n.º 37» | fundido corto | — |

### Grabación de la app

No lleva (el estilo es solo tipografía). Si se quiere una prueba, la factura `TEST-` de `g1-plan.md` en una tarjeta de
1,5 s entre 12,0 y 13,2.

### Piezas (lo nuevo)

- **Escena nueva `apila` (piezas/sin-voz/v2.js o piezas/sin-voz/v3.js):** `{ tipo: "apila", ini, fin, filas: [{ en, txt, azul }],
  vueltas: [{ en, porFila }], blanco: { en, dur } }`. Filas que entran arriba y empujan, compresión de la pila.
- **Fondo liso** para `tema: "claro"`: opción `"fondo": "liso"` sin degradado ni puntos de luz (el `fondoClaro` de A3
  lleva puntos).
- Música: `technology-synthpop.mp3` (pulso marcado), corte en seco a los 7,2 s. Entregar también
  `video-sin-musica.mp4`.

### Comprobaciones

- Caso de uso «Invoice every paid order» (`integrations/n8n/README.md:94`) y emitir sin IA ni cuota (`:54`). Nodo
  0.4.0. Claves `nk_live_` en Pro y Max, `nk_test_` en todos (`docs/api.md:635`). No se cita ningún evento del Trigger.

### Texto de la publicación (propuesta)

«Copiar el nombre. El importe. El IVA. El PDF. El correo. Y otra vez. O que la factura la haga el pedido: n8n + Nokfi.
#autonomos #tiendaonline #automatizacion #n8n #facturas»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A11 · «Que la haga el pedido» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `videos/3-montados/029-que-la-haga-el-pedido/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `videos/3-montados/029-que-la-haga-el-pedido/guion.json` (sale de `fabrica/montar/generar-automatizaciones.py`; `sin-voz.mjs` + `piezas/sin-voz/v3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** tipográfico sobre blanco liso. **Duración:** 14,4 s.
- **Sonido:** con música −14,1 LUFS, pico −4,6 dB; sin música −16,3 LUFS, pico −2,3 dB. Música: 5-technology-synthpop desde 10,0 s; corte en seco de todo el sonido en 7,2-7,6 s (`silencios`).

- Bucle: el primer y el último fotograma son iguales (PSNR 58,7 dB, solo compresión). El texto de empalme acaba 0,07 s antes del final.
- Escenas: pila de tareas por pedido (n.º 37 → 40, cada vez más rápida: filas a 0,26 s y luego 0,1 s) → 0,4 s en blanco (pausa buscada, no es negro) → «O que la factura la haga el pedido» → Pedido pagado → Factura emitida → PDF enviado con ✓ → «n8n + Nokfi» → logo.
- Rótulo del logo: «Claves reales en Pro y Max · prueba con clave de prueba».

### Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `sin-voz.mjs` (como en A4).

### Dudas / defectos
1. El rótulo bajo el logo es pequeño (30 px): se lee, pero va justo.
