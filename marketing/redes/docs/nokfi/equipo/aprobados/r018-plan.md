# r018 · Plan · S2 «Reto: comenta antes de mirar» (con voz)

- **Modelo nuevo: S2 · Reto con respuesta trampa.** Pantalla de concurso: pregunta arriba, tres opciones en tarjetas,
  las trampas se tachan, la buena se ilumina, y al final **un segundo caso sin resolver** para los comentarios. Fondo
  marino `#0B1A33` con tarjetas blancas (texto marino) y la buena en azul `#2F7FE0` con texto blanco. Un personaje
  dibujado con nombre (Inés, `palito`) abajo a la izquierda reacciona, como la mascota de M1. Se monta con
  `editor4.mjs`; hace falta **una pieza nueva `opciones`** (abajo).
- **Tema:** cobros. **Problema:** «Mi cliente (empresa) no puso fecha de pago: ¿cuándo tiene que pagarme?». La mayoría
  cree que «cuando pueda» o «a 90 días».
- **Regla de una línea:** «Sin fecha pactada, tu cliente empresa tiene 30 días; y aunque lo pactéis, nunca más de 60.»
- **Gancho (0-3 s):** la pregunta y las tres opciones a la vez.
- **Duración:** ≈ 25 s. **Nokfi:** 19-21,5 s (≈ 78-86 %), 2,5 s dentro de un móvil dibujado (`movil`).
- **Rótulo fijo** abajo (y≈1530): «Entre empresas y autónomos · no vale con particulares».

## Guion escena a escena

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

## Grabación de la app (una, 2,5 s)

- `cobros`: réplica local, cuenta de demo, `/app/finanzas/cobros`, con una factura de ejemplo vencida hace 34 días, con
  email de cliente y la reclamación automática activada, de modo que salga «Recordatorio 2 de 3 enviado». Nombre de
  cliente inventado («Reformas Ejemplo SL»).

## Pieza nueva `opciones` (editor4-piezas2.js)

`{ tipo: "opciones", ini, fin, y0: 700, alto: 170, hueco: 30, items: ["A · Cuando pueda", "B · A 90 días", "C · A 30 días"], tacha: { en: 5, cuales: [0, 1] }, buena: { en: 8, cual: 2 } }`.
Tarjetas DOM blancas con radio 24 px y sombra; entrada escalonada (0,15 s) desde la derecha; tacha = trazo grueso
`#3A4150` que se dibuja de izquierda a derecha en 0,3 s y baja la opacidad; buena = fondo `#2F7FE0`, texto blanco,
escala 1,06 con rebote. Una barra `plazo` sencilla (marcas 0/30/60, tramo azul, candado) puede ir en la misma pieza
con `barra: { en: 13, marcas: [0, 30, 60], ok: 60 }`.

## Fuentes y comprobaciones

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

## Texto de la publicación (propuesta)

«Tu cliente empresa no puso fecha de pago: ¿cuándo te tiene que pagar? Comenta antes de mirar. Y el reto: ¿y si en el
contrato pone 90 días? 👇 (Ley 3/2004; no se aplica a particulares) #autonomos #facturas #cobros»

## Texto para ElevenLabs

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
