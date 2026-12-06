# r028 · Plan · A8 «Inspección: 4 cosas antes de pagar» (sin voz)

- **Modelo nuevo: A8 · Inspección con lista** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). Contador «1/4 … 4/4»,
  mini lista a la izquierda que se va marcando, factura de proveedor a la derecha y un **sello «ALERTA»** que cae
  **debajo** de la factura (no encima) con golpe de sonido. Nuevo frente a A1-A4: es una lista de comprobación útil que
  se guarda.
- **Tema:** pagos a proveedores y fraude del IBAN cambiado.
- **Problema:** pagar una factura que no se debía pagar: ya pagada, repetida, mal sumada o con el IBAN cambiado por un
  correo falso.
- **Regla de una línea (la del 4/4):** «¿Te cambian el IBAN por correo? Llama al número de siempre antes de pagar.»
- **Duración:** 25,6 s (32 tiempos de 0,8 s). **Nokfi:** 20,0-22,4 s (≈ 78-88 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 32 px): «Ejemplo inventado · consejo de seguridad, no norma».

## Guion escena a escena (tema oscuro del A1)

Zonas: etiqueta mono 290-400 (`// CHECK 1/4`, azul `#5AA2FF`); título 440-600 (blanco, 80 px); mini lista x 70-400,
y 650-1050 (4 filas de 44 px con casilla); factura x 440-1010, y 650-1250 (tarjeta blanca, «Alquiler Local SL ·
Factura A-3»); sello y 1290-1450, centrado bajo la factura. Nada se toca.
Sello: rectángulo inclinado −4°, fondo gris oscuro `#3A4150`, borde blanco de 6 px, «⚑ ALERTA» (64 px) y debajo el
motivo (44 px). Círculo de marca alrededor del campo de la factura: trazo azul claro `#8EC2FF`, sin texto encima.

| t (s) | Etiqueta | Título (exacto) | Escena | Sonido |
|---|---|---|---|---|
| 0-2,4 | `// ANTES DE PAGAR` | «4 cosas que miro antes de pagar una factura de proveedor» | Entra la factura (500 € + IVA 105 € = 605 €) y la mini lista vacía: «¿Ya pagada?», «¿Repetida?», «¿Cuadra?», «¿IBAN?» | golpe en el 0,8 |
| 2,4-6,4 | `// CHECK 1/4` | «¿Ya la pagué?» | A la derecha de la mini lista, bajo ella (y 1080-1240), una línea de extracto dibujada: «3 nov · Pago A-3 · 605 €». Círculo sobre «A-3» en la factura. Sello: «Ya pagada». Fila 1 marcada | golpe |
| 6,4-10,4 | `// CHECK 2/4` | «¿Me la mandan dos veces?» | Llega un sobre con la misma «A-3» y se coloca bajo la mini lista. Círculo sobre el número. Sello: «Repetida». Fila 2 | golpe |
| 10,4-14,4 | `// CHECK 3/4` | «¿Base + IVA = total?» | La factura cambia el total a «650 €»; aparece la cuenta «500 + 105 = 605» bajo la mini lista. Círculo sobre «650 €». Sello: «No cuadra». Fila 3 | golpe |
| 14,4-18,4 | `// CHECK 4/4` | «¿El IBAN es el de siempre?» | Correo dibujado bajo la mini lista: «Hemos cambiado de banco · ····9876»; en la factura, «Antes: ····1234». Sello: «IBAN cambiado». Fila 4. Icono de teléfono que vibra junto al sello (sin tocarlo) | golpe + timbre |
| 18,4-20,0 | `// LA REGLA` | «¿Te cambian el IBAN por correo?» / «Llama al número de siempre antes de pagar» | La mini lista completa, centrada | impacto |
| 20,0-22,4 | `// NOKFI` | «Mi agente de IA lo mira antes que yo» | Tarjeta de código (`.codigo` del A1) con la respuesta de `check_action` del ejemplo de `docs/api.md`: `"verdict": "block"`, `"already_paid"`, «Esta factura ya consta como pagada.» Debajo, cuatro chips con los motivos reales: `already_paid` · `duplicate` · `totals_mismatch` · `iban_changed`. Línea de 40 px: «Nokfi solo revisa: no paga ni frena un pago hecho fuera» | zas |
| 22,4-25,6 | — | «Envíaselo a quien paga las facturas en tu empresa» | La mini lista con las 4 marcas; logo pequeño al final | cierre |

## Grabación de la app

No hace falta: `check_action` no está en el Playground (`backend/routes/dev.js:154-166`). La tarjeta usa el ejemplo
documentado (como A2 y V1). `iban_changed` solo sale con clave real (`backend/services/agents/check.js:114-118`): por eso
se enseña como chip de la lista de motivos, no como respuesta.

## Piezas

- **Escena nueva `inspeccion` (a1-piezas.js):** `{ tipo: "inspeccion", ini, fin, paso: "1/4", titulo, lista: [...], marca: i, factura: { campos }, rodea: "numero"|"total"|"iban", prueba: { tipo: "extracto"|"sobre"|"cuenta"|"correo", txt }, sello: "Ya pagada" }`.
  Sello con caída y rebote corto (0,3 s) y un leve temblor de cámara.
- `.codigo` y `.chip` del A1; `final` del A4.
- Música: **Music Promotion** o Bit Shift (la que no use r022, para variar). Entregar también `video-sin-musica.mp4`.

## Fuentes y comprobaciones

- Fraude del cambio de IBAN (consejo de seguridad, no norma): INCIBE, «Historias reales: suplantaron a mi proveedor y mi
  empresa fue estafada» (https://www.incibe.es/empresas/blog/historias-reales-suplantaron-mi-proveedor-y-mi-empresa-estafaron)
  y «Fraude en RR. HH.: el cambio de cuenta bancaria…» (https://www.incibe.es/empresas/blog/fraude-en-rrhh-el-cambio-de-cuenta-bancaria-que-puede-desviar-nominas).
  Citar INCIBE en el texto de la publicación, no en el vídeo como ley.
- Cuenta: 500 × 0,21 = 105; 500 + 105 = 605 (el 650 es el error a propósito).
- Nokfi: motivos de `block` en `docs/api.md:808-812` (`already_paid`, `duplicate`, `totals_mismatch`, `iban_changed`);
  ejemplo de respuesta en `docs/api.md:790-806` (con la nota «Nokfi solo revisa: no ejecuta nada ni puede impedir un pago
  hecho fuera de Nokfi»); lógica en `backend/services/agents/check.js:62` (ya pagada), `:69` (mismo número de la misma
  empresa), `:77` (totales), `:118` (IBAN distinto). El IBAN solo se enseña enmascarado (`····1234`).
- `duplicate` = **misma empresa y mismo número**: por eso el check 2 es «¿Me la mandan dos veces?», no «otro número».
- API y MCP: claves reales en Pro y Max; `nk_test_` en todos (no hace falta decirlo en este vídeo).

## Texto de la publicación (propuesta)

«4 cosas que miro antes de pagar una factura de proveedor: ¿ya la pagué?, ¿me la mandan dos veces?, ¿base + IVA =
total?, ¿el IBAN es el de siempre? Si te cambian el IBAN por correo, llama al número de siempre antes de pagar (lo
recomienda INCIBE). Envíaselo a quien paga las facturas en tu empresa. #autonomos #pymes #fraude #facturas #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
