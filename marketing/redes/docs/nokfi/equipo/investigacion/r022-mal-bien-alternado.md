# r022 · «MAL ❌ / BIEN ✅» alternado, sin voz

## Referencia
- **Enlace:** https://www.youtube.com/shorts/_SiXpH3KTQQ
- **Cuenta:** HAM (YouTube)
- **Título:** «Your Kitchen Might Be DIRTY Because of These Design Mistakes! 😳 BAD vs GOOD»
- **Visualizaciones:** 1 M (buscador de YouTube, 2026-12-06), **en uno o dos días**: publicado el 2026-12-04 a las 23:22 (hora del Pacífico); el buscador decía «hace 1 d».
- **Duración:** 25 s.
- **Cómo se vio:** hoja de imágenes pública de YouTube (1 fotograma por segundo, 27 fotogramas), sin sonido. Si lleva
  voz o solo música **no está comprobado**; la descripción es un texto largo, que suele acompañar a una locución.
- **Ojo:** las cocinas parecen imágenes generadas por IA. De ahí solo se toma la mecánica; nosotros dibujamos.

## Mecánica segundo a segundo (vista en la hoja)
| s | Qué pasa |
|---|---|
| 0-3 | Encimera con polvo en una ranura. Arriba, una píldora roja **«BAD ❌»**. Sin otro texto. |
| 3-5 | Mismo plano, mismo encuadre, pero arreglado (sin ranura). La píldora cambia a verde **«GOOD ✅»**. |
| 6-11 | Fregadero con borde (migas) → **BAD**; fregadero bajo encimera → **GOOD**. |
| 11-17 | Zócalo con molduras (polvo) → **BAD**; zócalo liso → **GOOD**. |
| 18-21 | Cocina de gas → **BAD**; vitrocerámica → **GOOD**. |
| 21-25 | Mueble bajo sin hueco → **BAD**; mueble flotante con luz → **GOOD**. Corta en seco. |

Cinco parejas en 25 s, **una cada 4-5 s**. Siempre el mismo encuadre entre el MAL y el BIEN: el ojo ve solo la diferencia.
La única palabra en pantalla es la píldora.

## Por qué engancha
- El espectador **juzga antes de que salga la píldora**, y la píldora le confirma o le corrige: es un mini reto de 2 s,
  repetido cinco veces.
- No hace falta leer ni oír nada: se entiende con el sonido apagado.
- «¿Tu cocina está mal?»: el espectador se compara con lo suyo (efecto espejo). Eso dispara guardar y compartir.

## Voz
**Funciona sin voz.** Solo la píldora, un texto corto arriba en cada pareja y un golpe de sonido distinto para MAL
(zumbido grave) y BIEN (clic).

## Cómo se aplicaría a Nokfi
**Problema:** la factura «que vale» pero que un cliente empresa o Hacienda te puede pedir rehacer. Todos copian una
plantilla vieja.

**Regla de una línea:** «Una factura se entiende sin preguntar: número, qué, cuánto y cuánto IVA.»

Cinco parejas MAL/BIEN sobre **la misma factura dibujada** (mismo encuadre). Solo cambia un campo, que se ilumina:

| MAL ❌ | BIEN ✅ | Fuente (RD 1619/2012, comprobado en el BOE el 2026-12-06) |
|---|---|---|
| «Factura nº 3» (y la anterior era la 1) | «F2026-0003», correlativa | RD 1619/2012 (Reglamento de facturación), art. 6.1.a |
| «Servicios varios» | «Diseño de logotipo · 1 × 800 €» | art. 6.1.f |
| «Total: 968 €» a secas | «Base 800 € · IVA 21 % 168 € · Total 968 €» | art. 6.1.g y h |
| Fecha de hoy, aunque el trabajo fue el mes pasado | Fecha de expedición y **fecha de la operación** | art. 6.1.i (fecha de las operaciones, si es distinta de la de expedición) |
| (cierre) La plantilla de Word con todo esto a mano | La misma factura hecha en Nokfi: número y desglose solos | — |

- Texto arriba en cada pareja: «el número», «el concepto», «el IVA», «la fecha». La regla, al final, en una línea grande.
- **Nokfi, al 80 %:** 2 s de grabación del formulario de factura en un marco: el número sale solo
  (`F2026-0001`, `backend/services/invoicing/model.js:258-259`) y hay campo de **fecha de la operación**
  (`operation_date`, mismo fichero, l. 222-226).
- **Llamada social:** «¿Cuántas te has saltado? Comenta el número.» (sin tener que contestar).
- **Variante para agentes** (mismo formato, otro vídeo): MAL «el agente paga solo» / BIEN «el agente pregunta antes»;
  MAL «pruebas con tu clave real» / BIEN «pruebas con `nk_test_`»; MAL «la IA calcula el IVA de cabeza» / BIEN «la cifra
  viene de una herramienta con fuente y fecha» (`value`, `source`, `as_of`; `docs/api.md` §13 bis).

## Riesgos
- Letras del art. 6.1 (a, f, g, h, i) y art. 11.1 comprobadas en el BOE (`BOE-A-2012-14696`) el 2026-12-06; en el vídeo no hace falta citarlas.
- No repetir el truco de r021 (rectificativa) ni el de b10 (simplificada sin NIF hasta 400 €).
