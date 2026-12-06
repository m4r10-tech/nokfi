# r003 · Plan · V1 «El viaje del dato» (con voz)

- **Modelo:** V1 · El viaje del dato (nuevo). Una pregunta de medio segundo convertida en un viaje con pasos visibles:
  el dato sale como texto luminoso, recorre una línea punteada sobre **rejilla azul marino**, atraviesa Nokfi
  **despiezado en capas 3D** (cada capa con su etiqueta) y vuelve. Sin mascota, sin personajes, sin fondos de color
  por escena (lo que lo separa de M1/M2), sin periodismo de datos (M3), sin móvil (M4), sin billetes (M5).
- **Tema:** MCP y seguridad: «Qué pasa cuando tu agente le pregunta a Nokfi por tu IVA». Segunda mitad: antes de pagar,
  el agente consulta y Nokfi avisa.
- **Gancho:** «¿Qué pasa cuando tu agente de IA le pregunta a Nokfi por tu IVA?» con la pregunta encendiéndose en el centro.
- **Duración:** unos 34 s de voz + 2 s de cierre (depende de la locución de Mario).
- **Música:** `2-bit-shift.mp3` o `1-chill-lofi-theme.mp3` a 10-11 % (`volMusica`), voz a −15 LUFS.
- **Rótulo:** «Datos de ejemplo» (el `demo` de v3) cuando salen cifras.

## Guion escena a escena (anclado a las frases de la voz)

Subtítulos v3 en y 290-420 (`subsY: 290`, cajas oscuras, la palabra que suena resaltada); título de escena (`ficha`)
en y 440-600; todo lo demás en y 600-1500. Fondo único: `fondo` color marino con `patron: "rejilla"`
(`editor4-piezas.js:29`) y la rejilla **en perspectiva** que avanza (nueva variante, ver piezas). Números de frase = los
de la locución de abajo.

| Frase | Título (y 440-600) | Qué se ve y cómo se mueve | Sonido |
|---|---|---|---|
| 1 | «Tu agente pregunta» | En el centro, un núcleo luminoso (el agente, sin cara: anillos que giran como el `orbe` del A1). De él sale el texto `calculate_vat · 1.210 € con IVA` en mono blanco con halo azul. Cámara baja hacia él (zoom 1 → 1,3). | `subida` |
| 2 | «Por dentro» | El texto se separa del núcleo y entra en una línea punteada que cruza la pantalla en diagonal (y 700 → 1300). | `zas` |
| 3 | «Tu clave de API» | Junto al paquete aparece la clave `nk_test_••••••••` (enmascarada, nunca una clave real); viajan juntos. | «tic» |
| 4-5 | «Solo su huella» | La clave llega a una puerta; se transforma letra a letra en una cadena hexadecimal (`3f9a…c71e`, inventada y rotulada «huella de ejemplo»). A la derecha, la misma huella en una «caja fuerte» (lista de huellas): las dos se iluminan al coincidir y la puerta se abre. | clic metálico (sintetizado) |
| 6 | «Eres tú» | El paquete cruza la puerta. | `impacto` suave |
| 7 | «Reglas fijas» | Nokfi aparece como bloque (logo) y **se despieza en tres capas flotando en 3D**, separadas 120 px, cada una con etiqueta y flecha a un lado (sin tocarse): «Tu clave y tu plan», «Cálculo sin IA», «Respuesta con nota». El paquete atraviesa las capas de arriba abajo; cada capa se enciende al paso. | tres «blip» |
| 8 | «1.210 € → base + IVA» | En la capa del cálculo, la cifra se parte: `1.210 €` → `1.000 €` (base) + `210 €` (IVA 21 %), con `1.210 ÷ 1,21` escrito un instante. Cifras grandes (≥ 90 px), una debajo de otra. | `impacto` en cada cifra |
| 9 | «Vuelve comprobada» | El paquete vuelve por la línea hasta el núcleo y se convierte en la ventana de la app (tarjeta con marco y margen, 860 px): grabación `iva` del Playground (`calculate_vat`, modo Prueba), lupa sobre `"vat_amount": 210`. | `zas` |
| 10 | «Antes de pagar» | El núcleo lanza otro paquete: `check_action · pagar 605 € · A-3`. Mismo viaje, más rápido (el espectador ya lo conoce). | `subida` corta |
| 11 | «Ya está pagada» | En la capa del medio, el paquete choca con un muro azul oscuro: tarjeta `verdict: block` y «Esta factura ya consta como pagada.» Temblor de cámara. | `impacto` grave |
| 12 | «Comprobante firmado» | Sale un comprobante (tarjeta tipo tique) con «firmado · Ed25519» y la fecha, y se apila en una columna de comprobantes. | «tic» |
| 13 | «La IA pregunta. Nokfi calcula.» | La cámara se aleja: se ve el viaje entero (núcleo, línea, puerta, capas, columna de comprobantes) con paquetes yendo y viniendo. | música sube |
| tras la voz | — | Cierre v3 (`pintaCierre`): marca, «nokfi.app», «Claves reales en Pro y Max · prueba en cualquier plan». | cierre |

## Grabaciones de la app

- `iva`: **ya grabada** en `salida/video/_biblio-hd/a1/iva.mp4` (Playground, `tax.vat`, prueba; marca `res`). Ojo:
  `editor4.mjs:45` busca en `_biblio-hd/<biblio>/<tema>/`; copiar o enlazar `a1/iva.*` a `_biblio-hd/a1/oscuro/`
  (o grabar en un lote nuevo con su carpeta `oscuro/`), sin tocar el piloto.
- No hace falta grabar `check_action` (no está en el Playground): su tarjeta se dibuja con el JSON del ejemplo de
  `docs/api.md` §13 bis.

## Piezas de montaje (editor4, `"piezas": "v3"`)

Existentes: `fondo` (marino + `rejilla`), `ficha` (títulos), `cifra`/`texto`, `app` (tarjeta con marco), `particulas`,
cierre y subtítulos v3. **Nuevas** (en `editor4-piezas2.js`, mismo estilo `PINTA.<tipo> = function (e, d, t)`):

1. `rejilla3d` (variante de `fondo`): suelo en perspectiva que avanza hacia la cámara y techo tenue, como `fondo()` de
   `a1-pagina.html:68-100`, pero en el marino de v3 y sin halo que tape textos.
2. `viaje`: `{ ruta: [[x,y],...], paquetes: [{ en, txt, vel, hasta }] }`: línea punteada animada (SVG `stroke-dashoffset`)
   y paquetes de texto mono con halo que la recorren; el paquete puede llevar un acompañante (`con: "nk_test_••••"`).
3. `huella`: `{ desde: "nk_test_••••••••", hacia: "3f9a…c71e", en, coincide }`: transformación letra a letra (el
   «descifrado» de `textos()` del A1) y la segunda copia que se ilumina al coincidir; puerta que se abre (dos hojas
   que se separan).
4. `despiece`: `{ capas: [{ etiqueta, lado }], abre, paso: [t1,t2,t3] }`: tres placas con perspectiva CSS
   (`rotateX(55deg)`), separadas en Z al abrir, etiquetas a izquierda y derecha alternas, unidas por flechas; cada placa
   se enciende cuando pasa el paquete. Materiales: cristal azul con borde claro y reflejo (`.brillo` del A1).
5. `muro`: placa que para el paquete con temblor y la tarjeta `verdict: block` (texto real del ejemplo).
6. `tique`: comprobante que sale y se apila.
- Antes de montar, `editor4.mjs --solapes` (regla 1 de MODELOS).

## Comprobaciones hechas en el código

- La clave no se guarda, solo su hash SHA-256: `backend/db/apikeys.js:4` (comentario: se muestra una vez y se guarda
  solo su huella), `:21` (`createHash('sha256')`), `:29` (`INSERT ... key_hash`), `:54` (se busca por `key_hash`).
  Por eso la locución dice «huella» y no «cifrada».
- Mismas claves para MCP y API: `docs/api.md` §13 («con la misma clave de API»); MCP en `backend/routes/mcp.js`.
- IVA sin IA, reglas fijas: `docs/api.md:693` («Herramientas sin IA»: `POST /tax/vat`); operación `tax.vat` del
  Playground con el ejemplo `{ amount: 1210, includes_vat: true }` en `frontend/src/utils/devSnippets.js:17`; la
  grabación `iva` muestra base 1000, `vat_rate` 21, `vat_amount` 210 y la nota «Cálculo orientativo».
- `check_action` responde `block` con `already_paid` («Esta factura ya consta como pagada.»):
  `backend/services/agents/check.js:62`; ejemplo con 605 € y `A-3` en `docs/api.md` §13 bis.
- Cada revisión deja comprobante firmado con Ed25519: `backend/services/agents/check.js:131` (`Ctl.record`),
  `backend/services/agents/control.js:40-43` (firma), `backend/services/agents/secret.js:36`.
- **Límite que se respeta en el texto:** `check_action` no ejecuta ni frena pagos (`check.js:3`, `docs/api.md`
  «Límites conocidos»): la voz dice «Nokfi le avisa», nunca «Nokfi bloquea el pago».
- Claves reales Pro y Max; `nk_test_` en todos: `docs/api.md` §10; `backend/routes/dev.js:180`.

## Texto para ElevenLabs (lo graba Mario)

Una línea = una frase (el montador las numera en este orden). Números escritos como se dicen.

```
¿Qué pasa cuando tu agente de IA le pregunta a Nokfi por tu IVA?
Vamos a verlo por dentro.
La pregunta sale con tu clave de API.
Nokfi no guarda tu clave.
Guarda solo su huella.
Si la huella coincide, eres tú.
Luego, el cálculo. Aquí no hay inteligencia artificial: son reglas fijas.
Mil doscientos diez euros con IVA. Base, mil. IVA, doscientos diez.
La cifra vuelve a tu agente, comprobada.
Y si después quiere pagar una factura, antes pregunta.
Nokfi le avisa: esa factura ya está pagada.
Y guarda un comprobante firmado de cada revisión.
La IA pregunta. Nokfi hace las cuentas.
```
