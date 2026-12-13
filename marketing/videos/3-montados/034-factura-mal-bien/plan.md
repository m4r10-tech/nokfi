# 034-factura-mal-bien · plan

Código de la investigación: `r022`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r022 · «MAL ❌ / BIEN ✅» alternado, sin voz

### Referencia
- **Enlace:** https://www.youtube.com/shorts/_SiXpH3KTQQ
- **Cuenta:** HAM (YouTube)
- **Título:** «Your Kitchen Might Be DIRTY Because of These Design Mistakes! 😳 BAD vs GOOD»
- **Visualizaciones:** 1 M (buscador de YouTube, 2026-12-06), **en uno o dos días**: publicado el 2026-12-04 a las 23:22 (hora del Pacífico); el buscador decía «hace 1 d».
- **Duración:** 25 s.
- **Cómo se vio:** hoja de imágenes pública de YouTube (1 fotograma por segundo, 27 fotogramas), sin sonido. Si lleva
  voz o solo música **no está comprobado**; la descripción es un texto largo, que suele acompañar a una locución.
- **Ojo:** las cocinas parecen imágenes generadas por IA. De ahí solo se toma la mecánica; nosotros dibujamos.

### Mecánica segundo a segundo (vista en la hoja)
| s | Qué pasa |
|---|---|
| 0-3 | Encimera con polvo en una ranura. Arriba, una píldora roja **«BAD ❌»**. Sin otro texto. |
| 3-5 | Mismo plano, mismo encuadre, pero arreglado (sin ranura). La píldora cambia a verde **«GOOD ✅»**. |
| 6-11 | Fregadero con borde (migas) → **BAD**; fregadero bajo encimera → **GOOD**. |
| 11-17 | Zócalo con molduras (polvo) → **BAD**; zócalo liso → **GOOD**. |
| 18-21 | Cocina de gas → **BAD**; vitrocerámica → **GOOD**. |
| 21-25 | Mueble bajo sin hueco → **BAD**; mueble flotante con luz → **GOOD**. Corta en seco. |

Cinco parejas en 25 s, **una cada 4-5 s**. Siempre el mismo encuadre entre el MAL y el BIEN: el ojo ve solo la diferencia.
La única palabra en pantalla es la píldora.

### Por qué engancha
- El espectador **juzga antes de que salga la píldora**, y la píldora le confirma o le corrige: es un mini reto de 2 s,
  repetido cinco veces.
- No hace falta leer ni oír nada: se entiende con el sonido apagado.
- «¿Tu cocina está mal?»: el espectador se compara con lo suyo (efecto espejo). Eso dispara guardar y compartir.

### Voz
**Funciona sin voz.** Solo la píldora, un texto corto arriba en cada pareja y un golpe de sonido distinto para MAL
(zumbido grave) y BIEN (clic).

### Cómo se aplicaría a Nokfi
**Problema:** la factura «que vale» pero que un cliente empresa o Hacienda te puede pedir rehacer. Todos copian una
plantilla vieja.

**Regla de una línea:** «Una factura se entiende sin preguntar: número, qué, cuánto y cuánto IVA.»

Cinco parejas MAL/BIEN sobre **la misma factura dibujada** (mismo encuadre). Solo cambia un campo, que se ilumina:

| MAL ❌ | BIEN ✅ | Fuente (RD 1619/2012, comprobado en el BOE el 2026-12-06) |
|---|---|---|
| «Factura nº 3» (y la anterior era la 1) | «F2026-0003», correlativa | RD 1619/2012 (Reglamento de facturación), art. 6.1.a |
| «Servicios varios» | «Diseño de logotipo · 1 × 800 €» | art. 6.1.f |
| «Total: 968 €» a secas | «Base 800 € · IVA 21 % 168 € · Total 968 €» | art. 6.1.g y h |
| Fecha de hoy, aunque el trabajo fue el mes pasado | Fecha de expedición y **fecha de la operación** | art. 6.1.i (fecha de las operaciones, si es distinta de la de expedición) |
| (cierre) La plantilla de Word con todo esto a mano | La misma factura hecha en Nokfi: número y desglose solos | — |

- Texto arriba en cada pareja: «el número», «el concepto», «el IVA», «la fecha». La regla, al final, en una línea grande.
- **Nokfi, al 80 %:** 2 s de grabación del formulario de factura en un marco: el número sale solo
  (`F2026-0001`, `backend/services/invoicing/model.js:258-259`) y hay campo de **fecha de la operación**
  (`operation_date`, mismo fichero, l. 222-226).
- **Llamada social:** «¿Cuántas te has saltado? Comenta el número.» (sin tener que contestar).
- **Variante para agentes** (mismo formato, otro vídeo): MAL «el agente paga solo» / BIEN «el agente pregunta antes»;
  MAL «pruebas con tu clave real» / BIEN «pruebas con `nk_test_`»; MAL «la IA calcula el IVA de cabeza» / BIEN «la cifra
  viene de una herramienta con fuente y fecha» (`value`, `source`, `as_of`; `docs/api.md` §13 bis).

### Riesgos
- Letras del art. 6.1 (a, f, g, h, i) y art. 11.1 comprobadas en el BOE (`BOE-A-2012-14696`) el 2026-12-06; en el vídeo no hace falta citarlas.
- No repetir el truco de r021 (rectificativa) ni el de b10 (simplificada sin NIF hasta 400 €).

## 2 · Preparación (plan de edición aprobado)

## r022 · Plan · A5 «Mal / Bien» (sin voz)

- **Modelo nuevo: A5 · Mal / Bien** (familia A, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). La misma factura dibujada, siempre
  en el mismo encuadre; en cada pareja cambia **un solo campo**: primero «✗ MAL», luego «✓ BIEN». Nuevo frente a A1-A4:
  no hay ventanas que vuelan ni ruletas; el ojo compara dos estados de la misma pieza.
- **Tema:** facturas. **Problema:** la factura «que vale» pero que un cliente empresa te pide rehacer, porque se copió
  de una plantilla vieja.
- **Regla de una línea (cierre):** «Una factura se entiende sin preguntar: número, qué, IVA aparte y fecha.»
- **Duración:** 28,0 s (35 tiempos de 0,8 s a 75 BPM). **Nokfi:** 22,4-24,8 s (≈ 80-89 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 34 px, gris claro): «Ejemplo · cliente empresa · Reglamento de facturación, art. 6».
- **No repite:** r021 (rectificativa), b10 (simplificada sin NIF) ni r017 (IVA incluido).

### Guion escena a escena (tema oscuro del A1, colores Nokfi)

Zonas: píldora MAL/BIEN 300-400 (centrada); título 440-600 (blanco, 80-92 px); factura 640-1440 (tarjeta blanca
820 × 780, texto marino, letra de 46-54 px, fija en todas las parejas). Nada se toca.
Píldoras: **«✗ MAL»** gris oscuro `#3A4150` con borde blanco; **«✓ BIEN»** azul `#2F7FE0` con texto blanco. El campo que
cambia se rodea con un marco azul (en BIEN) o gris punteado (en MAL), dentro de la factura, sin texto encima.

| t (s) | Píldora | Título (exacto) | Factura (640-1440) | Sonido |
|---|---|---|---|---|
| 0-1,6 | — | «¿Tu factura está bien?» / «4 fallos que casi todos cometemos» | Entra la factura completa (cae con rebote), con todo «mal» | golpe en el 0,8 |
| 1,6-4,0 | ✗ MAL | «1 · El número» | Cabecera «Factura nº 3»; detrás, asomando arriba a la derecha (sin tapar), una factura «nº 1» | zumbido grave |
| 4,0-6,4 | ✓ BIEN | «1 · Correlativo, sin saltos» | «F2026-0003»; la de detrás pasa a «F2026-0002» | clic + brillo |
| 6,4-8,8 | ✗ MAL | «2 · El concepto» | Línea de concepto: «Servicios varios» | zumbido |
| 8,8-11,2 | ✓ BIEN | «2 · Qué y cuánto» | «Diseño de logotipo · 1 × 800 €» | clic |
| 11,2-13,6 | ✗ MAL | «3 · El IVA» | Pie: «Total: 968 €» a secas | zumbido |
| 13,6-16,0 | ✓ BIEN | «3 · El IVA aparte» | Tres filas: «Base 800 €» · «IVA 21 %: 168 €» · «Total 968 €» | clic |
| 16,0-18,4 | ✗ MAL | «4 · La fecha» | «Fecha: 3 dic» (y una nota gris fuera de la factura, a la derecha: «trabajo de noviembre») | zumbido |
| 18,4-20,8 | ✓ BIEN | «4 · La fecha del trabajo» | «Fecha: 3 dic» + «Fecha de la operación: 28 nov» | clic |
| 20,8-22,4 | — | «Se entiende sin preguntar:» / «número · qué · IVA aparte · fecha» | La factura buena entera, un poco más pequeña; los 4 campos con su marco azul | impacto |
| 22,4-24,8 | — | «En Nokfi, el número sale solo» | Escena `ventana` con la grabación `factura-emitida`; `lupa` sobre el número y luego sobre «Fecha de la operación» | zas |
| 24,8-28,0 | — | «¿Cuántas te saltabas?» / «Comenta el número» | Vuelve la factura buena con los 4 marcos; logo pequeño al final | cierre |

### Grabación de la app (una, 2,4 s; nueva)

- `factura-emitida` (biblio `a1`, tema oscuro): réplica local, cuenta de demo (`backend/scripts/demo-account.js`), emitir
  una factura a un cliente empresa de ejemplo: «Diseño de logotipo», 1 × 800 €, IVA 21 %, retención 0 (para que el total
  sea 968 €), fecha de la operación distinta de la de emisión. Grabar la vista de la factura emitida (o su PDF) con el
  número `F2026-000N`, el desglose base/IVA/total y «Fecha de la operación». Marca `res` en el número. Sin datos
  personales reales.

### Piezas

- **Escena nueva `malbien` (piezas/sin-voz/v1.js):** `{ tipo: "malbien", ini, fin, pildora: "mal"|"bien", titulo, factura: { campos }, resalta: "numero"|"concepto"|"iva"|"fecha", detras?: "nº 1" }`.
  La factura es una tarjeta DOM fija (misma posición en todas las escenas, sin transición entre MAL y BIEN salvo el
  cambio del campo: fundido de 0,2 s). Píldora con rebote corto al cambiar.
- `ventana`, `lupa` y el `final` del A4, sin cambios.
- Música: **Music Promotion** (MiroMaxMusic, Pixabay; ya en `licencias.md`) para variar de Bit Shift; si no
  encaja con el pulso de 0,8 s, Bit Shift. Entregar también `video-sin-musica.mp4`.

### Fuentes y comprobaciones

- Reglamento de facturación, RD 1619/2012, art. 6.1 (https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696): a) número
  y serie, correlativa; f) descripción de las operaciones; g) tipo impositivo; h) cuota tributaria **consignada por
  separado**; i) fecha de las operaciones, si es distinta de la de expedición. Comprobado por el investigador el
  2026-12-06; en el vídeo no se citan letras.
- Cuenta: 800 × 0,21 = 168; 800 + 168 = 968.
- Nokfi: número `F2026-0001` (`backend/services/invoicing/model.js:258`, `formatNumber`); `operation_date`
  (`model.js:222-226`), impresa en el PDF (`backend/services/invoicing/pdf.js:169`); campo «Fecha de la operación» en `frontend/src/pages/finance/InvoiceEditor.jsx:208` y
  `frontend/src/i18n/es.js:1074`.

### Texto de la publicación (propuesta)

«4 fallos de factura que casi todos cometemos: el número con saltos, "servicios varios", el total sin IVA aparte y la
fecha del trabajo. Una factura se entiende sin preguntar: número, qué, IVA aparte y fecha. ¿Cuántas te saltabas?
#autonomos #facturas #iva #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A5 · «Mal / Bien: 4 fallos de factura» (r022) · montado 2026-12-06

- **Vídeo:** `videos/3-montados/034-factura-mal-bien/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (14,6 s: «3 · El IVA aparte»), texto `texto.txt`.
- **Guion:** `videos/3-montados/034-factura-mal-bien/guion.json` (`sin-voz.mjs`, sin voz). Escenas `malbien` (intro, 4 parejas MAL/BIEN de 2,4 s, resumen, cierre) y `ventana` con la grabación.
- **Código:** escena `malbien` en `piezas/sin-voz/v2.js`: factura fija (x 130, y 680, 820 × 780) en la que solo cambia un campo con fundido de 0,2 s; píldora «✗ MAL» gris `#3A4150` con borde blanco / «✓ BIEN» azul; marco gris punteado (MAL) o azul (BIEN) alrededor del campo, sin texto encima; factura anterior asomando arriba a la derecha («nº 1» → «F2026-0002»).
- **Grabación nueva:** `biblioteca/grabaciones/desarrolladores/factura-emitida.mp4|json` (réplica local, cuenta de demo; antes de grabar, el grabador emite por la API tres facturas de ejemplo a «Empresa Cliente SL», la tercera «Diseño de logotipo» 1 × 800 €, IVA 21 %, sin retención, emitida el 3 dic con fecha de operación 28 nov → sale **F2026-0003**, el mismo número del vídeo). Se graba el detalle de la factura; lupa sobre «Factura F2026-0003».
- **Grabador:** `grabar-clips-hd.js` admite ahora `"preparar"` en el guion de grabación (llamadas a la API de la réplica antes de grabar y `{nombre.campo}` en las rutas). Solo en `marketing/fabrica/montar/`.
- **Música:** Bit Shift desde 111,95 s (la Music Promotion se quedó para r028, como pide su plan).

### Comprobado
- Duración 28,0 s; −14,4 LUFS integrado (sin música −16,1), LRA 3,3; sin negros.
- Hojas de fotogramas (12 + 11 fotos `--foto` + 6 tras el arreglo). Primera prueba: «Fecha de la operación» quedaba cortada en el borde de la factura y los marcos rozaban el texto → factura más alta, marcos con margen y separados entre sí; vuelto a mirar.
- Cuentas: 800 × 0,21 = 168; 800 + 168 = 968. No se citan letras del art. 6.

### Pendiente / dudas
1. El detalle de la factura en Nokfi no enseña «Fecha de la operación» (solo sale en el editor y en el PDF): la lupa va **solo al número**, no a la fecha como pedía el plan.
2. La nota «↑ el trabajo fue en noviembre» va **debajo** de la factura, no a la derecha (no cabe sin tocarla).
3. En la ventana de Nokfi se ve el resto del detalle oscurecido detrás de la lupa (estado «Pendiente», botones).
