# r048 · Plan · A13 «Metáfora plana + encuesta» (sin voz)

- **Modelo nuevo: A13 · Metáfora plana** (familia A, sin voz). **Estilo: ilustración plana 2D sobre fondo claro**
  (blanco `#FFFFFF` y azul claro `#DCE9FA`), formas simples sin contorno, sin rejilla ni código. Montador: `a1.mjs` con
  `"tema": "claro"` (fondo liso) y escenas nuevas `plano2d` y `encuesta`.
- **Tema:** proveedores y fugas (hermano sin voz de `g3-plan.md`; publicar separados al menos una semana).
- **Problema:** pagar dos veces la misma factura de un proveedor sin darse cuenta.
- **Regla de una línea:** «Una vez al mes, compara cada proveedor con los meses anteriores.»
- **Duración:** ≈ 20 s. **Nokfi:** 15-20 s (75-100 %).
- **Referencia:** Al-Ameen Funds (app fintech), 1,6 M, 2026-11, probable pago (ficha
  `r048-metafora-plana-fondo-claro-encuesta.md`; solo la mecánica).

## Guion (1080×1920)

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

## Grabación de la app (3 s)

- Igual que `g3-plan.md`: la demo no tiene duplicados ni subidas. Opción A: en la réplica local, añadir al libro de la
  demo un cargo repetido del mismo importe a 3 días (y, si se quiere, un proveedor de software con 3-4 meses estables y un
  12 % más el último) y grabar Finanzas → **Fugas** («Posibles cargos duplicados», «mismo importe en menos de 7 días»).
  Opción B: tarjeta dibujada con esos textos y «Ejemplo».

## Piezas (lo nuevo)

- **Escena `plano2d`:** objetos planos (taza, factura, columnas, check) con *morph* simple (escala + fundido) de taza a
  factura; colores solo de la paleta.
- **Escena `encuesta`:** dos botones con barra que se llena (sin porcentaje inventado: solo la animación).
- Fondo liso claro (opción de r051). Música: `1-chill-lofi-theme.mp3`. Entregar también `video-sin-musica.mp4`.

## Comprobaciones

- `backend/utils/finance.js` `leaks()`: duplicado = mismo número o mismo importe en ≤ 7 días; subida con ≥ 3 meses.
  Textos de la app en `es.js` `leaks.*`; pestaña «Fugas» (`es.js:1224`); `GET /api/finance/leaks` en todos los planes.
- La encuesta no da ninguna cifra (la barra no lleva porcentaje).

## Texto de la publicación (propuesta)

«¿Pagarías dos veces el mismo café? ¿Y la misma factura de un proveedor? Una vez al mes, compara cada proveedor con los
meses anteriores: mismo importe dos veces en una semana o una subida sin avisar, pregunta. ¿Lo haces? #autonomos
#proveedores #ahorro #facturas»

Sin voz (modelo A): no lleva texto para ElevenLabs.
