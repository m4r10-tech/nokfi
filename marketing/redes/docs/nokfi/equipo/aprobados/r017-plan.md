# r017 · Plan · S1 «Escena con truco» (con voz)

- **Modelo nuevo: S1 · Escena con truco** (familia sintaxio). Se monta con las piezas de M2 (`palito`, `bocadillo`,
  `trazo`, `nota`, `tacha`, `marco`, `app`, `golpe`) en `editor4.mjs`, pero la estructura es otra: personaje con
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

## Guion escena a escena (1080×1920)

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

## Grabación de la app (una, 2,5 s)

- `calc-iva`: réplica local, cuenta de demo (`backend/scripts/demo-account.js`), `/app/calculadoras`, pestaña **IVA**,
  segmento **Quitar IVA**, escribir `1000`, tipo 21 %. Se ve «Base imponible 826,45 €», «IVA (21 %) 173,55 €», «Total
  con IVA 1.000,00 €». Tema claro. Sin datos personales en pantalla.

## Piezas

Todas existen en `editor4.mjs` (M2). Nada nuevo, salvo el color: pasar a la `tacha` y a los `trazo` un `color`
(`#3A4150` y `#1456A2`) si hoy están fijos en rojo.

## Fuentes y comprobaciones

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

## Texto de la publicación (propuesta)

«¿Cuánto IVA hay en 1.000 € con IVA incluido? No son 210. Divide entre 1,21: base 826,45 €, IVA 173,55 €. Envíaselo a
quien siempre dice "te lo dejo en mil con IVA". #autonomos #iva #facturas»

## Texto para ElevenLabs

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
