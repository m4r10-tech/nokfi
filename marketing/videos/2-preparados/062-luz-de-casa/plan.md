# 062-luz-de-casa · plan

Código de la investigación: `r019`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## «Todos tenemos ese colega que…»: el arquetipo que lo hace mal y la regla que lo corrige

- **Enlace principal:** `tiktok.com/@sintaxio.es/video/7714758248993246467` (sin texto en la publicación).
- **Cifras (2026-12-05):** **6.618 visualizaciones**, 185 «me gusta», 25 compartidos, 34 guardados. Publicado el
  **2026-12-02**, dura 30 s.
- **Mismo gancho, otro vídeo:** `…/video/7712869883704347906`, «Todos tenemos ese colega que…»: 5.425 visualizaciones
  y **100 compartidos**, gracias a «Etiqueta a tu colega».
- **Cómo se ha visto:** subtítulos con tiempos y la portada (un libro abierto, «La oración», con todo subrayado en
  amarillo).

### Mecánica segundo a segundo

| Tiempo | Qué pasa |
|---|---|
| 0-2,5 s | «Todos tenemos esa amiga que subraya todo el libro», sobre el libro entero en amarillo |
| 3-8,5 s | Exageración: «esto es importante, y esto, y esto también… ¡has subrayado hasta el número de página!» |
| 9-13 s | Giro: «Examen sorpresa: decidme el sujeto de *Me encantan las vacaciones*» |
| 13,6-15,9 s | Ella se bloquea: «¿dónde estaba esto, si lo subrayé todo?» |
| 16,2-20,2 s | **La regla**: «Si cambias *las vacaciones* por *el verano*, dices *me encanta*: el sujeto es *las vacaciones*» (la prueba de concordancia) |
| 20,8-24,2 s | Marca: «pon tu frase en sintaxio.es y comprueba el análisis» |
| 24,5-29,5 s | Anuncio de Motiful. No se replica |

### Por qué funciona

- El espectador **es** ese arquetipo o conoce a alguien así, y lo etiqueta.
- El error del personaje es el del espectador: estudiar mucho sin un método.
- La regla es corta y se puede probar en el momento.

### Problema que resuelve

Saber cuál es el sujeto con una prueba que no necesita memorizar nada.

### Aplicación a Nokfi: «Todos tenemos ese colega que mete toda la luz de casa como gasto»

| Tiempo | Qué pasa |
|---|---|
| 0-3 s | Monigote (M2) con una montaña de tickets: luz, gas, internet, la pizza del sábado. «Todos tenemos ese colega que lo mete TODO como gasto» |
| 3-8 s | Exageración: «la luz de casa, el internet, el Netflix… ¡hasta el ambientador!». Cada ticket entra en una caja «GASTOS» |
| 8-11 s | Giro: «Pero trabaja en casa, en un rincón del salón» |
| 11-20 s | **La regla en una línea**: «De los suministros de tu casa solo cuenta el **30 %** de la parte que usas para trabajar». Ejemplo dibujado: plano de 75 m² con un despacho de 15 m² = 20 % de la casa; el 30 % de ese 20 % = **6 %**. De una factura de luz de 100 € se deducen **6 €**, no 100 |
| 20-23 s | Mención breve de Nokfi: «Apúntalo bien desde el principio: Nokfi lleva tu libro de gastos». Solo de palabra, o 2 s de la lista de gastos dentro de un móvil dibujado |
| 23-25 s | «Etiqueta al que lo mete todo 👇» |

Rótulo: «Cifras de ejemplo · solo si trabajas en tu vivienda habitual».

### Comprobación fiscal

- **Ley 35/2006 del IRPF, art. 30.2.5.ª b)**, texto del BOE leído el 2026-12-05. Habla de los suministros (agua, gas,
  electricidad, telefonía e internet) de la vivienda habitual afectada parcialmente a la actividad: se deduce el
  porcentaje de aplicar «el 30 por ciento a la proporción existente entre los metros cuadrados de la vivienda
  destinados a la actividad respecto a su superficie total, salvo que se pruebe un porcentaje superior o inferior».
- La cuenta del ejemplo: 15 ÷ 75 = 20 %; 20 % × 30 % = 6 %; 100 € × 6 % = 6 €.
- No meter el Netflix ni la pizza en la regla: se citan solo como exageración cómica de lo que **no** entra.
- No hablar del IVA de esos suministros: es otra regla y aquí complica.

### Riesgos

- Que la app permita apuntar un gasto con un porcentaje deducible está **sin comprobar**. Si no existe, Nokfi solo se
  menciona de palabra.
- El humor sobre «el colega» no puede ser cruel ni tocar estereotipos (el vídeo «va de gitano» de sintaxio es lo que
  **no** se copia).

## 2 · Preparación (plan de edición aprobado)

## r019 · Plan · S1 «Escena con truco», variante «Todos tenemos ese…» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con el gancho de identidad «Todos tenemos ese colega que…».
  Piezas de M2 en `con-voz.mjs`; para la regla, un plano de casa dibujado (pieza nueva pequeña `plano`, abajo).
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

### Guion escena a escena

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Todos tenemos ese colega que lo mete TODO como gasto» (2 líneas) | `palito` «Rubén» (pose `contento`) junto a una caja «GASTOS» (`dibujo: bolsa` o caja); tiques (`dibujo: papel`) con etiqueta: «Luz», «Internet» | 1 |
| 3-7 | «La luz… el internet… ¡el ambientador!» | Caen a la caja, uno cada 0,7 s: «Luz 100 €», «Internet», «Series», «Ambientador», «Pizza del sábado»; temblor ligero; los tres últimos rebotan fuera de la caja | 2 |
| 7-10 | «Pero trabaja en casa» | Corte a un `plano` de casa de 75 m² visto desde arriba con un rincón de 15 m² en azul y Rubén dentro; etiquetas «Casa 75 m²» y «Trabajo 15 m²» fuera del plano | 3 |
| 10-14 | «15 de 75 = 20 % de la casa» | `trazo` escribe la cuenta en una `nota` a la derecha del plano (sin tocarlo) | 4 |
| 14-19 | «De ese 20 %, solo el 30 % → 6 %» | Debajo: «20 % × 30 % = 6 %» y una factura «Luz 100 €» que se parte: un trozo azul «6 €» sale hacia «GASTO», el resto gris se queda | 5 |
| 19-21 | «Llévalo al día» | Rubén `ok` con la caja ordenada | 6 |
| 21-24 | «Envíaselo al que lo mete todo» | Vuelve la montaña del principio, ahora con «6 €» encima | 7 |

### Pieza nueva `plano` (piezas/con-voz/v2.js)

`{ tipo: "plano", ini, fin, x, y, ancho: 620, alto: 460, zona: { x: 0, y: 0, ancho: 0.4, alto: 0.5 }, etiquetas: ["Casa 75 m²", "Trabajo 15 m²"] }`.
Rectángulo con paredes grises (8 px) y textura de suelo clara, la zona de trabajo en `#2F7FE0` al 35 % que aparece con
barrido; etiquetas fuera del rectángulo (arriba y abajo) para no superponerse. Escritorio y silla en líneas finas.
15 ÷ 75 = 20 %: la zona debe ocupar un 20 % del área (0,4 × 0,5).

### Fuentes y comprobaciones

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

### Texto de la publicación (propuesta)

«¿Metes la factura entera de la luz como gasto? Si trabajas en casa, solo cuenta el 30 % de la parte donde trabajas.
Envíaselo al que lo mete todo. (Art. 30.2.5.ª b) Ley del IRPF; ejemplo) #autonomos #gastos #teletrabajo»

### Texto para ElevenLabs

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
