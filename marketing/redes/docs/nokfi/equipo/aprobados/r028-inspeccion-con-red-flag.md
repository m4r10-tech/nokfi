# r028 · Inspección con lista que se tacha y sello «RED FLAG» (antes de pagar a un proveedor), sin voz

## Referencia
- **Enlace:** https://www.youtube.com/shorts/VXqMpbnkCyg
- **Cuenta:** On Wheels Rise (YouTube)
- **Título:** «5 Used Car Checks That Expose a Wrecked Car»
- **Visualizaciones:** 2,5 M (buscador de YouTube, 2026-12-06). **Fecha:** 2026-10-11. **Duración:** 58 s.
- **Cómo se vio:** hoja de imágenes pública (1 fotograma por segundo), sin sonido. Lleva **voz** (subtítulo palabra a
  palabra) y **manos** señalando el motor: eso no se copia.

## Mecánica segundo a segundo
| s | Qué pasa |
|---|---|
| 0-3 | Titular amarillo «5 CHECKS BEFORE YOU BUY USED» arriba; el motor en primer plano. Frase: «los cinco que los vendedores odian». |
| 3-5 | Aparece en la **esquina de arriba a la izquierda una mini lista** con los 5 puntos (fecha de fabricación, tapón del aceite, columna de dirección, tornillos del salpicadero, faros), aún sin marcar. Píldora «CHECK 1/5». |
| 5-12 | Comprobación 1: una etiqueta con la fecha, un **círculo rojo** sobre ella y un sello **«RED FLAG»** inclinado. El punto 1 de la mini lista se marca. |
| 12-24 | «CHECK 2/5»: abrir el tapón con el motor en marcha; humo → sello «RED FLAG». Punto 2 marcado. |
| 24-58 | «CHECK 3/5», «4/5», «5/5» con el mismo ritmo: mirar, círculo rojo, sello, punto marcado. |

## Por qué engancha
- **Contador visible (1/5 … 5/5) y lista en la esquina:** el espectador sabe cuánto falta y quiere llegar al 5.
- El **sello «RED FLAG»** es un golpe visual y sonoro que premia cada paso.
- Es **útil de verdad**: el espectador se lleva una lista para la próxima vez (guardados).

## Voz
El original lleva voz. **Funciona sin voz** si cada comprobación es un rótulo de 3-6 palabras; la lista de la esquina
ya cuenta la historia.

## Cómo se aplicaría a Nokfi
**Problema:** pagar una factura de proveedor que no se debía pagar: ya pagada, repetida, con las sumas mal o, lo peor,
**con el IBAN cambiado** por un correo falso (el fraude BEC; INCIBE tiene casos reales:
https://www.incibe.es/empresas/blog/historias-reales-suplantaron-mi-proveedor-y-mi-empresa-estafaron y recomienda no
aceptar cambios de cuenta por simple correo:
https://www.incibe.es/empresas/blog/fraude-en-rrhh-el-cambio-de-cuenta-bancaria-que-puede-desviar-nominas).

**Gancho:** «4 cosas que miro antes de pagar una factura de proveedor.»

**Regla de una línea (la del 4/4):** «¿Te cambian el IBAN por correo? Llama al número de siempre antes de pagar.»

Factura de proveedor dibujada en el centro; mini lista arriba a la izquierda (con margen, sin tapar nada):

| Paso | Lo que se mira | Sello si falla |
|---|---|---|
| 1/4 | ¿Ya la pagué? | RED FLAG: «ya pagada» |
| 2/4 | ¿Es la misma que la del mes pasado con otro número? | RED FLAG: «repetida» |
| 3/4 | ¿Base + IVA = total? | RED FLAG: «no cuadra» |
| 4/4 | ¿El IBAN es el de siempre? | RED FLAG: «IBAN cambiado» + teléfono que suena |

- Al 80 %: «Mi agente de IA lo mira antes que yo»: 2 s de `check_action` con `type: "pay"` en el Playground (clave de
  prueba). Los cuatro pasos son motivos reales de `block`: `already_paid`, `duplicate`, `totals_mismatch`,
  `iban_changed` (`docs/api.md` §13 bis). El ejemplo de la documentación ya da `"verdict": "block"` con «Esta factura ya
  consta como pagada».
- Decir en pantalla lo que dice la documentación: «Nokfi solo revisa: no paga ni frena un pago hecho fuera».
- **Llamada social:** «Envíaselo a quien paga las facturas en tu empresa.»

## Riesgos
- Lo del teléfono no es una norma: es un consejo de seguridad. Citar INCIBE en el texto de la publicación, no como ley.
- El IBAN: Nokfi guarda una huella y los 4 últimos caracteres; si se enseña en pantalla, solo `····1234`.
