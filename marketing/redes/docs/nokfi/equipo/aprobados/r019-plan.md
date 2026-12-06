# r019 · Plan · S1 «Escena con truco», variante «Todos tenemos ese…» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con el gancho de identidad «Todos tenemos ese colega que…».
  Piezas de M2 en `editor4.mjs`; para la regla, un plano de casa dibujado (pieza nueva pequeña `plano`, abajo).
- **Tema:** gastos de casa. **Problema:** quien trabaja en un rincón de casa mete la factura entera de la luz (o de
  internet) como gasto. Solo cuenta una parte.
- **Regla de una línea:** «De la luz, el agua, el gas o internet de tu casa solo cuenta el 30 % de la parte de la casa
  donde trabajas.»
- **Personaje:** Rubén, colega simpático y exagerado. El humor es la montaña de tiques, nunca él (nada de burla ni
  estereotipos).
- **Duración:** ≈ 24 s. **Nokfi:** solo de palabra a los 19-21 s (≈ 80 %). **Sin grabación de la app:** no hay en
  Nokfi un campo de «porcentaje deducible» para un gasto (comprobado: no aparece en `frontend/src/i18n/es.js`), así que
  no se enseña nada que lo sugiera.
- **Rótulo fijo** abajo: «Ejemplo · vivienda habitual · IRPF en estimación directa».

## Guion escena a escena

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Todos tenemos ese colega que lo mete TODO como gasto» (2 líneas) | `palito` «Rubén» (pose `contento`) junto a una caja «GASTOS» (`dibujo: bolsa` o caja); tiques (`dibujo: papel`) con etiqueta: «Luz», «Internet» | 1 |
| 3-7 | «La luz… el internet… ¡el ambientador!» | Caen a la caja, uno cada 0,7 s: «Luz 100 €», «Internet», «Series», «Ambientador», «Pizza del sábado»; temblor ligero; los tres últimos rebotan fuera de la caja | 2 |
| 7-10 | «Pero trabaja en casa» | Corte a un `plano` de casa de 75 m² visto desde arriba con un rincón de 15 m² en azul y Rubén dentro; etiquetas «Casa 75 m²» y «Trabajo 15 m²» fuera del plano | 3 |
| 10-14 | «15 de 75 = 20 % de la casa» | `trazo` escribe la cuenta en una `nota` a la derecha del plano (sin tocarlo) | 4 |
| 14-19 | «De ese 20 %, solo el 30 % → 6 %» | Debajo: «20 % × 30 % = 6 %» y una factura «Luz 100 €» que se parte: un trozo azul «6 €» sale hacia «GASTO», el resto gris se queda | 5 |
| 19-21 | «Llévalo al día» | Rubén `ok` con la caja ordenada | 6 |
| 21-24 | «Envíaselo al que lo mete todo» | Vuelve la montaña del principio, ahora con «6 €» encima | 7 |

## Pieza nueva `plano` (editor4-piezas2.js)

`{ tipo: "plano", ini, fin, x, y, ancho: 620, alto: 460, zona: { x: 0, y: 0, ancho: 0.4, alto: 0.5 }, etiquetas: ["Casa 75 m²", "Trabajo 15 m²"] }`.
Rectángulo con paredes grises (8 px) y textura de suelo clara, la zona de trabajo en `#2F7FE0` al 35 % que aparece con
barrido; etiquetas fuera del rectángulo (arriba y abajo) para no superponerse. Escritorio y silla en líneas finas.
15 ÷ 75 = 20 %: la zona debe ocupar un 20 % del área (0,4 × 0,5).

## Fuentes y comprobaciones

- **Ley 35/2006 del IRPF, art. 30.2, regla 5.ª, letra b)** (https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764,
  leído el 2026-12-05): suministros de la vivienda habitual afectada parcialmente a la actividad («agua, gas,
  electricidad, telefonía e Internet») «en el porcentaje resultante de aplicar el 30 por ciento a la proporción
  existente entre los metros cuadrados de la vivienda destinados a la actividad respecto a su superficie total, salvo
  que se pruebe un porcentaje superior o inferior».
- Cuenta: 15 ÷ 75 = 0,20; 0,20 × 0,30 = 0,06; 100 € × 6 % = 6 €.
- Las series, el ambientador y la pizza son el chiste de lo que **no** entra; la voz no dice nada de ellos como regla.
  No se habla del IVA de los suministros (otra regla) ni de sociedades.
- Nokfi, solo de palabra: el libro de ingresos y gastos existe (`frontend/src/App.jsx:118`, ruta `finanzas/libro`) y
  se rellena leyendo facturas (`frontend/src/i18n/es.js:442`, `financeEmptyDesc`). No se dice que Nokfi aplique el 30 %.

## Texto de la publicación (propuesta)

«¿Metes la factura entera de la luz como gasto? Si trabajas en casa, solo cuenta el 30 % de la parte donde trabajas.
Envíaselo al que lo mete todo. (Art. 30.2.5.ª b) Ley del IRPF; ejemplo) #autonomos #gastos #teletrabajo»

## Texto para ElevenLabs

```
Todos tenemos ese colega que lo mete todo como gasto.
La luz. El internet. Las series. Hasta el ambientador.
Pero Rubén trabaja en casa. En un rincón del salón.
Su casa tiene setenta y cinco metros. Su rincón, quince. Eso es el veinte por ciento.
Y de ese veinte por ciento, solo cuenta el treinta. Un seis por ciento.
De una factura de luz de cien euros, son seis euros. No cien.
Si quieres el libro de gastos al día, Nokfi lee tus facturas y te lo monta.
Envíaselo al que lo mete todo.
```

> **Nota (revisor, 2026-12-05):** `piensa` y `ok` son poses de la mascota, no de `palito`. Poses de palito: neutro, espera, habla, contento, senala, triste, sorpresa, cruza, telefono, relax. Sustituir por la más cercana (piensa → espera, ok → contento).
