# r029 · Plan · A9 «Coge tu calculadora» (sin voz)

- **Modelo nuevo: A9 · Coge tu calculadora** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). Una calculadora
  **dibujada** (genérica, sin marca, sin manos) en primer plano; arriba, la orden corta; las teclas se iluminan solas y la
  pantalla da el resultado. El espectador lo hace a la vez con la suya.
- **Tema:** retenciones y cobro. **Problema:** el profesional factura 1.000 € a una empresa y no sabe cuánto le llegará al
  banco (ni que una parte no es suya).
- **Regla de una línea:** «Factura a empresa con 21 % de IVA y 15 % de retención: te llega la base × 1,06.»
- **Duración:** 24,0 s (30 tiempos de 0,8 s). **Nokfi:** 18,4-20,8 s (≈ 77-87 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 32 px): «Profesional · cliente empresa · IVA 21 % · retención 15 % · ejemplo».
- **No repite:** r017 (sacar el IVA con ÷ 1,21), b06 (sin retención a particulares) ni la pregunta 1 de r023 (que solo
  dice el 7 %; aquí el 7 % sale como variante del atajo).

## Guion escena a escena (tema oscuro del A1)

Zonas: etiqueta mono 290-400; orden 440-600 (blanco, 80 px); calculadora 640-1460 (cuerpo gris grafito `#2A303C`,
pantalla clara con cifras marino de 110 px, teclas grises; la tecla que se pulsa se ilumina en azul `#2F7FE0`). Rótulos
secundarios a la derecha de la pantalla nunca encima. Nada se toca.

| t (s) | Etiqueta | Orden (exacta) | Calculadora | Sonido |
|---|---|---|---|---|
| 0-1,6 | `// PRUÉBALO TÚ` | «Coge tu calculadora» | Entra la calculadora (sube con rebote), pantalla «0» | golpe en el 0,8 |
| 1,6-4,0 | `// 1` | «Teclea lo que cobras por un trabajo» | Se iluminan 1-0-0-0 → «1.000» | clic por tecla |
| 4,0-6,4 | `// 2` | «× 1,21 (el IVA)» | × 1 , 2 1 = → «1.210» | clics + ding |
| 6,4-9,6 | `// 3` | «− 150 (retención del 15 %)» / debajo, 48 px: «Esto te ingresa la empresa» | − 1 5 0 = → «1.060» (crece un 8 %) | clics + golpe |
| 9,6-12,8 | `// ATAJO` | «Del tirón: × 1,06» | C → 1 0 0 0 × 1 , 0 6 = → «1.060» con brillo azul | clics + brillo |
| 12,8-16,8 | `// OJO` | «Pero 210 € no son tuyos» / 48 px: «son el IVA de tu 303» | De la pantalla se separa una etiqueta «210 € · IVA → Hacienda» que vuela a la derecha y se queda bajo la calculadora (sin tocarla); la pantalla sigue en «1.060» | zas |
| 16,8-18,4 | `// SI EMPIEZAS` | «¿Retención del 7 %? × 1,14» | 1 0 0 0 × 1 , 1 4 = → «1.140» | clics |
| 18,4-20,8 | `// COMPRUÉBALO` | «En la calculadora de Nokfi» | Escena `ventana` con la grabación `calc-ret-15`; `lupa` sobre «Total a cobrar 1.060,00 €» | zas |
| 20,8-24,0 | — | «Envíaselo a quien acaba de mandar su primera factura» | Vuelve la calculadora con «1.060» y la línea «Base × 1,06»; logo pequeño al final | cierre |

No se dice «850 € son tuyos» ni nada del IRPF del año: solo que los 210 € no son tuyos.

## Grabación de la app (una, 2,4 s; nueva)

- `calc-ret-15` (biblio `a1`, tema oscuro): réplica local, cuenta de demo, `/app/calculadoras`, pestaña «Retención de
  IRPF», base `1000`, IVA 21 %, retención 15 %. Se ve «Total a cobrar 1.060,00 €». Marca `res`. (Se puede grabar en la
  misma sesión que `calc-ret-7` de r023.)

## Piezas

- **Escena nueva `calculadora` (a1-piezas.js):** `{ tipo: "calculadora", ini, fin, etiqueta, orden, sub?, teclas: "1000×1,21=", pantalla: "1.210", parte?: { txt, hasta: [x, y] } }`.
  Teclado 4 × 5 dibujado en SVG/DOM, cifras con separador de miles con punto y decimales con coma; cada tecla iluminada
  ≥ 0,15 s (nada de destellos).
- `ventana`, `lupa` y `final` del A4.
- Música: **Chill LoFi Theme** o Bit Shift (alternar con r023). Entregar también `video-sin-musica.mp4`.

## Fuentes y comprobaciones

- IVA general 21 %: Ley 37/1992, art. 90.Uno (https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740).
- Retención de profesionales 15 % (7 % el año de alta y los dos siguientes): RIRPF art. 95.1
  (https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820, bloque `a95`). Quién retiene (empresas y autónomos, no
  particulares): RIRPF art. 76.1.
- Cuentas: 1.000 × 0,21 = 210; 1.000 × 0,15 = 150; 1.000 + 210 − 150 = 1.060 = 1.000 × 1,06. Con el 7 %: 1.000 + 210 − 70 =
  1.140 = 1.000 × 1,14.
- Nokfi: `IrpfCalc` en `frontend/src/components/calculators.jsx` (total = base + IVA − retención); opciones de retención
  en `frontend/src/utils/spainRates.js:10`; «Total a cobrar» en `frontend/src/i18n/es.js:539`; ruta `/app/calculadoras`.
  Las calculadoras no gastan créditos.

## Texto de la publicación (propuesta)

«Coge tu calculadora: factura a una empresa de 1.000 € con IVA del 21 % y retención del 15 %. Te llegan 1.060 €: la base ×
1,06. Y de esos, 210 € son el IVA de tu 303. ¿Empiezas y retienes el 7 %? × 1,14. Envíaselo a quien acaba de mandar su
primera factura. #autonomos #iva #retenciones #facturas #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
