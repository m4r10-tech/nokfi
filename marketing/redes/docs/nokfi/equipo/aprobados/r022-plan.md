# r022 · Plan · A5 «Mal / Bien» (sin voz)

- **Modelo nuevo: A5 · Mal / Bien** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). La misma factura dibujada, siempre
  en el mismo encuadre; en cada pareja cambia **un solo campo**: primero «✗ MAL», luego «✓ BIEN». Nuevo frente a A1-A4:
  no hay ventanas que vuelan ni ruletas; el ojo compara dos estados de la misma pieza.
- **Tema:** facturas. **Problema:** la factura «que vale» pero que un cliente empresa te pide rehacer, porque se copió
  de una plantilla vieja.
- **Regla de una línea (cierre):** «Una factura se entiende sin preguntar: número, qué, IVA aparte y fecha.»
- **Duración:** 28,0 s (35 tiempos de 0,8 s a 75 BPM). **Nokfi:** 22,4-24,8 s (≈ 80-89 %), 2,4 s.
- **Rótulo fijo** abajo (y≈1530, 34 px, gris claro): «Ejemplo · cliente empresa · Reglamento de facturación, art. 6».
- **No repite:** r021 (rectificativa), b10 (simplificada sin NIF) ni r017 (IVA incluido).

## Guion escena a escena (tema oscuro del A1, colores Nokfi)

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

## Grabación de la app (una, 2,4 s; nueva)

- `factura-emitida` (biblio `a1`, tema oscuro): réplica local, cuenta de demo (`backend/scripts/demo-account.js`), emitir
  una factura a un cliente empresa de ejemplo: «Diseño de logotipo», 1 × 800 €, IVA 21 %, retención 0 (para que el total
  sea 968 €), fecha de la operación distinta de la de emisión. Grabar la vista de la factura emitida (o su PDF) con el
  número `F2026-000N`, el desglose base/IVA/total y «Fecha de la operación». Marca `res` en el número. Sin datos
  personales reales.

## Piezas

- **Escena nueva `malbien` (a1-piezas.js):** `{ tipo: "malbien", ini, fin, pildora: "mal"|"bien", titulo, factura: { campos }, resalta: "numero"|"concepto"|"iva"|"fecha", detras?: "nº 1" }`.
  La factura es una tarjeta DOM fija (misma posición en todas las escenas, sin transición entre MAL y BIEN salvo el
  cambio del campo: fundido de 0,2 s). Píldora con rebote corto al cambiar.
- `ventana`, `lupa` y el `final` del A4, sin cambios.
- Música: **Music Promotion** (MiroMaxMusic, Pixabay; ya en `musica-licencias.md`) para variar de Bit Shift; si no
  encaja con el pulso de 0,8 s, Bit Shift. Entregar también `video-sin-musica.mp4`.

## Fuentes y comprobaciones

- Reglamento de facturación, RD 1619/2012, art. 6.1 (https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696): a) número
  y serie, correlativa; f) descripción de las operaciones; g) tipo impositivo; h) cuota tributaria **consignada por
  separado**; i) fecha de las operaciones, si es distinta de la de expedición. Comprobado por el investigador el
  2026-12-06; en el vídeo no se citan letras.
- Cuenta: 800 × 0,21 = 168; 800 + 168 = 968.
- Nokfi: número `F2026-0001` (`backend/services/invoicing/model.js:258`, `formatNumber`); `operation_date`
  (`model.js:222-226`), impresa en el PDF (`backend/services/invoicing/pdf.js:169`); campo «Fecha de la operación» en `frontend/src/pages/finance/InvoiceEditor.jsx:208` y
  `frontend/src/i18n/es.js:1074`.

## Texto de la publicación (propuesta)

«4 fallos de factura que casi todos cometemos: el número con saltos, "servicios varios", el total sin IVA aparte y la
fecha del trabajo. Una factura se entiende sin preguntar: número, qué, IVA aparte y fecha. ¿Cuántas te saltabas?
#autonomos #facturas #iva #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
