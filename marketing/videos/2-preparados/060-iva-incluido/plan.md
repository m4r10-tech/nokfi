# 060-iva-incluido · plan

Código de la investigación: `r017`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## La escena de agobio con un truco de una línea (el vídeo de 316 k de sintaxio.es)

- **Enlace:** `tiktok.com/@sintaxio.es/video/7715117810531175702`, «Analiza tus oraciones con sintaxio.es».
- **Cifras (2026-12-05):** **316.600 visualizaciones**, 45.800 «me gusta», **14.300 compartidos**, 4.792 guardados,
  83 comentarios. Publicado el **2026-12-03**, dura 21 s. La cuenta tiene 3,8 k seguidores, así que el vídeo multiplica
  por 80 su número de seguidores.
- **Cómo se ha visto:** subtítulos de TikTok con tiempos, portada y 9 fotogramas del primer segundo. Las imágenes que
  van después del primer segundo son **supuestas**.

### Mecánica segundo a segundo

| Tiempo | Qué pasa |
|---|---|
| 0-2,6 s | Primer plano de un muñeco 3D sobresaltado, con un despertador rojo «8:00» delante. Arriba, el texto «¡SON LAS 8!». La voz: «son las 8 de la mañana…» |
| 2,8-5,7 s | «…y la parejita de delante ya está tocando las narices». Cambio de plano a la pareja de pupitres (supuesto) |
| 5,9-12,7 s | La escena: uno de la pareja hace «eso que haces con los ojos», un ojo abierto y cara de pensar: «¿es *el* o qué narices es?» |
| 13,0-17,4 s | **El truco**: «complemento directo: **cámbialo por *lo***». Es la prueba de sustitución que se enseña en clase |
| 17,8-20,3 s | La marca, una sola vez y solo de palabra: «prueba con tu frase en sintaxio.es» |

### Por qué funciona

- El problema (no saber qué es un complemento directo) se presenta como una escena graciosa y reconocible: la pareja
  pesada de las 8 de la mañana.
- La solución es una regla que el espectador **puede usar mañana en el examen** sin abrir la web.
- La marca solo confirma el truco, y aparece al 85 % del vídeo.
- Se comparte por la escena («ese eres tú») y se guarda por el truco.

### Problema que resuelve

«No sé si esto es complemento directo.» La regla de una línea lo resuelve.

### Aplicación a Nokfi: «Cobras 1.210 €: ¿cuánto es tuyo?»

Público: autónomo en estimación directa que factura a particulares, así que no hay retención.

| Tiempo | Qué pasa |
|---|---|
| 0-2 s | Monigote (estilo M2) o mascota (M1) mirando el móvil: «+1.210 € recibidos». Texto: «¡ME HAN PAGADO!» |
| 2-6 s | Se imagina la cena, las vacaciones… y una sombra con forma de sobre de Hacienda detrás (humor de dibujo) |
| 6-15 s | **La regla en una línea**: «De lo que cobras, el IVA no es tuyo, y del resto, aparta un 20 %». La pila se parte: 210 € de IVA (21 % de 1.000) que van al 303; de los 1.000 € de base, un 20 % (200 €) que va al pago a cuenta del 130, si no tuviste gastos. Queda «tuyo»: 800 € |
| 15-19 s | Prueba breve: un móvil dibujado con la pantalla real de Nokfi, «A apartar para Hacienda». Voz: «Nokfi te lo calcula con todas tus facturas y gastos» |
| 19-22 s | Llamada a la acción: «¿Cuánto creías que era tuyo? Comenta» |

Rótulo fijo: «Cifras de ejemplo · sin gastos ni retención · el 130 es un adelanto de la renta».

### Comprobación fiscal

- **IVA general del 21 %**: art. 90 de la Ley 37/1992.
- **Modelo 130: 20 % del rendimiento neto acumulado desde el 1 de enero**: instrucciones del modelo 130 en la sede de la
  AEAT. El rendimiento neto son los ingresos menos los gastos deducibles. Con gastos, el 130 sale **menos** de 200 €:
  hay que decirlo en la voz («de lo que ganas, ingresos menos gastos»).
- Si el cliente es una empresa y retiene, el ejemplo cambia. Si la mayoría de los ingresos llevan retención, puede que
  no haya que presentar el 130. Por eso el ejemplo se limita a clientes particulares.

### Riesgos

- Ser demasiado simple: el 20 % es un pago a cuenta, no el IRPF final. El rótulo lo dice.
- Que se parezca a x026 («facturas mil, cuánto es tuyo»). Se diferencia por la **escena con personaje y humor**
  y por la regla dicha como truco. El revisor decide si es una variante de M2.
- Que la pantalla de la app ocupe más de 3 s.

## 2 · Preparación (plan de edición aprobado)

## r017 · Plan · S1 «Escena con truco» (con voz)

- **Modelo nuevo: S1 · Escena con truco** (familia sintaxio). Se monta con las piezas de M2 (`palito`, `bocadillo`,
  `trazo`, `nota`, `tacha`, `marco`, `app`, `golpe`) en `con-voz.mjs`, pero la estructura es otra: personaje con
  nombre → error que comete casi todo el mundo → **regla de una línea** → «compruébalo en Nokfi» al 75-85 % → llamada
  a la acción social. Fondo blanco con suelo gris de M2; acentos en azul Nokfi (`#2F7FE0`, `#1456A2`) en vez del rojo
  de M2 para las cifras buenas; la tacha del error en gris oscuro `#3A4150` con trazo grueso (nada de fondos rojos).
- **Tema:** IVA incluido. **Problema:** el cliente dice «te lo dejo en 1.000 € IVA incluido» y casi todo el mundo
  calcula el IVA como el 21 % de 1.000 (210 €). Está mal: el IVA de 1.000 € con IVA incluido son 173,55 €.
- **Regla de una línea:** «Si el IVA va incluido, divide entre 1,21.»
- **Gancho (0-2,5 s):** Marta, monigote con el móvil; bocadillo del cliente «Te lo dejo en 1.000 € IVA incluido».
- **Duración:** ≈ 23 s. **Nokfi:** solo a los 17-19,5 s (≈ 75-85 %), 2,5 s de grabación dentro de un `marco`.
- **Rótulo fijo** abajo (y≈1530, 34 px, gris): «Ejemplo · IVA general del 21 %».
- **Diferencia con x026 (M1, «facturas mil, ¿cuánto es tuyo?»):** allí se suma el IVA a una base; aquí se **saca** el IVA
  de un precio cerrado, con personaje y error típico.

### Guion escena a escena (1080×1920)

Zonas: subtítulos 290-420 (los de M2, blancos con contorno, palabra que suena en azul claro `#8EC2FF`); título
440-600 (Patrick Hand 92 px, marino `#0B1A33`); escena 600-1500. Nada se toca (`--solapes`).

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-2,5 | «1.000 € IVA INCLUIDO» (golpe de zoom) | `palito` «Marta» (pose `telefono`) a la izquierda (x≈300); `bocadillo` a la derecha desde un móvil dibujado: «Te lo dejo en 1.000 € IVA incluido». Etiqueta `nota` bajo el monigote: «MARTA · diseñadora» | 1 |
| 2,5-6 | «¿Cuánto es de IVA?» | Marta pasa a `piensa`/`contento`; `trazo` escribe a mano en una hoja (`dibujo: papel`, centro): «21 % de 1.000 = 210 €» y debajo «Mío: 790 €» | 2 |
| 6-8,5 | «✗ ERROR» | `tacha` gruesa gris oscuro sobre «210 €» y «790 €»; Marta `sorpresa`; `golpe` + temblor | 3 |
| 8,5-12 | «IVA incluido → ÷ 1,21» (en azul `#1456A2`, se escribe con `trazo`) | La hoja se limpia; `trazo` escribe «1.000 ÷ 1,21 = 826,45 €» con la cifra en azul | 4 |
| 12-16,5 | «Base: 826,45 € · IVA: 173,55 €» | Dos `nota` apiladas con hueco: «LO TUYO (base) 826,45 €» y «HACIENDA (IVA) 173,55 €»; flecha `trazo` de la segunda a un sobre (`dibujo: sobre`). Debajo, pequeño: «826,45 + 173,55 = 1.000» | 5 |
| 16,5-17 | — | Transición de barrido | — |
| 17-19,5 | «Compruébalo» | `marco` blanco inclinado 2° con la grabación `calc-iva` (2,5 s): Calculadoras → IVA → «Quitar IVA» con 1.000 → Base 826,45 € · IVA (21 %) 173,55 €. Marta `senala` al lado, sin tocar el marco | 6 |
| 19,5-23 | «Envíaselo a quien dice "te lo dejo en mil con IVA"» | Vuelve la escena del principio: Marta `contento` responde con un `bocadillo` «Base 826,45 + IVA 173,55» | 7 |

### Grabación de la app (una, 2,5 s)

- `calc-iva`: réplica local, cuenta de demo (`backend/scripts/demo-account.js`), `/app/calculadoras`, pestaña **IVA**,
  segmento **Quitar IVA**, escribir `1000`, tipo 21 %. Se ve «Base imponible 826,45 €», «IVA (21 %) 173,55 €», «Total
  con IVA 1.000,00 €». Tema claro. Sin datos personales en pantalla.

### Piezas

Todas existen en `con-voz.mjs` (M2). Nada nuevo, salvo el color: pasar a la `tacha` y a los `trazo` un `color`
(`#3A4150` y `#1456A2`) si hoy están fijos en rojo.

### Fuentes y comprobaciones

- **IVA general del 21 %:** Ley 37/1992, art. 90.Uno: «El impuesto se exigirá al tipo del 21 por ciento…»
  (https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740, leído el 2026-12-05).
- **El IVA no forma parte de su propia base:** art. 78.Dos.4.º (los tributos que integran la base, «excepto el propio
  Impuesto sobre el Valor Añadido»). Por eso, con IVA incluido, base = total ÷ 1,21. Misma página.
- Cuenta: 1.000 ÷ 1,21 = 826,446… → 826,45 €; 826,446 × 0,21 = 173,55 €; 826,45 + 173,55 = 1.000,00 €. Error típico:
  210 − 173,55 = 36,45 € de IVA de más.
- **Calculadora de Nokfi:** `frontend/src/components/calculators.jsx:109-130` (`IvaCalc`; «Quitar IVA» divide entre
  `1 + rate/100` en `:116`, IVA en `:117`); textos en `frontend/src/i18n/es.js:516-525` (`modeRemove: 'Quitar IVA'`,
  `amountGross`, `base`, `vat`); ruta `/app/calculadoras` en `frontend/src/App.jsx:130`; las calculadoras no gastan
  créditos (`es.js:1411`).

### Texto de la publicación (propuesta)

«¿Cuánto IVA hay en 1.000 € con IVA incluido? No son 210. Divide entre 1,21: base 826,45 €, IVA 173,55 €. Envíaselo a
quien siempre dice "te lo dejo en mil con IVA". #autonomos #iva #facturas»

### Texto para ElevenLabs

```
Marta cierra un trabajo. Mil euros, IVA incluido.
Y hace lo que hace casi todo el mundo: el veintiuno por ciento de mil. Doscientos diez de IVA.
Error.
El truco: si el IVA va incluido, divide entre uno coma veintiuno.
Mil entre uno coma veintiuno: ochocientos veintiséis con cuarenta y cinco. Eso es lo tuyo. El IVA son ciento setenta y tres con cincuenta y cinco.
Compruébalo en la calculadora de Nokfi. Botón: quitar IVA.
Envíaselo a quien siempre dice: te lo dejo en mil con IVA.
```

> **Nota (revisor, 2026-12-05):** `piensa` y `ok` son poses de la mascota, no de `palito`. Poses de palito: neutro, espera, habla, contento, senala, triste, sorpresa, cruza, telefono, relax. Sustituir por la más cercana (piensa → espera, ok → contento).
