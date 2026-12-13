# 058-cuanto-guardar-facturas · plan

Código de la investigación: `b16`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b16 · Plan · S1 «Escena con truco», variante «Todos tenemos ese…» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con gancho de identidad: «Todos tenemos ese amigo que en
  enero lo tira todo». Piezas de M2 en `con-voz.mjs`. Fondo blanco con suelo gris; acentos azul Nokfi; tacha gris
  oscuro `#3A4150`.
- **Tema:** papeles. **Problema (banco nº 16):** contar los 4 años desde la fecha de la factura y tirar antes de tiempo.
  Hacienda los cuenta desde que **acaba el plazo de la declaración**.
- **Regla de una línea:** «Los 4 años empiezan cuando acaba el plazo de la declaración, no el día de la factura.»
- **Personaje:** Toni, peluquero (`palito` con unas tijeras dibujadas), hace limpieza en enero de 2027 con una caja
  «2022». El humor es la caja, no él.
- **Ejemplo cambiado respecto al banco:** se usa el **IVA del 4T de 2022**, cuyo plazo está en el BOE (30 primeros días
  de enero → 30-01-2023, lunes). El plazo de la renta lo fija cada año una orden: solo se dice «la renta, aún más».
- **Duración:** ≈ 24 s. **Nokfi:** solo de palabra, 18,5-20,5 s (≈ 77-85 %). **Sin grabación:** Nokfi guarda las
  facturas que emites, pero **no guarda el archivo** de los tiques de gasto (solo sus datos), así que no se enseña nada
  que sugiera «guarda tus tiques».
- **Rótulo fijo** abajo: «Caso general · sin pérdidas ni cuotas a compensar de años anteriores · ejemplo».

### Guion escena a escena (1080×1920)

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Todos tenemos ese amigo que en enero lo tira todo» (2 líneas) | `palito` «Toni» (pose `contento`) junto a una caja de cartón «FACTURAS 2022» y una papelera; `dibujo: calendario` «ENERO 2027» | 1 |
| 3-6,5 | «2022 + 4 = 2026 → ¡fuera!» | `trazo` escribe la cuenta en una `nota`; la caja empieza a volar hacia la papelera (`vuela`) | 2 |
| 6,5-8,5 | «✗ TODAVÍA NO» | La caja se para en el aire; `tacha` gris oscuro sobre «2026»; Toni `sorpresa`; temblor | 3 |
| 8,5-13 | «Los 4 años empiezan al acabar el plazo» (azul, `trazo`) | Línea de tiempo (`meses` en modo años o `nota` en fila): «Factura dic 2022» → «Plazo del IVA: 30 ene 2023» (en azul) → «+4 años» → «30 ene 2027» | 4 |
| 13-18,5 | «Y la renta de 2022, aún más» | Debajo, `nota` gris: «La renta se presenta después → dura más». La caja vuelve a la estantería | 5 |
| 18,5-20,5 | «Las que emites, en un sitio» | Toni `senala` a una hoja de factura dibujada con un PDF; solo dibujo, sin captura | 6 |
| 20,5-24 | «Etiqueta al que hace limpieza cada enero» | Vuelve la escena del principio: la caja en la estantería, Toni `relax` | 7 |

### Grabación de la app

Ninguna. Nokfi solo de palabra (bloque 6).

### Piezas

- Existen: `palito` (poses `contento`, `sorpresa`, `senala`, `relax`), `dibujo` (`calendario`, `papel`), `nota`,
  `trazo`, `tacha`, `meses` (línea con marcas; si no admite años, cuatro `nota` en fila).
- **Falta un dibujo `caja`** (caja de cartón con tapa abierta, contorno negro y color plano gris-marrón apagado, en
  `DIBUJOS` de `piezas/con-voz/pagina.html:562`). Alternativa sin pieza nueva: `dibujo: bolsa` con rótulo «FACTURAS 2022».
  La papelera, rectángulo gris.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Ley 58/2003 General Tributaria.** https://www.boe.es/buscar/act.php?id=BOE-A-2003-23186:
  - art. 66 (vigente desde el 01-07-2004): «Prescribirán a los cuatro años… a) El derecho de la Administración para
    determinar la deuda tributaria» (`…/texto/bloque/a66`);
  - art. 67.1 (vigente desde el 12-10-2015): el plazo se cuenta «desde el día siguiente a aquel en que finalice el plazo
    reglamentario para presentar la correspondiente declaración o autoliquidación» (`…/bloque/a67`);
  - art. 70.1: las obligaciones formales (guardar facturas) solo se exigen mientras no prescriba ese derecho; 70.3 lo
    alarga si se compensan bases o cuotas de años anteriores (de ahí el rótulo) (`…/bloque/a70`).
- **Plazo del 303 del 4T:** RD 1624/1992 (Reglamento del IVA), art. 71.4: «la declaración-liquidación correspondiente
  al último período del año deberá presentarse durante los treinta primeros días naturales del mes de enero» (mismo
  texto en la versión de 2019, vigente en 2023). https://www.boe.es/buscar/act.php?id=BOE-A-1992-28925 (`…/bloque/a71`).
  El 30-01-2023 fue lunes. Prescribe a finales de enero de 2027.
- **Seis años (para el texto de la publicación):** Código de Comercio, art. 30.1: «Los empresarios conservarán los
  libros, correspondencia, documentación y justificantes… durante seis años, a partir del último asiento realizado en
  los libros». https://www.boe.es/buscar/act.php?id=BOE-A-1885-6627 (`…/bloque/art30`).
- **Nokfi (solo de palabra):** las facturas emitidas se descargan en PDF y XML (`backend/routes/invoicing.js:97` y
  `:104`); sus registros «Nunca se modifican ni se borran» (`frontend/src/i18n/es.js:935`); se puede descargar todo
  desde «Mis datos» (`es.js:846`). Los tiques de gasto **no** se guardan como archivo (`es.js:823`): no decir «Nokfi
  guarda tus tiques».

### Texto de la publicación (propuesta)

«¿Las facturas de 2022 ya se pueden tirar? Todavía no. Los 4 años de Hacienda empiezan cuando acaba el plazo de la
declaración, no el día de la factura. Y si eres empresario, el Código de Comercio pide 6 años (art. 30). #autonomos
#facturas #hacienda»

### Texto para ElevenLabs

```
Todos tenemos ese amigo que en enero lo tira todo.
Toni encuentra una caja de facturas de dos mil veintidós. Dos mil veintidós más cuatro, dos mil veintiséis. A la basura.
Todavía no.
Los cuatro años no empiezan el día de la factura. Empiezan cuando acaba el plazo de la declaración.
El IVA de finales de dos mil veintidós se presentó hasta el treinta de enero de dos mil veintitrés. Así que, hasta finales de enero de dos mil veintisiete, nada.
Y para la renta de ese año, aún más.
Las facturas que emites en Nokfi se quedan guardadas, con su PDF.
Etiqueta al que hace limpieza cada enero.
```
