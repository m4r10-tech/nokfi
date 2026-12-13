# 064-particular-sin-retencion · plan

Código de la investigación: `b06`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b06 · Plan · S1 «Escena con truco», variante «¿Por qué X nunca…?» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con gancho de pregunta: «¿Por qué Julia nunca cobra lo que
  pone en su presupuesto?». Piezas de M2 en `con-voz.mjs`. Fondo blanco con suelo gris; acentos en azul Nokfi
  (`#2F7FE0`, `#1456A2`); tacha en gris oscuro `#3A4150`.
- **Tema:** retenciones. **Problema (banco nº 6):** poner siempre la retención del 15 %, también cuando el cliente es un
  particular. Un particular no retiene: el profesional cobra 45 € menos y nadie ingresa esa retención.
- **Regla de una línea:** «A un particular, solo IVA, sin retención. La retención, a empresas y autónomos.»
- **Personaje:** Julia, traductora (`palito` con un diccionario dibujado, `dibujo: papel` con «ES → EN»). Traduce
  unos papeles para un señor que no tiene negocio. Nombre nuevo (Marta ya salió en r017).
- **Duración:** ≈ 24 s. **Nokfi:** 18-20,5 s (≈ 75-85 %), 2,5 s en `marco`.
- **Rótulo fijo** abajo: «Actividad profesional (15 %) · cliente particular · ejemplo».

### Guion escena a escena (1080×1920)

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «¿Por qué Julia nunca cobra lo que pone en su presupuesto?» (2 líneas) | `palito` «Julia» (pose `cruza`) a la izquierda; a la derecha un `dibujo: papel` «Presupuesto 363 €» y una mano-flecha de `trazo` hacia un sobre (`dibujo: sobre`) con «318 €». Etiqueta `nota`: «JULIA · traductora» | 1 |
| 3-7 | «Factura a un particular» | `bocadillo` del cliente: «Son los papeles de la herencia de mi madre». `trazo` escribe la factura en una hoja: «300 € + IVA 63 € − retención 15 % 45 € = 318 €» | 2 |
| 7-9 | «✗ ERROR» | `tacha` gruesa gris oscuro sobre «− 45 €»; Julia `sorpresa`; temblor | 3 |
| 9-13 | «Particular → sin retención» (en azul, se escribe con `trazo`) | La hoja se limpia; dos `nota` apiladas con hueco: «Particular: solo IVA» y «Empresa o autónomo: IVA − retención» | 4 |
| 13-18 | «300 + 63 = 363 €» | `trazo` escribe la factura buena: «300 € + IVA 63 € = 363 €», 363 en azul. Debajo, pequeño: «45 € más para ti» | 5 |
| 18-20,5 | «Compruébalo» | `marco` blanco inclinado 2° con la grabación `calc-retencion`. Julia `senala` al lado, sin tocar el marco | 6 |
| 20,5-24 | «Ojo: la comunidad de vecinos SÍ retiene» | Vuelve la escena del principio: el sobre ahora dice «363 €»; Julia `contento`. `nota` pequeña: «Envíaselo a quien factura a particulares» | 7 |

### Grabación de la app (una, 2,5 s)

- `calc-retencion`: réplica local, cuenta de demo, `/app/calculadoras`, pestaña **«Retención de IRPF»**. Base `300`,
  IVA 21 %, en «Retención» elegir **«Sin retención»**. Se ve «IVA (21 %) + 63,00 €», «Total a cobrar 363,00 €» y la
  nota del panel «A particulares no se les aplica retención.» Tema claro.

### Piezas

Todas existen: `palito` (poses `cruza`, `sorpresa`, `senala`, `contento`), `bocadillo`, `trazo`, `nota`, `tacha`,
`dibujo` (`papel`, `sobre`), `marco`, `app`. Nada nuevo.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Quién retiene:** RD 439/2007 (Reglamento del IRPF), art. 76.1, versión vigente desde el 08-10-2026: obligados a
  retener «a) Las personas jurídicas y demás entidades, **incluidas las comunidades de propietarios**…» y «b) Los
  contribuyentes que ejerzan actividades económicas, cuando satisfagan rentas en el ejercicio de sus actividades». Un
  particular que paga algo privado no es ninguno de ellos.
  https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820 (API: `…/BOE-A-2007-6820/texto/bloque/a76`).
- **15 % de los profesionales:** mismo reglamento, art. 95.1, vigente desde el 26-01-2023 («se aplicará el tipo de
  retención del 15 por ciento»; 7 % los primeros años) (`…/texto/bloque/a95`).
- **IVA general 21 %:** Ley 37/1992, art. 90.Uno (ya citado en `r017-plan.md`).
- Cuenta: 300 × 0,21 = 63; 300 × 0,15 = 45; 300 + 63 = 363; 363 − 45 = 318. Diferencia: 45 €.
- **Llamada (comunidad de vecinos):** sale del mismo art. 76.1 a). Respuesta en el texto de la publicación.
- **Nokfi:**
  - calculadora: `frontend/src/components/calculators.jsx:135-162` (`IrpfCalc`; la nota cambia con `wh` en `:145`;
    total = base + IVA − retención en `:142`); opciones de retención en `frontend/src/utils/spainRates.js:10`
    (`[15, 7, 19, 1, 0]`);
  - textos: `frontend/src/i18n/es.js:488` («Retención de IRPF»), `:536` («Sin retención»), `:539` («Total a cobrar»),
    `:541` («A particulares no se les aplica retención.»); con 15 %, `:540` dice «Solo se aplica si facturas a empresas
    o a otros autónomos»;
  - ruta `/app/calculadoras` en `frontend/src/App.jsx:130`. Las calculadoras no gastan créditos.

### Texto de la publicación (propuesta)

«¿Retención a un particular? No. A un particular, solo IVA: 300 + 63 = 363 €. La retención, a empresas y autónomos.
Ojo: una comunidad de vecinos sí retiene (Reglamento del IRPF, art. 76.1 a). #autonomos #irpf #facturas»

### Texto para ElevenLabs

```
¿Por qué Julia nunca cobra lo que pone en su presupuesto?
Traduce unos papeles para un señor. Trescientos euros, más IVA, menos el quince por ciento de retención.
Error.
Un particular no retiene. A un particular, solo IVA.
La retención, solo a empresas y a autónomos.
Trescientos más sesenta y tres de IVA: trescientos sesenta y tres euros. Cuarenta y cinco más para Julia.
Compruébalo en la calculadora de Nokfi: sin retención.
Ojo: una comunidad de vecinos sí retiene. Envíaselo a quien factura a particulares.
```
