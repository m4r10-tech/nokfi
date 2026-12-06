# «Este es X: ayer… y hoy…»: un fallo típico resuelto delante de todos

- **Enlace:** `tiktok.com/@sintaxio.es/video/7712863091607735574`, el mismo vídeo que r018. Aquí se analiza **su
  estructura de historia**; r018 analiza el reto final.
- **Cifras (2026-12-05):** 7.920 visualizaciones, 288 «me gusta», 115 guardados; 2026-11-27, 27 s.
- **Con la misma estructura:** «Este es Nico y media clase le copia…» (`…/video/7712484709451812118`), **13.500
  visualizaciones**. Es el segundo mejor vídeo de los diez.
- **Cómo se ha visto:** subtítulos con tiempos y portada: muñeca 3D con gafas sobre un examen corregido, «Esta es Vera.»

## Mecánica segundo a segundo

| Tiempo | Qué pasa |
|---|---|
| 0-2,2 s | **Presentación con nombre propio** y el *antes*: «Esta es Vera y ayer analizaba así…», con un examen lleno de tachones |
| 2,6-5,2 s | El *después*, como promesa: «…y hoy media clase le pide que corrija los deberes» |
| 5,8-8,4 s | «Todo empezó cuando la profe la sacó a la pizarra» (la escena del miedo) |
| 8,7-12,7 s | El caso y **el error de todos**: «Se me olvidaron las llaves» → «toda la clase dijo: el sujeto es *yo*» |
| 13,3-15,9 s | **La solución**: «el sujeto era *las llaves*» |
| 16,6-22,2 s | Reconocimiento («la profe la miró dos veces») y la marca: «lo había comprobado en sintaxio.es» |

## Por qué funciona

- Es un **arco de transformación** de 25 s con un personaje concreto.
- El nudo es un **error que comete casi todo el mundo**, y la solución cabe en una frase.
- La marca es la explicación de por qué Vera acertó.

## Problema que resuelve

Un error concreto y frecuente, corregido delante de todos.

## Aplicación a Nokfi: «Este es Dani: ayer borró una factura. Hoy…»

| Tiempo | Qué pasa |
|---|---|
| 0-3 s | Monigote (M2) delante del ordenador: «Este es Dani. Ayer se equivocó en una factura… y la borró» (la factura se rompe en pedazos) |
| 3-6 s | Promesa del después: «Hoy sabe hacerlo bien a la primera» |
| 6-11 s | **El error de todos**: «Lo que hace casi todo el mundo: borrar la factura o cambiar el importe y volver a enviarla con el mismo número» (✗ grande) |
| 11-19 s | **La solución**: «Una factura emitida no se borra ni se cambia. Se hace una **factura rectificativa**: con su propio número, que dice qué factura corrige y por cuánto». Dibujo: la F-0042 queda intacta y al lado aparece la R-0001 «rectifica F-0042 · −50 €» |
| 19-22 s | Prueba breve: un móvil dibujado con el botón real de Nokfi «Emitir rectificativa». Voz: «En Nokfi es un botón: copia la factura y tú solo ajustas la diferencia» |
| 22-25 s | «¿Has borrado alguna vez una factura? Comenta 👇» |

## Comprobación fiscal

**Reglamento de facturación, RD 1619/2012, art. 15** (BOE `BOE-A-2012-14696`, leído el 2026-12-05):

- Hay que emitir una rectificativa cuando la factura original no cumple los requisitos o tiene cuotas mal calculadas,
  y cuando cambia la base imponible (art. 80 de la Ley del IVA).
- Se hace «mediante la emisión de una nueva factura en la que se haga constar los datos identificativos de la factura
  rectificada».
- Se emite en cuanto se conoce el error, siempre que no hayan pasado **cuatro años** desde el devengo.
- El art. 15.5 permite poner los importes como la diferencia o como los importes corregidos con la diferencia aparte.
- No hace falta decir «es ilegal borrarla». Basta con «no se borra: se rectifica». Nada de dar sanciones en cifra.

## Funciones de Nokfi (comprobadas en el i18n)

- El botón «Emitir rectificativa».
- El texto «La factura {n} no se cambia: se emite una rectificativa con las diferencias. Las líneas vienen en
  negativo…».
- La serie «R».

## Riesgos

- Cómo se borraba la factura del ejemplo: hay que dibujarlo con software o papel genérico, sin la marca de ningún
  programa.
- Que solape con M2 (también es una historia con monigotes). Aquí manda la estructura *antes → error de todos →
  regla → después*. El revisor decide si es una variante de M2.
- No mezclarlo con VERI*FACTU: es otro tema y Nokfi no lo hace.
