# 066-fecha-de-pago · plan

Código de la investigación: `r018`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## El reto con respuesta trampa: «comenta antes de mirarlo»

- **Enlace:** `tiktok.com/@sintaxio.es/video/7712863091607735574`. Texto de la publicación: «¿Cuál es el sujeto de
  "Me sobran dos entradas"? 👇 Comenta antes de mirarlo en sintaxio.es».
- **Cifras (2026-12-05):** **7.920 visualizaciones**, 288 «me gusta», 52 compartidos, **115 guardados**. Es el mayor
  porcentaje de guardados de los 10 vídeos analizados: 1,45 %, frente al 0,3-0,5 % de los anuncios. Publicado el
  **2026-11-27**, dura 27 s.
- **Cómo se ha visto:** subtítulos con tiempos y fotogramas del primer segundo: muñeca 3D con gafas sobre un examen y
  el texto «Esta es Vera.». El resto es **supuesto**.

### Mecánica segundo a segundo

| Tiempo | Qué pasa |
|---|---|
| 0-2,2 s | «Esta es Vera y ayer analizaba así…» (el antes) |
| 2,6-5,2 s | «…y hoy media clase le pide que les corrija los deberes» (el después: la promesa) |
| 5,8-12,7 s | La escena de la pizarra: «Se me olvidaron las llaves». «Toda la clase dijo: el sujeto es *yo*» (**el fallo típico que comete el espectador**) |
| 13,3-15,9 s | **La solución**: «Vera lo analizó entero: el sujeto era *las llaves*» |
| 16,6-22,2 s | Reacción de la profe y la marca: «lo había comprobado en sintaxio.es» |
| 22,6-26,4 s | **El reto nuevo**: «¿Y en *Me sobran dos entradas*? Compruébalo en sintaxio.es y comenta» |

### Por qué funciona

- Muestra el error que casi todos cometen y lo corrige con una explicación de una frase.
- Después deja un **segundo caso parecido sin resolver**. El espectador lo intenta, lo escribe en los comentarios o lo
  guarda para comprobarlo.
- La marca es el sitio donde se comprueba la respuesta, no el tema.

### Problema que resuelve

Una confusión concreta (quién es el sujeto), con una regla que vale para el siguiente caso.

### Aplicación a Nokfi: «Tu cliente no puso fecha de pago. ¿Cuándo tiene que pagarte?»

| Tiempo | Qué pasa |
|---|---|
| 0-3 s | Pantalla de concurso en colores Nokfi: «Tu cliente no puso fecha de pago. ¿Cuándo tiene que pagarte?». Tres opciones: A) Cuando pueda · B) 90 días · C) 30 días |
| 3-7 s | Las respuestas que da casi todo el mundo («cuando pueda», «90 días») se marcan con ✗ y se tachan |
| 7-14 s | **La respuesta (C)**: la ley de morosidad fija **30 días naturales** desde que entregas el trabajo, y aunque lo pactéis por escrito, **nunca más de 60** |
| 14-19 s | Si se pasa: interés de demora (el tipo del BCE + 8 puntos) y **40 € fijos** que la ley suma a la deuda |
| 19-22 s | Prueba breve: un móvil dibujado con Cobros de Nokfi: «Vencida hace 34 días» y «Recordatorio 2 de 3 enviado». Voz: «Nokfi te avisa cuando vence y la reclama por ti» |
| 22-25 s | **El reto nuevo**: «¿Y si pactasteis 90 días? Comenta antes de mirarlo». Respuesta para los comentarios: ese plazo no vale, el máximo son 60 días |

### Comprobación fiscal

Ley 3/2004, texto consolidado del BOE (`BOE-A-2004-21830`), leído el 2026-12-05:

- **art. 4.1**: «treinta días naturales después de la fecha de recepción de las mercancías o prestación de los
  servicios»;
- **art. 4.3**: «en ningún caso […] un plazo superior a 60 días naturales»;
- **art. 7.2**: tipo del BCE «más ocho puntos porcentuales»;
- **art. 8.1**: «una cantidad fija de 40 euros».

**Solo vale para operaciones entre empresas y autónomos, o con la Administración.** Si el cliente es un particular,
no se aplica, así que el vídeo tiene que decir «tu cliente empresa». No dar un tipo de interés en cifra: cambia cada
semestre.

### Funciones de Nokfi (comprobadas en el i18n)

- «Vencida hace {n} días».
- Recordatorios automáticos a los 7, 30 y 60 días del vencimiento.
- Botón «Reclamar».

### Riesgos

- Que se confunda con un anuncio. El reto tiene que ocupar el 75 % del vídeo.
- La ley no se aplica a consumidores: hay que decirlo.
- Que Mario no pueda responder comentarios. El reto funciona igual con la respuesta en el texto de la publicación.

## 2 · Preparación (plan de edición aprobado)

## r018 · Plan · S2 «Reto: comenta antes de mirar» (con voz)

- **Modelo nuevo: S2 · Reto con respuesta trampa.** Pantalla de concurso: pregunta arriba, tres opciones en tarjetas,
  las trampas se tachan, la buena se ilumina, y al final **un segundo caso sin resolver** para los comentarios. Fondo
  marino `#0B1A33` con tarjetas blancas (texto marino) y la buena en azul `#2F7FE0` con texto blanco. Un personaje
  dibujado con nombre (Inés, `palito`) abajo a la izquierda reacciona, como la mascota de M1. Se monta con
  `con-voz.mjs`; hace falta **una pieza nueva `opciones`** (abajo).
- **Tema:** cobros. **Problema:** «Mi cliente (empresa) no puso fecha de pago: ¿cuándo tiene que pagarme?». La mayoría
  cree que «cuando pueda» o «a 90 días».
- **Regla de una línea:** «Sin fecha pactada, tu cliente empresa tiene 30 días; y aunque lo pactéis, nunca más de 60.»
- **Gancho (0-3 s):** la pregunta y las tres opciones a la vez.
- **Duración:** ≈ 25 s. **Nokfi:** 19-21,5 s (≈ 78-86 %), 2,5 s dentro de un móvil dibujado (`movil`).
- **Rótulo fijo** abajo (y≈1530): «Entre empresas y autónomos · no vale con particulares».

### Guion escena a escena

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Tu cliente empresa no puso fecha de pago. ¿Cuándo te tiene que pagar?» (2 líneas, 72 px) | `opciones`: tres tarjetas apiladas (860 × 170, y 700 / 900 / 1100): «A · Cuando pueda», «B · A 90 días», «C · A 30 días». Inés (`palito`, pose `duda`) abajo izquierda (y 1250-1480), fuera de las tarjetas | 1 |
| 3-5 | «Comenta antes de mirar 👇» (texto, sin emoji si la fuente no lo tiene: «Comenta antes de mirar») | Cuenta atrás 3-2-1 pequeña a la derecha (y≈1300) | 2 |
| 5-8 | «A ✗ · B ✗» | Las tarjetas A y B se tachan (gris oscuro) y bajan de opacidad al 40 %; Inés `sorpresa` | 3 |
| 8-13 | «C · 30 días» | La C se ilumina en azul y crece un 6 %; debajo, `nota`: «30 días naturales desde que entregas el trabajo» | 4 |
| 13-16 | «Aunque lo pactéis: máximo 60» | Barra de tiempo horizontal (y≈1000): marcas 0 · 30 · 60; tramo 0-60 en azul, más allá en gris con candado | 5 |
| 16-19 | «Si se pasa: intereses + 40 €» | Dos `nota`: «Interés de demora (BCE + 8 puntos)» y «40 € fijos por factura» (y 820 y 1020) | 6 |
| 19-21,5 | «Nokfi te avisa» | `movil` con la grabación `cobros`: fila «Vencida hace 34 días» y «Recordatorio 2 de 3 enviado». Inés `ok` | 7 |
| 21,5-25 | «¿Y si en el contrato pone 90 días?» | Nueva tarjeta grande con la pregunta y «Respuesta en comentarios». Inés `piensa` | 8 |

Respuesta del reto (para el texto de la publicación o el primer comentario de Mario): «No vale: entre empresas el
máximo que se puede pactar son 60 días naturales (Ley 3/2004, art. 4.3).»

### Grabación de la app (una, 2,5 s)

- `cobros`: réplica local, cuenta de demo, `/app/finanzas/cobros`, con una factura de ejemplo vencida hace 34 días, con
  email de cliente y la reclamación automática activada, de modo que salga «Recordatorio 2 de 3 enviado». Nombre de
  cliente inventado («Reformas Ejemplo SL»).

### Pieza nueva `opciones` (piezas/con-voz/v2.js)

`{ tipo: "opciones", ini, fin, y0: 700, alto: 170, hueco: 30, items: ["A · Cuando pueda", "B · A 90 días", "C · A 30 días"], tacha: { en: 5, cuales: [0, 1] }, buena: { en: 8, cual: 2 } }`.
Tarjetas DOM blancas con radio 24 px y sombra; entrada escalonada (0,15 s) desde la derecha; tacha = trazo grueso
`#3A4150` que se dibuja de izquierda a derecha en 0,3 s y baja la opacidad; buena = fondo `#2F7FE0`, texto blanco,
escala 1,06 con rebote. Una barra `plazo` sencilla (marcas 0/30/60, tramo azul, candado) puede ir en la misma pieza
con `barra: { en: 13, marcas: [0, 30, 60], ok: 60 }`.

### Fuentes y comprobaciones

Ley 3/2004 de morosidad, texto consolidado (https://www.boe.es/buscar/act.php?id=BOE-A-2004-21830, leído el
2026-12-05):
- art. 4.1: «será de treinta días naturales después de la fecha de recepción de las mercancías o prestación de los
  servicios» (si no hay fecha pactada);
- art. 4.3: «sin que en ningún caso se pueda acordar un plazo superior a 60 días naturales»;
- art. 7.2: interés de demora = tipo del BCE «más ocho puntos porcentuales» (no dar cifra: cambia cada semestre);
- art. 8.1: «una cantidad fija de 40 euros»;
- art. 3.2.a): excluye las operaciones en las que intervienen consumidores → el vídeo dice «cliente empresa» y el rótulo
  lo aclara.

Nokfi (código):
- «Vencida hace {n} días»: `frontend/src/i18n/es.js:1333`, usado en `frontend/src/pages/finance/Receivables.jsx:123`.
- Recordatorios a los 7, 30 y 60 días: `backend/services/collections.js:21` (`STAGES`) y `:32` (sin vencimiento,
  emisión + 30 días); texto `es.js:1327`; «Recordatorio {n} de 3 enviado» `es.js:1328`; interruptor en
  `Receivables.jsx:79`. Solo a facturas con email del cliente (`es.js:1327`).
- Botón «Reclamar» (`es.js:1322`, `Receivables.jsx:107`).

### Texto de la publicación (propuesta)

«Tu cliente empresa no puso fecha de pago: ¿cuándo te tiene que pagar? Comenta antes de mirar. Y el reto: ¿y si en el
contrato pone 90 días? 👇 (Ley 3/2004; no se aplica a particulares) #autonomos #facturas #cobros»

### Texto para ElevenLabs

```
Tu cliente es una empresa y no puso fecha de pago. ¿Cuándo te tiene que pagar?
Comenta antes de mirar.
Cuando pueda: no. A noventa días: tampoco.
Treinta días. Treinta días naturales desde que entregas el trabajo.
Y aunque lo pactéis por escrito, nunca más de sesenta.
Si se pasa, le tocan intereses de demora. Y cuarenta euros fijos por factura.
Nokfi te avisa cuando vence. Y la puede reclamar por ti.
Ahora tú: ¿y si en el contrato pone noventa días? Respuesta en comentarios.
```

> **Nota (revisor, 2026-12-05):** `piensa` y `ok` son poses de la mascota, no de `palito`. Poses de palito: neutro, espera, habla, contento, senala, triste, sorpresa, cruza, telefono, relax. Sustituir por la más cercana (piensa → espera, ok → contento).
