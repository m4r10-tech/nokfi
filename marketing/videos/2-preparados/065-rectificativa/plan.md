# 065-rectificativa · plan

Código de la investigación: `r021`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## «Este es X: ayer… y hoy…»: un fallo típico resuelto delante de todos

- **Enlace:** `tiktok.com/@sintaxio.es/video/7712863091607735574`, el mismo vídeo que r018. Aquí se analiza **su
  estructura de historia**; r018 analiza el reto final.
- **Cifras (2026-12-05):** 7.920 visualizaciones, 288 «me gusta», 115 guardados; 2026-11-27, 27 s.
- **Con la misma estructura:** «Este es Nico y media clase le copia…» (`…/video/7712484709451812118`), **13.500
  visualizaciones**. Es el segundo mejor vídeo de los diez.
- **Cómo se ha visto:** subtítulos con tiempos y portada: muñeca 3D con gafas sobre un examen corregido, «Esta es Vera.»

### Mecánica segundo a segundo

| Tiempo | Qué pasa |
|---|---|
| 0-2,2 s | **Presentación con nombre propio** y el *antes*: «Esta es Vera y ayer analizaba así…», con un examen lleno de tachones |
| 2,6-5,2 s | El *después*, como promesa: «…y hoy media clase le pide que corrija los deberes» |
| 5,8-8,4 s | «Todo empezó cuando la profe la sacó a la pizarra» (la escena del miedo) |
| 8,7-12,7 s | El caso y **el error de todos**: «Se me olvidaron las llaves» → «toda la clase dijo: el sujeto es *yo*» |
| 13,3-15,9 s | **La solución**: «el sujeto era *las llaves*» |
| 16,6-22,2 s | Reconocimiento («la profe la miró dos veces») y la marca: «lo había comprobado en sintaxio.es» |

### Por qué funciona

- Es un **arco de transformación** de 25 s con un personaje concreto.
- El nudo es un **error que comete casi todo el mundo**, y la solución cabe en una frase.
- La marca es la explicación de por qué Vera acertó.

### Problema que resuelve

Un error concreto y frecuente, corregido delante de todos.

### Aplicación a Nokfi: «Este es Dani: ayer borró una factura. Hoy…»

| Tiempo | Qué pasa |
|---|---|
| 0-3 s | Monigote (M2) delante del ordenador: «Este es Dani. Ayer se equivocó en una factura… y la borró» (la factura se rompe en pedazos) |
| 3-6 s | Promesa del después: «Hoy sabe hacerlo bien a la primera» |
| 6-11 s | **El error de todos**: «Lo que hace casi todo el mundo: borrar la factura o cambiar el importe y volver a enviarla con el mismo número» (✗ grande) |
| 11-19 s | **La solución**: «Una factura emitida no se borra ni se cambia. Se hace una **factura rectificativa**: con su propio número, que dice qué factura corrige y por cuánto». Dibujo: la F-0042 queda intacta y al lado aparece la R-0001 «rectifica F-0042 · −50 €» |
| 19-22 s | Prueba breve: un móvil dibujado con el botón real de Nokfi «Emitir rectificativa». Voz: «En Nokfi es un botón: copia la factura y tú solo ajustas la diferencia» |
| 22-25 s | «¿Has borrado alguna vez una factura? Comenta 👇» |

### Comprobación fiscal

**Reglamento de facturación, RD 1619/2012, art. 15** (BOE `BOE-A-2012-14696`, leído el 2026-12-05):

- Hay que emitir una rectificativa cuando la factura original no cumple los requisitos o tiene cuotas mal calculadas,
  y cuando cambia la base imponible (art. 80 de la Ley del IVA).
- Se hace «mediante la emisión de una nueva factura en la que se haga constar los datos identificativos de la factura
  rectificada».
- Se emite en cuanto se conoce el error, siempre que no hayan pasado **cuatro años** desde el devengo.
- El art. 15.5 permite poner los importes como la diferencia o como los importes corregidos con la diferencia aparte.
- No hace falta decir «es ilegal borrarla». Basta con «no se borra: se rectifica». Nada de dar sanciones en cifra.

### Funciones de Nokfi (comprobadas en el i18n)

- El botón «Emitir rectificativa».
- El texto «La factura {n} no se cambia: se emite una rectificativa con las diferencias. Las líneas vienen en
  negativo…».
- La serie «R».

### Riesgos

- Cómo se borraba la factura del ejemplo: hay que dibujarlo con software o papel genérico, sin la marca de ningún
  programa.
- Que solape con M2 (también es una historia con monigotes). Aquí manda la estructura *antes → error de todos →
  regla → después*. El revisor decide si es una variante de M2.
- No mezclarlo con VERI*FACTU: es otro tema y Nokfi no lo hace.

## 2 · Preparación (plan de edición aprobado)

## r021 · Plan · S1 «Escena con truco», variante «Este es X: antes y después» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con arco de transformación: «Este es Dani. Ayer… Hoy…».
  Piezas de M2 en `con-voz.mjs`. Nada nuevo salvo un «documento factura» dibujado (sirve `dibujo: papel` con texto).
- **Tema:** facturación. **Problema:** te equivocas en una factura ya enviada y la borras, o cambias el importe y la
  reenvías con el mismo número.
- **Regla de una línea:** «Una factura emitida no se borra ni se cambia: se hace una rectificativa que dice qué
  factura corrige.»
- **Personaje:** Dani (nombre neutro), monigote `palito`. El programa con el que «borra» es un ordenador genérico, sin
  marca.
- **Duración:** ≈ 24 s. **Nokfi:** 18,5-21 s (≈ 77-87 %), 2,5 s en `marco`.
- **Rótulo fijo** abajo: «Ejemplo · números inventados».

### Guion escena a escena

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Este es Dani» | `palito` Dani (pose `triste`) ante un ordenador dibujado; una factura «F-0042 · 500 €» con un importe mal; se rompe en trozos (`golpe`) | 1 |
| 3-5,5 | «Hoy lo hace bien a la primera» | Salto adelante: Dani `contento`, misma mesa ordenada | 2 |
| 5,5-10 | «Lo que hace casi todo el mundo» | Dos viñetas apiladas (y 650-1000 y 1050-1400): «Borrar la factura» y «Cambiar el importe y reenviarla con el mismo número»; cada una recibe una `tacha` gris oscuro | 3 |
| 10-15 | «No se borra: se rectifica» | La F-0042 vuelve entera e intacta a la izquierda; a la derecha aparece «R-0001 · rectifica F-0042 · −50 €»; flecha `trazo` azul de R a F | 4 |
| 15-18,5 | «Número propio + qué factura corrige» | Dos `nota` bajo las facturas, sin tocarlas: «Su propio número (serie R)» y «Dice qué factura corrige» | 5 |
| 18,5-21 | «Compruébalo» | `marco` con la grabación `rectificar`: texto «La factura F-… no se cambia: se emite una rectificativa con las diferencias…» y el botón «Emitir rectificativa». Dani `senala` al lado | 6 |
| 21-24 | «¿Has borrado alguna vez una factura? Comenta» | Vuelve la mesa del principio con las dos facturas bien | 7 |

### Grabación de la app (una, 2,5 s)

- `rectificar`: réplica local, cuenta de demo, una factura emitida de ejemplo; desde la factura, la acción de
  rectificar abre el editor con la intro de rectificativa y el botón «Emitir rectificativa» (sin pulsar «Emitir» en la
  confirmación). Cliente inventado.

### Fuentes y comprobaciones

- **RD 1619/2012, Reglamento de facturación, art. 15** (https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696, leído el
  2026-12-05):
  - 15.1: «Deberá expedirse una factura rectificativa en los casos en que la factura original no cumpla alguno de los
    requisitos…»;
  - 15.4: la rectificación se hace «mediante la emisión de una nueva factura en la que se haga constar los datos
    identificativos de la factura rectificada».
- No se dan sanciones ni se dice «es ilegal»; no se mezcla con VERI*FACTU.
- Nokfi (código):
  - Botón «Emitir rectificativa»: `frontend/src/i18n/es.js:1098`, `frontend/src/pages/finance/InvoiceEditor.jsx:262`.
  - Intro «La factura {n} ({customer}) no se cambia: se emite una rectificativa con las diferencias…»: `es.js:1049`,
    `InvoiceEditor.jsx:132`.
  - «Una factura emitida no se puede editar ni borrar: si hay un error, se rectifica o se anula»: `es.js:1101`.
  - Serie «R · Rectificativa»: `es.js:1006`.

### Texto de la publicación (propuesta)

«¿Te equivocaste en una factura ya enviada? No la borres ni la cambies: haz una rectificativa con su propio número que
diga qué factura corrige (art. 15, Reglamento de facturación). ¿Has borrado alguna vez una? 👇 #autonomos #facturas»

### Texto para ElevenLabs

```
Este es Dani. Ayer se equivocó en una factura. Y la borró.
Hoy lo hace bien a la primera.
Lo que hace casi todo el mundo: borrarla. O cambiar el importe y reenviarla con el mismo número.
Una factura emitida no se borra ni se cambia. Se rectifica.
Se hace una factura nueva, con su propio número, que dice qué factura corrige y en cuánto.
En Nokfi es un botón: emitir rectificativa.
¿Has borrado alguna vez una factura? Cuéntalo en comentarios.
```

> **Nota (revisor, 2026-12-05):** `piensa` y `ok` son poses de la mascota, no de `palito`. Poses de palito: neutro, espera, habla, contento, senala, triste, sorpresa, cruza, telefono, relax. Sustituir por la más cercana (piensa → espera, ok → contento).
