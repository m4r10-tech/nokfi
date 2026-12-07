# r051 · Plan · A11 «Tipográfico que se apila» (sin voz, en bucle)

- **Modelo nuevo: A11 · Tipográfico** (familia A, sin voz). **Estilo: tipográfico grande sobre fondo blanco liso**, sin
  rejilla, sin código ni texto que se descifra. Montador: `a1.mjs` con `"tema": "claro"` y escena nueva `apila`.
- **Tema:** n8n (hermano corto y sin voz de `g1-plan.md`; publicar separados al menos una semana).
- **Problema:** copiar a mano los mismos datos de cada pedido a cada factura.
- **Regla de una línea:** «Que la factura la haga el pedido.»
- **Duración:** 14,4 s (18 tiempos de 0,8 s), el último fotograma empalma con el primero. **Nokfi:** 10,4-14,4 s
  (72-100 %).
- **Referencia:** Spotify (no oficial), 464 k, 2020 (ficha `r051-tipografico-que-se-apila.md`).

## Guion (1080×1920, fondo `#FFFFFF`; letra marino `#0B1A33`; palabra que cambia en azul `#2F7FE0`)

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

## Grabación de la app

No lleva (el estilo es solo tipografía). Si se quiere una prueba, la factura `TEST-` de `g1-plan.md` en una tarjeta de
1,5 s entre 12,0 y 13,2.

## Piezas (lo nuevo)

- **Escena nueva `apila` (a1-piezas2.js o a1-piezas3.js):** `{ tipo: "apila", ini, fin, filas: [{ en, txt, azul }],
  vueltas: [{ en, porFila }], blanco: { en, dur } }`. Filas que entran arriba y empujan, compresión de la pila.
- **Fondo liso** para `tema: "claro"`: opción `"fondo": "liso"` sin degradado ni puntos de luz (el `fondoClaro` de A3
  lleva puntos).
- Música: `5-technology-synthpop.mp3` (pulso marcado), corte en seco a los 7,2 s. Entregar también
  `video-sin-musica.mp4`.

## Comprobaciones

- Caso de uso «Invoice every paid order» (`integrations/n8n/README.md:94`) y emitir sin IA ni cuota (`:54`). Nodo
  0.4.0. Claves `nk_live_` en Pro y Max, `nk_test_` en todos (`docs/api.md:635`). No se cita ningún evento del Trigger.

## Texto de la publicación (propuesta)

«Copiar el nombre. El importe. El IVA. El PDF. El correo. Y otra vez. O que la factura la haga el pedido: n8n + Nokfi.
#autonomos #tiendaonline #automatizacion #n8n #facturas»

Sin voz (modelo A): no lleva texto para ElevenLabs.
