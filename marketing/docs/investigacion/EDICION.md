# Edición

> **Para qué lo usa el workflow:** Listón y catálogo de métodos de edición (ritmo, cámara, transiciones, tipografía, acabado) y diagnóstico de lo que falla. El paso «brief» y la revisión del workflow se miden contra esto.
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean archivos sueltos por ronda o por encargo.

## Índice

- Edición experta: por qué los vídeos «se ven regular» y cómo subir de nivel (2026-12-10)
- Tipografía: fuentes de la biblioteca y qué combinar en cada vídeo (2026-12-14)

## Edición experta: por qué los vídeos «se ven regular» y cómo subir de nivel (2026-12-10)

> Encargo de Mario: «se ven regular»; quiere una edición buena con muchos métodos, no solo lo de siempre. Este
> documento tiene tres partes: **diagnóstico** con pruebas medidas en los vídeos, **catálogo de métodos** y cómo se
> harían en nuestro motor, y **hoja de ruta** con las 10 mejoras de más impacto por esfuerzo. Las referencias nuevas
> están en [`biblioteca/referencias/videos/`](../../biblioteca/referencias/videos/README.md).
>
> Es diagnóstico y propuesta: no se ha tocado código ni ningún vídeo. Las reglas de §1 de [`FABRICA.md`](../FABRICA.md)
> siguen mandando (sin caras, manos ni imágenes generadas; colores y letra de Nokfi; subtítulos en la mitad superior;
> −14 a −16 LUFS).

### Cómo se ha medido

Vídeos vistos (las `entrega/video.mp4` del árbol principal): los 11 de `4-aprobados`, `033-un-solo-trabajo`, cuatro
A de `3-montados` (029, 030, 032 y 037) y dos de la serie 044-048 (044 y 046). De cada uno:

- **Hoja de fotogramas** a 1 por segundo, y fotogramas sueltos a tamaño real en momentos clave. Las transiciones se
  miran a 10 fotogramas por segundo.
- **Cortes**: `select='gt(scene,0.3)'` (cambio fuerte de imagen) y, para ver las transiciones suaves, la puntuación de
  escena de cada fotograma.
- **Quietud**: el porcentaje de fotogramas casi iguales al anterior (puntuación de escena < 0,002), más
  `freezedetect` (tramos de 1,5 s o más sin cambios).
- **Sonido**: `ebur128` (volumen integrado, rango dinámico LRA y pico).
- **Código**: `sin-voz.mjs`, `piezas/sin-voz/v4.js`, `con-voz.mjs` y las páginas de los montadores (curvas, captura, efectos y mezcla).

| Vídeo | Dura | Cortes (>0,3) | Fotogramas quietos | Tramos congelados ≥ 1,5 s | LUFS · LRA |
|---|---|---|---|---|---|
| 018-mcp-agente | 25,6 | 1 | 48 % | — | −13,7 · 2,0 |
| 019-mapa-agente | 28,8 | 1 | 45 % | — | −13,7 · 1,9 |
| 020-ia-lee-nokfi-comprueba | 12,8 | 0 | 63 % | — | −14,3 · 0,6 |
| 021-pausa-y-elige | 20,8 | 3 | 41 % | — | −16,0 · 1,0 |
| 022-viaje-del-dato | 45,4 | 0 | 47 % | — | −15,6 · 2,8 |
| 023-dos-torres | 34,2 | 0 | 45 % | — | −15,8 · 2,4 |
| 024-casi-4700 | 33,0 | 4 | 52 % | — | −15,9 · 2,4 |
| 025-el-iva-una-vez | 11,9 | 3 | 69 % | — | −16,0 · 4,8 |
| 026-facturas-mil | 41,3 | 4 | 42 % | — | −15,8 · 1,9 |
| 027-uno-de-febrero | 30,5 | 1 | 57 % | — | −15,8 · 2,5 |
| 028-te-la-pago | 33,6 | 3 | 45 % | — | −15,8 · 2,4 |
| 033-un-solo-trabajo | 44,4 | **0** | 68 % | — | −14,0 · 9,5 |
| 029-que-la-haga-el-pedido | 14,4 | 0 | 75 % | 7,9-10,2 s | −14,1 · 1,4 |
| 030-cinco-cifras | 22,0 | 0 | **82 %** | 0,9-2,4 · 5,6-7,1 · 16,4-18,9 s | −14,5 · 1,4 |
| 032-que-te-avise | 18,0 | 0 | **88 %** | 0-2,4 · 2,7-4,4 · 13,5-15,0 s | −14,1 · 0,9 |
| 037-antes-de-pagar | 25,6 | 2 | 51 % | — | −14,0 · 0,6 |
| 044-quien-se-ha-comido | 44,4 | 4 | 47 % | — | −15,7 · 3,1 |
| 046-asi-muere-una-factura | 26,8 | 4 | 38 % | — | −15,5 · 2,7 |

Para comparar: un anuncio corto profesional cambia de plano cada **1-2 s** (15-40 cortes en 30 s), casi nunca deja un
fotograma igual al anterior y su mezcla respira (silencio antes del golpe, música que sube y baja).

---

### 1 · Diagnóstico: por qué se ven «regular»

Ordenado de más grave a menos. Cada punto lleva vídeo y segundo.

#### 1.1 Ritmo: casi no hay cortes y los planos duran todos lo mismo

- **Cortes casi a cero.** 033 no tiene ni un corte en 44 s. 020, 029, 030, 032, 022 y 023 tampoco. 018 y 019, uno. Todo
  se encadena con fundidos, deslizamientos o desenfoques. El ojo nota que no pasa nada aunque algo se mueva.
- **Planos de duración fija, como un metrónomo.** En 018 y 019 hay un cambio de escena exactamente cada 3,2 s (3,2 · 6,4
  · 9,6 · 12,8…), en 037 cada 4,0 s y en 033 cada 4,09 s (8 tiempos de música). Un anuncio bueno alterna planos de
  0,4 s y de 2,5 s: la variación es lo que da ritmo.
- **Huecos vacíos entre escenas.** En 033, cada cambio de escena se desenfoca hasta dejar la pantalla **vacía ~0,3 s**
  (13,6-13,9 s: el portátil se va, fondo azul solo, luego llega el móvil). Pasa 7 veces. Cada hueco frena el vídeo.
- **Tramos congelados.** 032 está quieto el 88 % de los fotogramas (0-2,4 s, 2,7-4,4 s y 13,5-15 s sin cambios).
  030 está quieto el 82 % (16,4-18,9 s). 029 está congelado de 7,9 a 10,2 s. La regla «algo cambia cada 1,5 s» no
  se cumple en estos tres.

#### 1.2 Jerarquía de texto: dos textos dicen lo mismo y nada manda

- **Subtítulo y titular repiten las mismas palabras a la vez.** En 044 (0-3 s) el subtítulo dice «¿Quién se ha» y,
  justo debajo, el titular «¿Quién se ha comido 210 €?». Igual en 046 (0-1 s: «Así muere una» / «Así muere una
  factura») y en 026 (2-3 s: «¿Cuánto es tuyo» / «¿Cuánto es tuyo?»). El ojo no sabe qué leer primero.
- **Cifra que no cuadra con la voz.** En 026, a los 22,5 s, el subtítulo dice «Te quedan 850,» mientras la tarjeta
  grande, que aún está contando, enseña «852 €». Es un instante, pero se ve.
- **Todo a un tamaño parecido.** Los titulares de 033 van a 84 px (`piezas/sin-voz/v4.js`, `.qt`). Subtítulos, titulares y
  rótulos quedan en 60-84 px, y ninguno manda. Los anuncios de referencia trabajan con **tres niveles**: palabra
  clave enorme (160-240 px), frase (70-90 px) y apoyo (30-40 px). Y casi nunca enseñan más de uno a la vez. Se ve en
  Artinals ([ficha](../../biblioteca/referencias/videos/yt-artinals-palabra-que-cambia/ficha.md)) y en Qityol
  ([ficha](../../biblioteca/referencias/videos/yt-qityol-movil-3d/ficha.md)).

#### 1.3 Ganchos: el primer fotograma no engancha

- **Texto cifrado en el fotograma 0.** 018 arranca con «Tu agente de IA ya mira tus cu1*/*_» (0 s) y 021 con «PAUSA EL
  VÍDEO y monta tu agen!*_+» (0 s). El efecto de descifrar deja el gancho ilegible justo cuando se decide si seguir.
  Además se repite en cada escena (018: 3, 6, 19 y 22 s; 019: 3, 6, 19 y 22 s), y lo que llama la atención una vez
  aburre a la quinta.
- **Gancho sin cifra ni objeto.** 033 (0 s) solo dice «Un autónomo presenta» en una línea pequeña: el «10» llega al
  segundo 3. En 029 (0 s), «Pedido n.º 37» va a ~40 px sobre blanco vacío. En 030 (0-2 s), un móvil negro cortado
  por arriba.

#### 1.4 Composición: el contenido es pequeño y medio lienzo queda vacío

- **Objetos pequeños y aire de sobra.** La zona segura de TikTok deja libre una ventana de **896 × 1306 px** (130
  arriba, 484 abajo, 140 a la derecha). En 044 (12 s) las tres cartas acaban en y≈1215, y entre ahí y el borde de
  la ventana (1436) solo hay rayos. En 028 (5 s) los personajes miden ~400 px de alto en un lienzo de 1920. 018 y 033 sí llenan la ventana a lo
  alto, pero con letra de app diminuta (punto siguiente). En los anuncios de referencia, el objeto protagonista ocupa
  el 60-80 % del ancho y se acerca hasta llenar la pantalla.
- **La app no se lee.** En 033 (12,5 s), el portátil enseña la grabación de escritorio (1920×1200) reducida a unos
  1000 px de ancho: el texto de la app queda a **6-9 px**, imposible de leer en un móvil. Solo se lee la tarjeta que
  salta. Encima es tema oscuro sobre fondo azul noche: gris sobre negro. AccountGo, que hace lo mismo
  ([ficha](../../biblioteca/referencias/videos/yt-accountgo-contabilidad/ficha.md)), pone la interfaz **clara, a todo el ancho**, y marca
  la fila de la que habla.
- **Recortes mal ajustados (lo que vio Mario).** En 033, a los 20,5 s, «Base / IVA / Total» toca los bordes del
  recuadro y «Huella C0» queda cortada a la derecha. El recuadro de la derecha llega a x≈1025, bajo la columna de
  botones de TikTok (de x=940 hacia la derecha, desde la mitad de la pantalla hacia abajo).

#### 1.5 Sonido: pitidos de sintetizador, la misma canción y una mezcla plana

- **Efectos sintetizados.** Todos los efectos se generan con ondas y ruido: en `sin-voz.mjs`, `blip: sine=f=1480`,
  `ping: sine=f=1975`, `pop` con un barrido de seno; en `con-voz.mjs`, `pop: sine=f=920` y `campana: sine=f=1318`.
  Suenan a pitido de electrodoméstico, no a interfaz ni a objeto. No hay foley (papel, clic real, tarjeta que se
  posa) ni whooshes grabados.
- **La misma canción en más de la mitad.** De 31 guiones, **17 usan `bit-shift.mp3`** y 6 `chill-lofi-theme.mp3`.
  Quien ve dos vídeos seguidos oye el mismo anuncio.
- **Mezcla sin dinámica.** El LRA, el rango entre lo flojo y lo fuerte, es de 0,6 LU en 020 y 037, 0,9 en 032 y 1-2
  en el resto de A. Todo suena al mismo volumen todo el rato. No hay silencio antes del golpe, ni riser antes del
  revelado, ni música que se abra. La excepción es 033 (LRA 9,5): el gancho a −23 LUFS se abre con la marca, y es de
  lo mejor del vídeo.
- **Música bajo la voz a volumen fijo.** En `con-voz.mjs`, la música va a 0,085 todo el vídeo, sin bajar cuando habla
  la voz ni subir en las pausas (sin ducking).
- **Anotado, no tocado:** la rama sin estilo de `sin-voz.mjs` (A1-A10) normaliza con un `loudnorm` de una pasada, que es
  dinámico. Choca con la lección V3 de OFICIO («una sola ganancia fija»). El estilo «anuncio» ya usa ganancia fija.

#### 1.6 Movimiento: sin desenfoque real y siempre la misma curva

- **Cada fotograma es un instante congelado.** `sin-voz.mjs` y `con-voz.mjs` hacen una captura por fotograma en `n/30`. Un
  objeto rápido salta de sitio a sitio, sin estela. `piezas/sin-voz/v4.js` lo imita con `filter: blur()`, que desenfoca
  igual en todas direcciones, así que en vez de movimiento parece niebla (033, 13,4-14,2 s).
- **Una sola personalidad de movimiento.** `ease` (smoothstep, simétrica) y `muelle` (rebote de ~11 %) en
  `piezas/con-voz/pagina.html`. Todo entra igual en todos los vídeos. Los profesionales usan una salida exponencial para las
  entradas (`cubic-bezier(0.16, 1, 0.3, 1)`), aceleración para las salidas y un rebote de 5-8 % solo en lo que
  importa.
- **Cámara casi quieta.** El estilo «anuncio» tiene `camara` (acercamiento lento de 0 a 0,08). con-voz.mjs hace un
  acercamiento por plano. No hay empujes rápidos a un detalle, barridos ni cambios de foco. Cuesta sentir que hay
  alguien dirigiendo la mirada.

#### 1.7 Acabado y variedad: todos llevan el mismo «uniforme»

- **Mismo fondo y mismo cierre.** Fondo de rayos (sunburst) azul en 026, 044, 046 y los cierres de 024, 027,
  028, 023. El cierre es el mismo en todos: logo, frase en dos líneas y botón «nokfi.app» (026 40 s, 027 29 s,
  028 32 s, 044 43 s, 046 25 s, 023 32 s). Se nota plantilla.
- **Misma maqueta en los que llevan voz.** Arriba, píldora de subtítulo con la palabra en azul; debajo, caja de
  titular; en medio, un objeto; detrás, rayos. Pasa en 024, 026, 044 y 046. Ya lo avisaba la lección I1 de
  OFICIO, y la composición sigue igual.
- **Sin gradación común.** Grano al 7 % solo en `piezas/sin-voz/v4.js` y `piezas/con-voz/v6.js`. Sin viñeteado ni bloom en el
  resto: los negros y los azules planos parecen de presentación.
- **Anotado:** 025 (aprobado) usa fondo rojo a pantalla completa de 6 a 9 s; la regla de colores de §1 no lo admite
  (no se toca: lo aprobó Mario).

#### 1.8 Nitidez y compresión

- **La grabación se encoge y luego se amplía.** 033 graba la app a 1920×1200, la reduce dentro del portátil y luego
  amplía un trozo para la tarjeta que salta. La tarjeta sale blanda (20,5 s, «1.000,00 €»). Sería mejor grabar el
  trozo a escala 2-3 o rehacer la cifra en HTML, nítida.
- **Captura en JPEG al 95 %.** Los fotogramas intermedios se guardan en JPEG (`captureScreenshot` jpeg 95), que
  ensucia los bordes finos de texto azul sobre oscuro. TikTok vuelve a comprimir encima: el texto de unos 25 px (el
  rótulo «Datos de ejemplo · modo prueba» de 018 y 019, en letra de código fina) es lo primero que se pierde.
- **Bien:** 30 fps, CRF 16 y `gradfun` contra las bandas. La compresión final no es el problema.

#### Lo que ya está bien (no tocar)

Colores y tipografía coherentes. Subtítulos con la palabra que suena marcada. Ideas visuales con gracia (la factura
mordida de 044, la factura en la prensa de 046, la cuenta que se tacha). La música apagada que se abre en 033. Las
cifras con su rótulo de alcance. Nada de eso hay que quitarlo: lo que falta es **montaje** (ritmo, jerarquía,
cámara, sonido) por encima de buenas piezas.

---

### 2 · Catálogo de métodos de edición experta

Formato de cada método: **qué es** · **cuándo sí / cuándo no** · **en nuestro motor** (páginas HTML que se pintan
con `pinta(t)` en Playwright con reloj virtual, captura por fotograma y ffmpeg) · **¿existe ya?** · **coste**
(bajo = horas, medio = 1-2 días, alto = más) · **impacto** (en lo que se ve como «profesional»).

#### Texto

**T1 · Tipografía cinética con jerarquía.** Tres niveles de texto: palabra clave enorme, frase y apoyo. Entran por
orden, uno cada vez.
- Cuándo sí: ganchos, cifras y cierres. Cuándo no: frases de más de 8 palabras.
- En el motor: una pieza `jerarquia` con `{clave, frase, apoyo}`. La clave va a 180-240 px con `letter-spacing`
  negativo y entra por escala 1,25 → 1 con salida exponencial en 0,25 s.
- Ya existe a medias: «ASÍ.» de 033 y el 029 tipográfico. Coste bajo. Impacto alto.

**T2 · Revelado con máscara.** El texto sube desde detrás de una línea invisible (`overflow: hidden` +
`translateY(100%→0)`), palabra a palabra, cada 40-60 ms.
- Cuándo sí: titulares. Cuándo no: subtítulos (distraen de la voz).
- En el motor: envolver cada palabra en un contenedor recortado.
- Hoy entran palabras con desenfoque (033), no con máscara. Coste bajo. Impacto medio.

**T3 · Cambio de palabra (word swap).** La frase se queda y solo cambia una palabra («the most *dynamic* / *flexible*
/ *adaptive*»).
- Cuándo sí: listas de ventajas y antes/después («dos trabajos → uno»). Cuándo no: más de 4 cambios seguidos.
- En el motor: una pieza con `palabras: [..]` y tiempos. La saliente sube y se desenfoca; la entrante sube desde
  abajo. El ancho de la línea se anima para que el resto no salte.
- Existe la escena `dos` (tachón) de 033. Coste bajo. Impacto medio-alto (ref.
  [Artinals](../../biblioteca/referencias/videos/yt-artinals-palabra-que-cambia/ficha.md)).

**T4 · Texto que reacciona a la voz.** La palabra enfatizada crece un 8-12 % o cambia de peso justo cuando suena.
- Cuándo sí: con voz. Cuándo no: en todas las palabras.
- En el motor: con-voz.mjs ya tiene el tiempo de cada palabra; basta un `enfasis: ["210", "dos"]` en el guion.
- Existe a medias (resaltado del subtítulo). Coste bajo. Impacto medio.

**T5 · Contador que rueda (odómetro).** Los dígitos giran como un cuentakilómetros en vez de cambiar de golpe, y se
paran con un pequeño rebote.
- Cuándo sí: cifras de dinero y plazos. Cuándo no: si la voz dice la cifra antes de que pare (026, 22,5 s).
- En el motor: columna de 0-9 por dígito con `translateY` y salida exponencial; el último dígito para el último.
- Existe `cuenta` (cambia de golpe). Coste bajo. Impacto medio.

#### Cámara y espacio

**C1 · Cámara virtual con inercia.** Un contenedor «mundo» con `transform` (posición, escala y giro) movido por una
curva de muelle amortiguado (sin rebote o con un 5 %). Empuja hacia el detalle en 0,4-0,6 s y se para con suavidad.
- Cuándo sí: guiar la mirada por la app. Cuándo no: más de un empuje cada 1,5 s (marea).
- En el motor: `camara: [{en, x, y, zoom}]` por escena, interpolando con un muelle crítico sobre el tiempo virtual
  (determinista, sin estado).
- Existe a medias (`camara` lenta en `piezas/sin-voz/v4.js`; un acercamiento por plano en con-voz.mjs). Coste medio. Impacto alto.

**C2 · Punch-in.** Zoom de golpe (1 → 1,15-1,25 en 2-3 fotogramas) justo en el golpe de la palabra o del pulso.
- Cuándo sí: cifras y «no». Cuándo no: más de 2-3 por vídeo.
- En el motor: es T2 del catálogo de tensión (`piezas/con-voz/v6.js`); sacarlo a todas las piezas.
- Existe solo en los G. Coste bajo. Impacto medio.

**C3 · Parallax 2.5D.** Tres capas a distinta profundidad (fondo, UI y tarjeta) con `perspective` y `translateZ`; al
mover la cámara se desplazan a distinta velocidad.
- Cuándo sí: planos de producto. Cuándo no: texto que hay que leer en movimiento.
- En el motor: el contenedor ya tiene `perspective` (033, 030); falta mover la cámara en x/y y no solo acercar.
- Existe a medias. Coste medio. Impacto alto (ref.
  [Sber](../../biblioteca/referencias/videos/yt-sber-tarjetas-de-cristal/ficha.md),
  [interfaz cinemática](../../biblioteca/referencias/videos/yt-interfaz-cinematica/ficha.md)).

**C4 · UI despiezada (exploded view).** La pantalla se separa en sus capas (cabecera, tarjeta, cifra), que se abren
en abanico en 3D y vuelven a juntarse.
- Cuándo sí: explicar «qué hay dentro». Cuándo no: más de una vez por vídeo.
- En el motor: cada capa es un recorte por bordes de componente (o HTML reconstruido) en un plano 3D con
  `rotateY(-25°)` y `translateZ` escalonado.
- Lo más cercano son los «saltos» de 033. Coste medio. Impacto alto (ref. Sber, Finéa).

**C5 · Rack focus / profundidad de campo.** Al entrar el primer plano, el fondo se desenfoca (4-8 px) y baja de
brillo; al irse, vuelve.
- Cuándo sí: tarjeta delante de la app. Cuándo no: con texto del fondo que hay que leer.
- En el motor: `filter: blur()` y `brightness()` sobre la capa de fondo, ligado a la entrada de la tarjeta.
- Existe a medias (033 desenfoca el montón detrás de «ASÍ.»). Coste bajo. Impacto medio.

#### Transiciones

**X1 · Corte seco al pulso.** Cambio de plano en un fotograma, cuadrado con un tiempo de la música o con el inicio
de una palabra.
- Cuándo sí: casi siempre (es lo normal en un anuncio). Cuándo no: entre bloques de distinto tono.
- En el motor: escenas sin entrada ni salida (`entra: "nada"`, `sale: "nada"`) y tiempos al pulso (`sin-voz.mjs` ya
  calcula el pulso; con-voz.mjs tiene las anclas de voz).
- Existe la opción, casi no se usa. Coste bajo. Impacto alto.

**X2 · Match cut / elemento compartido.** Un objeto del plano A se convierte en el del plano B (la cifra del titular
vuela y se vuelve la tarjeta; el botón crece y es la siguiente pantalla).
- Cuándo sí: unir dos escenas que hablan de lo mismo. Cuándo no: si los objetos no se parecen.
- En el motor: técnica FLIP. Se miden las cajas de inicio y final (como ya se hace con `crop`) y se interpola
  posición, tamaño y radio de esquina con salida exponencial en 0,35-0,5 s.
- No existe. Coste medio. Impacto alto (ref.
  [móvil de cristal](../../biblioteca/referencias/videos/yt-movil-de-cristal/ficha.md): del móvil al mapa a pantalla completa).

**X3 · Whip pan / transición de movimiento.** El plano saliente se va muy rápido hacia un lado y el entrante llega
desde el otro con la misma velocidad, con desenfoque de movimiento en la dirección del barrido.
- Cuándo sí: cambio de tema con energía. Cuándo no: más de 2-3 por vídeo.
- En el motor: `translateX` de ±1200 px en 6-8 fotogramas con aceleración y frenada, más desenfoque direccional
  (necesita M1) y un whoosh grabado.
- No existe (hay un «barrido» de color en con-voz.mjs). Coste bajo con M1. Impacto medio-alto.

**X4 · Speed ramp.** Un movimiento que va rápido, frena casi a cero en el momento clave y vuelve a acelerar.
- Cuándo sí: caída de una tarjeta y móvil que gira. Cuándo no: en todo.
- En el motor: una curva de tiempo `t' = f(t)` aplicada a la escena (por ejemplo, exponencial de entrada y salida
  con meseta); es trivial con reloj virtual.
- No existe. Coste bajo. Impacto medio (ref. [Qityol](../../biblioteca/referencias/videos/yt-qityol-movil-3d/ficha.md)).

**X5 · Morph de formas.** Una forma pasa a otra (círculo → tarjeta → botón).
- Cuándo sí: transiciones de marca y cierres. Cuándo no: con UI real (mejor X2).
- En el motor: `clip-path` y `border-radius` interpolados o SVG con el mismo número de puntos.
- No existe. Coste medio. Impacto medio.

#### Interfaz

**U1 · UI grande y reconstruida.** No se enseña la pantalla entera reducida: la parte que demuestra la promesa,
ampliada o rehecha en HTML con la letra de Nokfi, nítida y a 30-40 px.
- Cuándo sí: siempre que la app sea prueba. Cuándo no: si la regla del plan pide «la app real tal cual» (entonces,
  U2).
- En el motor: grabar a `deviceScaleFactor` 2-3 solo la zona (Playwright `clip`), o pintar la tarjeta en HTML con
  las cifras de la réplica.
- Existe en A12 y los A dibujados. Coste medio. Impacto alto (ref. AccountGo,
  [Shping](../../biblioteca/referencias/videos/yt-shping-recompensas/ficha.md)).

**U2 · Foco, lupa y anotación.** Se oscurece todo menos la fila de la que se habla (foco), se amplía con una lupa, y
un círculo o subrayado se dibuja a mano.
- Cuándo sí: tablas y pantallas densas. Cuándo no: con más de una anotación a la vez.
- En el motor: máscara con `radial-gradient` o rectángulo redondeado sobre la grabación, y SVG con
  `stroke-dashoffset` para el trazo.
- Existe a medias (lupa de `piezas/sin-voz/pagina.html`, `foco` de `piezas/con-voz/v4.js` y `v6.js`, `tacha` con `rect`). Coste bajo. Impacto alto.

**U3 · Cursor y clic guiados.** Un cursor algo más grande que el real, en arcos suaves, llega un poco antes del clic;
el clic hunde el botón y suelta una onda.
- Cuándo sí: «así se hace» en 2-3 pasos. Cuándo no: para enseñar resultados (mejor el resultado directo).
- En el motor: el cursor se pinta encima, con trayectoria Bézier; el clic se sincroniza con la marca de la
  grabación.
- Existe un cursor básico en con-voz.mjs. Coste bajo. Impacto medio.

**U4 · Build-on escalonado.** Los elementos de la UI aparecen en orden de lectura, 50-100 ms uno tras otro, con una
pequeña subida y fundido.
- Cuándo sí: tarjetas y listas. Cuándo no: más de 8 elementos.
- En el motor: `retardo = i × 0,07` en la pieza.
- Existe en varias piezas (checks de `piezas/sin-voz/v3.js`). Coste bajo. Impacto medio.

**U5 · Pantalla dividida.** Antes y después, o mal y bien, a la vez, con una línea que se dibuja.
- Cuándo sí: comparaciones. Cuándo no: textos largos a cada lado.
- Ya existe (034 mal/bien y T19 diagonal de 051). Coste bajo. Impacto medio.

#### Acabado

**A1 · Desenfoque de movimiento real.** Cada fotograma es la media de 8-16 subfotogramas dentro de un obturador de
180° (medio fotograma, centrado en el instante).
- Cuándo sí: todo lo que se mueve deprisa. Cuándo no: es inútil en fotogramas quietos (se salta: 1 muestra).
- En el motor: con reloj virtual es exacto: `pinta(t + k/(N·60))` para k = 0…N−1, captura en PNG y media en
  ffmpeg (`tmix=frames=N` y luego `select` de 1 de cada N) o en Node. Se mide la diferencia entre la primera y la
  última muestra para usar N = 1 si no hay movimiento.
- Es la técnica de Remotion, HyperFrames y otros motores HTML.
- No existe. Coste medio (render ×2-4 en planos movidos). Impacto alto: es lo que separa «animación web» de «anuncio».

**A2 · Gradación y look.** Curva de contraste suave, negros levantados un punto, azules algo más fríos en las
sombras y bloom en los brillos.
- Cuándo sí: en todos, con 3-4 looks fijos que se rotan. Cuándo no: si cambia los azules de marca (se comprueba con
  el cuentagotas).
- En el motor: filtro final de ffmpeg (`curves`, `colorbalance`, `lut3d` con un .cube propio y gratuito) o una capa
  CSS de bloom (copia desenfocada en `screen`).
- No existe. Coste bajo. Impacto medio.

**A3 · Grano y viñeteado.** Grano fino al 4-7 % (también evita bandas al comprimir) y viñeta suave del 10-15 %.
- Cuándo sí: fondos lisos y oscuros. Cuándo no: sobre letra pequeña.
- En el motor: `textura grano.png` (ya está) y `radial-gradient` encima, en todas las piezas.
- Existe en `piezas/con-voz/v4.js` y `v6.js`. Coste bajo. Impacto bajo-medio.

**A4 · Brillo que barre.** Una franja de luz cruza una tarjeta o un botón (el «cristal»).
- Cuándo sí: cierres y tarjetas protagonistas. Cuándo no: en todo.
- Ya existe (destello de `marca` y botón de `cta` en `piezas/sin-voz/v4.js`). Coste bajo. Impacto bajo.

**A5 · Render nítido.** `deviceScaleFactor` 2 y reducción con Lanczos (bordes finos sin dientes), capturas en PNG y
`unsharp` leve antes de codificar.
- Cuándo sí: texto pequeño y líneas finas. Cuándo no: si el tiempo de render manda (×2-3).
- En el motor: opción `--nitido` en los montadores.
- No existe. Coste bajo-medio. Impacto medio.

#### Sonido

**S1 · Efectos reales en capas.** Cada movimiento lleva su sonido grabado: whoosh en los barridos, clic real en la
UI, papel en las facturas, impacto grave más chasquido agudo en los golpes. Se usan capas de frecuencias distintas y
el punto fuerte cae en el fotograma exacto.
- Cuándo sí: siempre. Cuándo no: dos clics brillantes en el mismo fotograma.
- En el motor: carpeta `biblioteca/sfx/` (hecho: banco de 136 efectos) con muestras CC0 o libres de derechos, y el mismo mecanismo de `fx` de
  `sin-voz.mjs` y `con-voz.mjs` (hoy `aevalsrc`) leyendo WAV.
- Fuentes gratis con uso comercial: [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) (100
  sonidos de interfaz, CC0) y el [Sonniss GDC Bundle](https://gdc.sonniss.com/) (miles de efectos, sin atribución,
  uso comercial). Se apunta cada uno en `licencias.md`.
- No existe (todo sintetizado). Coste bajo. **Impacto alto.**

**S2 · Riser → golpe, y silencio antes del golpe.** Una subida de 1-2 s que acaba justo en el revelado. Un riser
por vídeo. Antes del golpe, 0,2-0,4 s de silencio o la música filtrada.
- Cuándo sí: el revelado de la regla o de la marca. Cuándo no: en cada escena.
- En el motor: `silencios` y `subida` ya existen en sin-voz.mjs; llevarlos a con-voz.mjs y usar un riser grabado.
- Existe a medias. Coste bajo. Impacto medio-alto.

**S3 · Ducking.** La música baja 6-9 dB cuando habla la voz y sube en las pausas y el cierre.
- Cuándo sí: todos los vídeos con voz. Cuándo no: sin voz.
- En el motor: `sidechaincompress` de ffmpeg con la voz como control, o una curva de volumen calculada con
  `tiempos.json`.
- No existe (volumen fijo 0,085). Coste bajo. Impacto medio.

**S4 · Golpes al pulso.** Los cortes y las entradas importantes caen en tiempos de la música; los efectos menores,
en contratiempos.
- Cuándo sí: los A y los anuncios. Con voz, la voz manda y la música se recorta para que un tiempo fuerte caiga en
  la frase clave.
- En el motor: `sin-voz.mjs` ya coloca por pulso. En con-voz.mjs: guardar el BPM y el primer tiempo de cada pista (se mide una
  vez) y ofrecer el ancla `"pulso:N"`.
- Existe en sin-voz.mjs. Coste bajo. Impacto medio.

**S5 · J y L cuts.** El sonido del plano siguiente empieza 4-8 fotogramas antes del corte (J), o el del anterior se
queda un poco (L).
- Cuándo sí: cortes secos (X1). Cuándo no: cortes sobre una palabra.
- En el motor: adelantar el `fx` de la escena unos fotogramas respecto a su `ini`.
- No existe. Coste bajo. Impacto medio.

**S6 · Biblioteca de música más ancha y rotación.** 8-10 pistas con licencia, con la regla de que una pista no se
repite en tres vídeos seguidos.
- En el motor: es solo el guion, más una comprobación en el revisor.
- Existe: 72 pistas en `biblioteca/musica/indice.json` (6 aprobadas, 60 revisadas y 6 candidatas por escuchar), y `control.mjs`
  avisa si una se repite en los tres vídeos anteriores. Coste bajo. Impacto medio.

#### Composición y control

**K1 · Zonas seguras de TikTok, comprobadas.** Una capa de prueba con la ventana segura de vídeo orgánico (130 px
arriba, 484 abajo, 140 a la derecha y 44 a la izquierda), más la columna de botones (x > 940 desde y ≈ 840).
- En el motor: `--zonas` en `--foto` pinta la plantilla encima, y el revisor avisa si un texto la pisa.
- Existe a medias (`--solapes` y la franja 290-420). Coste bajo. Impacto medio.

**K2 · Medidor de ritmo y quietud.** Tras montar, ffmpeg cuenta los cortes por minuto, el porcentaje de fotogramas
quietos y los tramos congelados de más de 1,2 s, y los escribe en el informe con avisos.
- En el motor: los mismos filtros de este documento (`scene`, `freezedetect`) al final de `sin-voz.mjs` y `con-voz.mjs`.
- No existe. Coste bajo. Impacto alto (hace cumplir 1.1 sin mirar).

**K3 · Ocupación del lienzo.** Porcentaje de la ventana segura con contenido (no fondo), medido en las fotos de
prueba: aviso por debajo del 45 %.
- En el motor: comparar cada foto con un fotograma de «solo fondo».
- No existe. Coste bajo-medio. Impacto medio.

---

### 3 · Hoja de ruta: 10 mejoras por impacto/esfuerzo

Orden de ejecución. **(M)** = motor (render, audio, acabado); **(D)** = diseño o composición. Ninguna pide caras,
manos ni imágenes generadas, ni cambia colores o tipografía, y todas mantienen subtítulos arriba y −14/−16 LUFS.

| # | Tipo | Mejora | Esfuerzo | Impacto | Métodos |
|---|---|---|---|---|---|
| 1 | D | **Jerarquía y gancho**: un solo texto a la vez (el subtítulo no repite el titular), palabra clave a 180-240 px, gancho con cifra u objeto legible en el fotograma 0, sin texto cifrado en los títulos | bajo | alto | T1, T2, T4 |
| 2 | M | **Sonido de verdad** (hecho: `biblioteca/sfx/`): Kenney (CC0) y Sonniss GDC; cambiar los `aevalsrc` por muestras en capas (whoosh + impacto + clic) | bajo | alto | S1 |
| 3 | D | **Ritmo**: cortes secos al pulso o a la palabra, planos de duración variable (0,5-3 s), sin huecos vacíos entre escenas, y un match cut por vídeo | bajo-medio | alto | X1, X2, S5 |
| 4 | M | **Medidores automáticos**: cortes por minuto, fotogramas quietos, tramos congelados, zona segura de TikTok y ocupación del lienzo en el informe del montaje | bajo | medio-alto | K1, K2, K3 |
| 5 | D | **App grande y legible** (arregla lo que pidió Mario en 033): zona grabada a escala 2-3 o rehecha en HTML, recortes por bordes de componente, foco + lupa + trazo en la cifra, UI clara o con contraste sobre el fondo | medio | alto | U1, U2, C4 |
| 6 | M | **Mezcla con vida**: ducking con `sidechaincompress`, un riser → golpe por vídeo, silencio antes del golpe y anclas al pulso en con-voz.mjs; de paso, quitar el `loudnorm` dinámico de A1-A10 (lección V3) | bajo | medio | S2, S3, S4 |
| 7 | M | **Desenfoque de movimiento real** por submuestreo (8-16 muestras, obturador de 180°, PNG, solo en fotogramas con movimiento) | medio | medio-alto | A1, X3 |
| 8 | D | **Cámara y profundidad**: cámara virtual con muelle crítico (empujes de 0,4-0,6 s al detalle), parallax de 3 capas, rack focus al entrar la tarjeta | medio | medio-alto | C1, C2, C3, C5 |
| 9 | M | **Render nítido y look**: `deviceScaleFactor` 2 con Lanczos, PNG intermedio, 3-4 looks de gradación (curvas + viñeta + grano + bloom) que se rotan | bajo-medio | medio | A2, A3, A5 |
| 10 | D | **Variedad real**: retirar los rayos como fondo por defecto, 4 cierres distintos, 8-10 pistas con rotación (ninguna en 3 seguidos), y velocidad variable en las entradas | bajo | medio | S6, X4, X5 |

Separado por tipo:
- **Motor (M): 2, 4, 6, 7 y 9.** Se hacen una vez y mejoran todos los vídeos. Cada cambio de pieza pasa la
  comparación PSNR de FABRICA §7 contra un aprobado.
- **Diseño (D): 1, 3, 5, 8 y 10.** Se aplican guion a guion y se apuntan en OFICIO 04 como reglas nuevas
  («un texto a la vez», «ningún hueco vacío», «app a ≥ 30 px»).

Primer banco de pruebas propuesto: **033** (réplica de anuncio, la más cerca de su referencia), con las mejoras 1, 2,
3 y 5, comparada lado a lado con la versión actual antes de tocar el resto.

---

### Fuentes consultadas (2026-12-10)

- Zonas seguras de TikTok (130/484/140/44 orgánico; plantilla oficial de anuncios 240/660/120):
  [filmscribe.ai](https://filmscribe.ai/en/tools/tiktok-safe-zone),
  [cadenus.io](https://cadenus.io/resources/blog/tiktok-safe-zone/).
- Técnicas de UI motion (zoom al detalle, foco, parallax, build-ons de 0,05-0,1 s, cursor, match cuts, movimientos de
  0,3-0,6 s): [videly.io](https://videly.io/blog/motion-graphics-examples),
  [hatchstudios.com](https://hatchstudios.com/best-practices-for-creating-engaging-saas-product-videos/).
- Curvas (salida exponencial `cubic-bezier(0.16, 1, 0.3, 1)`, rebote del 5-8 %, por qué lo lineal abarata):
  [aidxn.com](https://aidxn.com/engineering/animation-easing-curves-design-engineering-2026/),
  [khair.ink](https://khair.ink/writing/easing-curves-motion-design-278/).
- Diseño de sonido (capas por frecuencia, un riser por vídeo, whoosh en el paso, no apilar clics):
  [soundmorph.com](https://soundmorph.com/blogs/news/best-whoosh-sound-effects-for-film-trailers-and-ui-a-designer-s-guide),
  [motioncircles.com](https://motioncircles.com/knowledge/sound-design-in-motion-graphics-why-it-matters-and-how-to-start/).
- Desenfoque de movimiento por submuestreo en motores HTML (obturador de 180°, 8-16 muestras, PNG, media en coma
  flotante): [dev.to](https://dev.to/vladtarrow/motion-graphics-an-editor-cant-do-render-them-with-headless-edge-place-them-as-clips-1b21),
  [HyperFrames PR #4008](https://github.com/heygen-com/hyperframes/pull/4008).
- Efectos gratis con uso comercial: [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) (CC0),
  [Sonniss GDC](https://gdc.sonniss.com/) (licencia en sonniss.com/gdc-bundle-license).

---

## Tipografía: fuentes de la biblioteca y qué combinar en cada vídeo (2026-12-14)

> Encargo: ampliar la biblioteca con familias modernas para titulares, cifras, subtítulos, rótulos cinemáticos y
> código. Hay 32 familias nuevas en `biblioteca/fuentes/<familia>/`. El índice
> [`biblioteca/fuentes/indice.json`](../../biblioteca/fuentes/indice.json) dice para qué sirve cada una, sus pesos y
> ejes, si tiene cifras tabulares y su licencia (más en [`licencias.md`](../licencias.md), «Fuentes»). Los archivos no
> van en git: en un PC nuevo, copiar `biblioteca/fuentes/` del anterior.

### Reglas

- **Jakarta sigue siendo la principal.** Los subtítulos, el cierre y la marca van siempre en Plus Jakarta Sans. Una
  familia nueva entra para un papel (titular o palabra clave, cifra protagonista o rótulo cinemático) y solo si el brief
  del vídeo la elige.
- **Jakarta y una familia nueva.** Una tercera, solo si cumple una función: la mono del código o la manuscrita de las
  anotaciones. Nunca dos display juntas.
- **Cifras que cambian** (contadores, el odómetro de T5): una familia con `cifras_tabulares: true` en el índice y
  `font-variant-numeric: tabular-nums`, o los dígitos bailan; Jakarta 800 también vale. Anton, Oswald, Big Shoulders,
  Clash Display, Cabinet Grotesk y General Sans no tienen cifras tabulares: solo para cifras fijas.
- **Tamaños** de OFICIO 04: código ≥ 27 px y rótulos ≥ 30 px. Los pesos finos (menos de 300) y las serif de alto
  contraste (DM Serif Display, Instrument Serif), solo desde unos 90 px: TikTok vuelve a comprimir y los trazos finos se
  pierden.
- **Mirar en `--foto`** la «ñ», las tildes, el «€», los «¿¡» y el «n.º». A Satoshi le faltan «º» y «ª», y el navegador
  los pone con otra letra. Bebas Neue solo tiene mayúsculas.
- Los titulares grandes llevan `letter-spacing` negativo (−1 % a −3 %); los rótulos en mayúsculas, al revés (+5 % a
  +15 %).

### Qué combinar en cada tipo de vídeo

| Tipo | Combinación | Para qué |
|---|---|---|
| **Explicativo con voz** | Jakarta sola: 800 en titulares, 600 en subtítulos | lo normal; ya funciona |
| | Jakarta + Manrope 800 con `tabular-nums` | la estrella es una cifra o una cuenta |
| | Jakarta + Bricolage Grotesque 800 (opsz 96) | gancho y palabra clave con más carácter |
| | + Caveat 700 o Shantell Sans · + JetBrains Mono | anotar la app · enseñar código |
| **Anuncio** | Clash Display 600 + Jakarta | palabra clave enorme y elegante, a 160-240 px |
| | Cabinet Grotesk 800 o Unbounded 700 + Jakarta | golpes de texto más contundentes |
| | Sofia Sans Extra Condensed 800 + Jakarta | la protagonista es una cifra que cuenta |
| | Satoshi 900 + Jakarta | aire premium (sin «n.º» ni «1.º») |
| **Cinemático** | Instrument Serif cursiva + Jakarta 600 en mayúsculas espaciadas | rótulos de película, interfaz de cristal |
| | Fraunces 300-400 (opsz 144) + Jakarta | más cálido y editorial |
| | Bebas Neue o Big Shoulders, muy espaciadas, + Jakarta | estilo tráiler; con Geist Mono si sale código |

### Cómo se carga una fuente en el montador

Los montadores pintan páginas HTML en Chromium y leen las fuentes con `@font-face` desde `biblioteca/fuentes/` (rutas
`file://`). Antes del primer fotograma solo esperan a Jakarta: una fuente que se usa por primera vez a mitad del vídeo
saldría con otra letra en sus primeros fotogramas. Por eso la página la carga antes de pintar.

**Vídeo a medida** (`escena.html`, métodos «prompt» e «idea»). `sin-voz.mjs` no cambia nada dentro de la página, pero le
pasa la carpeta en `DATA.fuentes` (`file://…/marketing/biblioteca/fuentes`):

```html
<script>
const F = DATA.fuentes;
const css = document.createElement('style');
css.textContent = `
  @font-face { font-family: 'Clash Display'; src: url('${F}/clash-display/ClashDisplay-Variable.ttf'); font-weight: 200 700; }
  @font-face { font-family: 'Sofia Sans Extra Condensed'; src: url('${F}/sofia-sans-extra-condensed/SofiaSansExtraCondensed-Variable.ttf'); font-weight: 1 1000; }`;
document.head.append(css);
// Carga antes del primer fotograma; si un nombre no casa con ningún @font-face, falla en vez de pintar con otra letra.
const fuentes = Promise.all(["600 200px 'Clash Display'", "800 160px 'Sofia Sans Extra Condensed'"]
  .map((f) => document.fonts.load(f).then((c) => { if (!c.length) throw new Error(`sin @font-face: ${f}`); })));

window.pinta = async (t) => {
  await fuentes;
  // … font: 600 200px 'Clash Display' · cifras: font: 800 160px 'Sofia Sans Extra Condensed'; font-variant-numeric: tabular-nums
};
</script>
```

Probado el 2026-12-14 con `sin-voz.mjs --borrador --foto` en una página de prueba: Clash Display, Sofia Sans Extra
Condensed con `tabular-nums`, Instrument Serif cursiva, Mona Sans al 75 % y al 125 % de ancho, Bricolage Grotesque con
opsz 96 y 12, JetBrains Mono, Caveat, Inter y Satoshi salen con su letra. En Satoshi, el «º» de «n.º» sale de otra
fuente.

**Piezas** (`piezas/sin-voz/pagina.html` y `piezas/con-voz/pagina.html`). El montador cambia `FUENTES` por la ruta de la
carpeta, así que la fuente se declara junto a las de Jakarta:

```css
@font-face { font-family: 'Clash Display'; src: url('FUENTES/clash-display/ClashDisplay-Variable.ttf'); font-weight: 200 700; }
```

Y se carga antes de pintar, como arriba: `sin-voz.mjs` solo precarga Jakarta, y el `document.fonts.ready` de
`con-voz.mjs` no baja una fuente que aún no se ha usado. Tocar una pieza obliga a la comparación PSNR de FABRICA §7.

**Detalles**
- Un `@font-face` por archivo. La cursiva va aparte, con su `-VariableItalic.ttf` y `font-style: italic`. Chromium saca
  del archivo los pesos y anchos que tiene; el rango en `@font-face` (como en el ejemplo) es opcional, pero deja claro qué
  hay.
- Ejes: el peso va con `font-weight` y el ancho (wdth), con `font-stretch` en %. El tamaño óptico (opsz) lo pone solo el
  navegador según el tamaño en px: por eso Inter es Inter Display desde 32 px y Big Shoulders es Display desde 72 px
  (`font-optical-sizing: none` lo quita). Los demás ejes (SOFT, WONK, BNCE, INFM, SPAC) van con
  `font-variation-settings: 'SOFT' 100`. Todos son números y se pueden animar en `pinta(t)`.
- Cifras de ancho fijo: `font-variant-numeric: tabular-nums`, en las que tienen `cifras_tabulares: true`.
- En SVG funciona igual: `<text font-family="Clash Display" font-weight="600">`.

Miradas y no elegidas, porque su papel ya está cubierto o se leen peor en vídeo: DM Sans (sin cifras tabulares en Google
Fonts), Bodoni Moda y Gloock (trazos demasiado finos para un vídeo comprimido), Young Serif, League Gothic, Barlow
Condensed, Antonio, Kalam, Caveat Brush, Martian Mono, Figtree, Epilogue y Funnel Display.

### Fuentes consultadas (2026-12-14)

- Repositorio oficial de Google Fonts, [github.com/google/fonts](https://github.com/google/fonts): el `METADATA.pb`
  (licencia, archivos y ejes) y el `OFL.txt` de cada familia.
- Texto oficial de la [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/).
- Fontshare: la ficha de cada familia en su API pública (`api.fontshare.com/v2/fonts/slug/<familia>`, licencia
  `itf_ffl`) y la [ITF Free Font License 2.0](https://www.fontshare.com/licenses/itf-ffl).
- Medido en cada archivo con fontTools (caracteres, cifras tabulares y ejes) y con `fc-scan`.
