> **Descartada (revisor, 2026-12-06):** lleva voz; el caso 1 (gasto olvidado) no se puede usar mientras otra sesión cambia cómo trata Nokfi los gastos metidos tarde, y el caso 2 (IVA de impagados) necesita dos plazos y requisitos que no caben en una línea y roza r021; reserva: los 40 € de la Ley 3/2004 como tema suelto.

# r025 · «Crees que no se puede… y sí se puede», con voz

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/eq1rjRBGwp8 | Law By Mike | 39 M | 2025-01-08 | 54 s |
| https://www.youtube.com/shorts/fYdNHacjv5Y | Law By Mike | 14 M | 2026-05-13 | 40 s |
| https://www.youtube.com/shorts/LmOCNoX0sbw (nicho, como prueba de interés) | Profitstride (España) | 52 k | 2026-09-18 | 30 s |

- Se vieron las hojas de imágenes públicas (1 fotograma por segundo), sin sonido. Law By Mike lleva **voz** y subtítulo
  palabra a palabra; las escenas son **imágenes generadas con personas** (abogado con traje, policía): de ahí solo se toma
  la estructura.
- Profitstride es un canal español de autónomos: su «Puedes facturar sin ser autónomo en España» (52 k) y otros con
  titulares de «mito» enseñan que **las creencias falsas sobre Hacienda tienen público en España**.

## Mecánica segundo a segundo (fYdNHacjv5Y)
| s | Qué pasa |
|---|---|
| 0-3 | Gancho: «Cosas que crees que son ilegales… que en realidad son legales». Un objeto exagerado en primer plano (cartuchos de dinamita). |
| 3-11 | **Caso 1**: la escena del mito (encender la luz del coche mientras conduces), un aviso ⚠ y un coche patrulla; giro: «totalmente legal». |
| 11-22 | **Caso 2**: esparcir cenizas en un parque. La escena del susto (multa, presos) y luego el matiz: «pide un permiso y elige el sitio». |
| 22-35 | **Caso 3**: tener dinamita; vuelve el objeto del gancho y cierra el círculo («es completamente legal… con licencia»). |
| 35-40 | Corte seco. |

Patrón: **mito → escena del miedo → giro «sí se puede» → el matiz (la condición) en una línea**. Un caso cada 8-12 s, y
el último enlaza con la imagen del principio.

## Por qué engancha
- **Contraintuitivo:** el espectador entra convencido de lo contrario. El giro es la recompensa.
- El matiz («con permiso», «con licencia») es la regla útil y es lo que hace guardar el vídeo.
- Es un formato serie (hay varias partes en el canal), que da pie a comentar «haz uno de…».

## Voz
**Con voz.** Las escenas cambian al ritmo de las frases.

## Cómo se aplicaría a Nokfi
**Problema:** autónomos que pierden dinero porque creen que algo «ya no se puede».

**Gancho:** «Tres cosas que crees que Hacienda no te deja hacer… y sí te deja.» Monigotes de M2 o mascota de M1; nada de
policías ni de imágenes generadas. Al final vuelve el objeto del gancho (un tique arrugado).

| Mito | Giro y condición (la regla de una línea) | Fuente |
|---|---|---|
| «Esta factura de gasto de noviembre ya no la puedo meter: el trimestre está cerrado» | **Sí:** su IVA se deduce en un 303 posterior, durante 4 años | LIVA art. 99.Tres (banco nº 19) |
| «El cliente no me paga y el IVA que ingresé lo he perdido» | **Sí lo recuperas:** reclama de forma fehaciente pasados 6 meses y haz la rectificativa en los 6 meses siguientes | LIVA art. 80.Cuatro (banco nº 18) |
| «No puedo cobrarle nada más a una empresa que me paga tarde» | **Sí puedes:** 40 € por factura vencida, además de los intereses | Ley 3/2004, art. 8.1 (comprobado en el BOE el 2026-12-06: «una cantidad fija de 40 euros»); solo entre empresas (art. 3) |

- **Nokfi, al 80 %, 2 s:** el selector de rectificativa **R3 «Crédito incobrable (art. 80.4)»**
  (`backend/services/invoicing/model.js`; ver banco nº 18) o la pantalla de cobros con lo vencido
  (`frontend/src/pages/finance/Receivables.jsx`). Los 40 € y el gasto olvidado, solo de palabra.
- Rótulos de alcance: «solo el IVA» (caso 1), «cliente empresa» (casos 2 y 3).
- **Llamada social:** «¿Cuál no sabías? Comenta 1, 2 o 3.»

## Riesgos
- Caso 1: el banco avisa de que no está comprobado cómo imputa Nokfi un gasto metido tarde: **solo mención**.
- Caso 2: no es «automático»; hay que decir los dos plazos. Si no cabe, quitarlo y dejar dos casos.
- No reciclar b04 (303 fuera de plazo) ni r021 (rectificativa por error).
