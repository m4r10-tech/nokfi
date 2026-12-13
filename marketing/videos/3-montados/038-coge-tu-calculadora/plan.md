# 038-coge-tu-calculadora · plan

Código de la investigación: `r029`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r029 · «Coge tu calculadora»: el truco con números que el espectador hace a la vez, sin voz

### Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/GieZqJVcyqo | Stationery Pal | **18 M** | 2024-09-27 | 18 s |
| https://www.youtube.com/shorts/PnPa5JmX29g | Magic with harshit | 62 M | 2024-10-28 | 20 s |
| https://www.youtube.com/shorts/v-Xeo-850ns | MLT Magic Tricks | 12 M | 2022-02-02 | 39 s |

Se vieron las hojas de imágenes públicas (1 fotograma por segundo), sin sonido. Stationery Pal **no enseña caras**, solo
manos y una calculadora de móvil en primer plano. Los otros dos salen con personas: solo valen como prueba de que el
formato funciona.

### Mecánica segundo a segundo (GieZqJVcyqo)
| s | Qué pasa |
|---|---|
| 0-2 | Calculadora de móvil sobre una mesa. Rótulo amarillo arriba: «Let me show you some magic!». |
| 2-5 | «Enter six 6s»: se teclea 666.666. |
| 5-9 | «This is 9.» / «This is 6.»: dos móviles, cada uno con su número; se juntan. |
| 9-14 | Se repite con otro número («And then?»). |
| 14-18 | Resultado: 999.999. Rótulo «What???» en rojo y una cara de meme pegada (no se copia). |

Patrón: **orden corta arriba → se teclea → resultado sorprendente**, en 15-20 s, con el teclado siempre a la vista.

### Por qué engancha
- **Participación:** el espectador saca su calculadora y lo prueba (más tiempo de visionado, y se vuelve a ver para
  comprobarlo).
- El resultado es una cifra «redonda» o inesperada que se recuerda.
- Se entiende sin sonido: las órdenes están escritas.

### Voz
**Sin voz.** Rótulos de orden arriba («Teclea…», «Ahora ×…») y el «clic» de cada tecla.

### Cómo se aplicaría a Nokfi
**Problema:** el autónomo profesional manda una factura de 1.000 € a una empresa y no sabe cuánto le va a llegar al
banco (ni que de eso no todo es suyo).

**Regla de una línea:** «Factura a empresa con 21 % de IVA y 15 % de retención: te llega la base × 1,06.»

Calculadora **dibujada** (genérica, sin marca), en primer plano, con margen:
1. «Coge tu calculadora.» → «Teclea lo que cobras por un trabajo» → 1.000.
2. «× 1,21 (el IVA)» → 1.210.
3. «− 150 (la retención del 15 % de 1.000)» → **1.060**. Rótulo: «Esto es lo que te ingresa el cliente.»
4. Atajo: «O del tirón: 1.000 × 1,06» → 1.060. Golpe y brillo.
5. Giro, al 75 %: «Y de esos 1.060 €, 210 € son de Hacienda (tu 303).» De la cifra se separan 210 € con la etiqueta «IVA · de Hacienda».
6. Al 80 %, 2 s: la calculadora de retención de Nokfi con base 1.000, IVA 21 %, retención 15 % → «Total a cobrar 1.060 €»
   (`frontend/src/components/calculators.jsx`, `IrpfCalc`; etiqueta `calc.irpf.toCollect` = «Total a cobrar»).
7. «Envíaselo a quien acaba de mandar su primera factura.»

Cuentas: 1.000 × 0,21 = 210; 1.000 × 0,15 = 150; 1.000 + 210 − 150 = 1.060 = 1.000 × 1,06. La retención (150 €) es un
adelanto de tu IRPF que ingresa el cliente.

### Riesgos
- Rótulo fijo de alcance: «profesional · cliente empresa · retención del 15 %» (con el 7 % de los nuevos sería × 1,14).
- No repetir el truco de r017 (sacar el IVA de un total con ÷ 1,21) ni el de b06 (retención a particulares).
- No poner «850 € son tuyos»: aún falta el IRPF del año. Solo «210 € no son tuyos».

## 2 · Preparación (plan de edición aprobado)

## r029 · Plan · A9 «Coge tu calculadora» (sin voz)

- **Modelo nuevo: A9 · Coge tu calculadora** (familia A, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). Una calculadora
  **dibujada** (genérica, sin marca, sin manos) en primer plano; arriba, la orden corta; las teclas se iluminan solas y la
  pantalla da el resultado. El espectador lo hace a la vez con la suya.
- **Tema:** retenciones y cobro. **Problema:** el profesional factura 1.000 € a una empresa y no sabe cuánto le llegará al
  banco (ni que una parte no es suya).
- **Regla de una línea:** «Factura a empresa con 21 % de IVA y 15 % de retención: te llega la base × 1,06.»
- **Duración:** 24,0 s (30 tiempos de 0,8 s). **Nokfi:** 18,4-20,8 s (≈ 77-87 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 32 px): «Profesional · cliente empresa · IVA 21 % · retención 15 % · ejemplo».
- **No repite:** r017 (sacar el IVA con ÷ 1,21), b06 (sin retención a particulares) ni la pregunta 1 de r023 (que solo
  dice el 7 %; aquí el 7 % sale como variante del atajo).

### Guion escena a escena (tema oscuro del A1)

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

### Grabación de la app (una, 2,4 s; nueva)

- `calc-ret-15` (biblio `a1`, tema oscuro): réplica local, cuenta de demo, `/app/calculadoras`, pestaña «Retención de
  IRPF», base `1000`, IVA 21 %, retención 15 %. Se ve «Total a cobrar 1.060,00 €». Marca `res`. (Se puede grabar en la
  misma sesión que `calc-ret-7` de r023.)

### Piezas

- **Escena nueva `calculadora` (piezas/sin-voz/v1.js):** `{ tipo: "calculadora", ini, fin, etiqueta, orden, sub?, teclas: "1000×1,21=", pantalla: "1.210", parte?: { txt, hasta: [x, y] } }`.
  Teclado 4 × 5 dibujado en SVG/DOM, cifras con separador de miles con punto y decimales con coma; cada tecla iluminada
  ≥ 0,15 s (nada de destellos).
- `ventana`, `lupa` y `final` del A4.
- Música: **Chill LoFi Theme** o Bit Shift (alternar con r023). Entregar también `video-sin-musica.mp4`.

### Fuentes y comprobaciones

- IVA general 21 %: Ley 37/1992, art. 90.Uno (https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740).
- Retención de profesionales 15 % (7 % el año de alta y los dos siguientes): RIRPF art. 95.1
  (https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820, bloque `a95`). Quién retiene (empresas y autónomos, no
  particulares): RIRPF art. 76.1.
- Cuentas: 1.000 × 0,21 = 210; 1.000 × 0,15 = 150; 1.000 + 210 − 150 = 1.060 = 1.000 × 1,06. Con el 7 %: 1.000 + 210 − 70 =
  1.140 = 1.000 × 1,14.
- Nokfi: `IrpfCalc` en `frontend/src/components/calculators.jsx` (total = base + IVA − retención); opciones de retención
  en `frontend/src/utils/spainRates.js:10`; «Total a cobrar» en `frontend/src/i18n/es.js:539`; ruta `/app/calculadoras`.
  Las calculadoras no gastan créditos.

### Texto de la publicación (propuesta)

«Coge tu calculadora: factura a una empresa de 1.000 € con IVA del 21 % y retención del 15 %. Te llegan 1.060 €: la base ×
1,06. Y de esos, 210 € son el IVA de tu 303. ¿Empiezas y retienes el 7 %? × 1,14. Envíaselo a quien acaba de mandar su
primera factura. #autonomos #iva #retenciones #facturas #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A9 · «Coge tu calculadora» (r029) · montado 2026-12-06

- **Vídeo:** `videos/3-montados/038-coge-tu-calculadora/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (12,0 s: «Del tirón: × 1,06» con 1.060), texto `texto.txt`.
- **Guion:** `videos/3-montados/038-coge-tu-calculadora/guion.json` (`sin-voz.mjs`, sin voz). Escenas `calculadora` (entra, 1000, × 1,21 =, − 150 =, C 1000 × 1,06 =, etiqueta «210 € · IVA → Hacienda», × 1,14 =), `ventana` con la grabación y `final`.
- **Código:** escena `calculadora` en `piezas/sin-voz/v2.js`: calculadora dibujada (sin marca ni manos) que simula las teclas de verdad (la pantalla sale de la cuenta, no está escrita a mano); cada tecla encendida ≥ 0,16 s; `clic` por tecla y `ding` en el «=».
- **Grabación nueva:** `biblioteca/grabaciones/desarrolladores/calc-ret-15.mp4|json` (réplica local, cuenta de demo, `/app/calculadoras?c=irpf`, base 1000, IVA 21 %, retención 15 %; marca `res`). Lupa sobre «Total a cobrar 1.060,00 €». En la misma sesión: `calc-ret-7` (para r023) y `factura-emitida` (para r022). Guion de grabación: `biblioteca/grabaciones/desarrolladores/grabacion-calc.json`.
- **Música:** Bit Shift desde 105,55 s (tramo distinto de A1-A4 y r026).

### Comprobado
- Duración 24,0 s; −14,7 LUFS integrado (sin música −16,0), LRA 2,2; sin negros.
- Hojas de fotogramas (18) y 9 fotos `--foto`: pantallas 0 → 1.000 → 1.210 → 1.060 → 1.060 → 1.140 y final 1.060; etiqueta del IVA bajo la calculadora sin tocarla; rótulo en una línea. Nada superpuesto.
- Cuentas: 1.000 × 1,21 = 1.210; 1.210 − 150 = 1.060 = 1.000 × 1,06; 1.000 × 1,14 = 1.140. No se dice «850 € son tuyos».

### Pendiente / dudas
1. En «¿Retención del 7 %?» la calculadora ya empieza en 1.000 (no se teclea la base) para que el resultado se vea ≥ 0,6 s.
2. La etiqueta «210 € · IVA → Hacienda» queda a ~10 px de la calculadora y a ~30 px del rótulo: no se tocan, pero va justa.
3. El rótulo (22 px) es pequeño en el móvil.
