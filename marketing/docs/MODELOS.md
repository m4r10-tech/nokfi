

# Modelos de vídeo ganadores de Nokfi

> Aquí va **cada modelo de vídeo que Mario aprueba como bueno**: de dónde sale (vídeos virales reales que se
> analizaron), su receta completa y el vídeo de referencia. Un vídeo nuevo parte siempre de un modelo de esta lista.
> Los modelos se investigan a partir de vídeos virales parecidos, se replican con un piloto y solo entran aquí cuando
> Mario los aprueba. Deben ser **distintos entre sí** en estructura y estilo, no solo en colores.
>
> Contexto: los pilotos 024-043 (la app a pantalla completa con voz) se rechazaron el 2026-12-01 por «aburridos e
> iguales que los de antes» (lección I9 en [`OFICIO.md`](OFICIO.md)). Los formatos
> F1-F10 de [`OFICIO.md`](OFICIO.md) siguen valiendo como **estructura del guion**;
> el modelo decide **cómo se ve y cómo se mueve**.

| # | Modelo | Estado | Vídeo de referencia | Montador |
|---|---|---|---|---|
| M1 | Explicador animado con mascota | ✅ v3 aprobado el 2026-12-03 | `videos/4-aprobados/026-facturas-mil-cuanto-es-tuyo/entrega/` | `con-voz.mjs` · guion `videos/4-aprobados/026-facturas-mil-cuanto-es-tuyo/guion.json` |
| M2 | Historia dibujada a mano | ✅ v3 aprobado el 2026-12-03 | `videos/4-aprobados/028-te-la-pago-esta-semana/entrega/` | `con-voz.mjs` · guion `videos/4-aprobados/028-te-la-pago-esta-semana/guion.json` |
| M3 | Noticia con datos | ✅ v3 aprobado el 2026-12-03 (es **el que menos gusta** de los cinco: usarlo menos) | `videos/4-aprobados/025-el-iva-una-vez-al-año/entrega/` | `con-voz.mjs` · guion `videos/4-aprobados/025-el-iva-una-vez-al-año/guion.json` |
| M4 | La pantalla del móvil | ✅ v3 aprobado el 2026-12-03 | `videos/4-aprobados/027-uno-de-febrero/entrega/` | `con-voz.mjs` · guion `videos/4-aprobados/027-uno-de-febrero/guion.json` |
| M5 | Dinero visualizado | ✅ v3 aprobado el 2026-12-03 | `videos/4-aprobados/024-casi-4700-si-acabara-hoy/entrega/` | `con-voz.mjs` · guion `videos/4-aprobados/024-casi-4700-si-acabara-hoy/guion.json` |
| S1 | Escena con truco (familia sintaxio) | planes aprobados, esperan la voz de Mario | [`060-iva-incluido/plan.md`](../videos/2-preparados/060-iva-incluido/plan.md) | `con-voz.mjs` (piezas de M2 + `piezas/con-voz/v4.js`) |
| S2 | Reto: comenta antes de mirar | planes aprobados, esperan la voz | [`066-fecha-de-pago/plan.md`](../videos/2-preparados/066-fecha-de-pago/plan.md), [`067-sin-nif-400/plan.md`](../videos/2-preparados/067-sin-nif-400/plan.md) | `con-voz.mjs` |
| V1, V2 | Técnico con voz (viaje del dato, dos torres) | ✅ ⭐ favorito | `videos/4-aprobados/022-viaje-del-dato/entrega/`, `023-dos-torres/` | `con-voz.mjs` (`piezas/con-voz/v3.js`) |
| A1-A4 | Sin voz (futurista, mapa, bucle, reto) | ✅ aprobados el 2026-12-05 | `videos/4-aprobados/018…021` | `sin-voz.mjs` + `piezas/sin-voz/v1.js` |
| A5-A9 | Sin voz (mal/bien, examen, cuadrícula, inspección, calculadora) | montados, pendientes de Mario | `videos/3-montados/034…038` | `sin-voz.mjs` + `piezas/sin-voz/v2.js` |
| A10 | Serie cerrada «API en 30 s» | plan 049, sin montar | — | `sin-voz.mjs` + `piezas/sin-voz/v2.js` |
| A11-A14 | Sin voz con estilos nuevos (tipográfico, móvil 3D, ilustración plana, mapa de luz) | montados el 2026-12-08, pendientes de Mario | `videos/3-montados/029…032` | `sin-voz.mjs` + `piezas/sin-voz/v3.js` |
| G1-G3 | El dueño al límite | planes aprobados (lote 12), esperan la voz de Mario | [`050-ciento-veinte-facturas/plan.md`](../videos/2-preparados/050-ciento-veinte-facturas/plan.md) | `con-voz.mjs` (`piezas/con-voz/v6.js`) |
| AN1 | Réplica de anuncio de producto (titular cinético, portátil y móvil con la app, tarjetas que saltan en 3D, «DOS → UN SOLO», botón) | montado el 2026-12-10 sin voz, pendiente de Mario y del lote 13 | [`033-un-solo-trabajo/plan.md`](../videos/3-montados/033-un-solo-trabajo/plan.md) | `sin-voz.mjs` + `piezas/sin-voz/v4.js` (`"estilo": "anuncio"`) |

## Reglas comunes a todos los modelos (Mario, 2026-12-02)

1. **Nada se superpone**: ni texto sobre texto, ni texto sobre cifras, ni rótulos sobre la mascota o los objetos.
   Se comprueba con el revisor automático (`con-voz.mjs --solapes`) antes de montar.
2. **Texto legible y estructurado**: contraste alto siempre; nunca un texto del mismo color que lo que tiene detrás.
3. **Colores de Nokfi**: blanco, tonos de azul, gris y negro. Nada de fondos amarillos, rojos, verdes o morados.
4. **Texturas realistas** y volúmenes completos (que no falten caras a los objetos).
5. **Animación cuidada** de los muñecos, más efectos y más cambios en pantalla para mantener la atención.
6. **Subtítulos** con contraste, en la mitad superior.
7. **Temas variados e interesantes de Nokfi** (Mario, 2026-12-03, tras ver todos los vídeos): no solo impuestos y cobros; también
   API, MCP, conexión con agentes, etc. Ver «Temas pendientes de contar».

> Desde los v3 (2026-12-02) los cinco modelos usan `piezas/con-voz/v1.js` (`"piezas": "v3"`) y los guiones salen de `herramientas/generar-v3.py`.
> **Los v3 están aprobados** (Mario, 2026-12-03: «todos están increíbles… los has perfeccionado»). Donde una ficha de abajo describa
> colores, subtítulos amarillos o billetes verdes de los v2, **manda el v3** y las reglas comunes.
>
> Procedencia, para no engañarnos: M1 y M3 salen de Shorts verticales (los de M3 duran 92 y 164 s); M2, del primer
> minuto de un vídeo horizontal de 10 minutos; M5, de dos vídeos horizontales de 463 k y 302 k; M4 no tiene referencia
> viral detrás. Todo se miró en YouTube, no en TikTok.

---

## M1 · Explicador animado con mascota

### De dónde sale (vídeos reales, analizados fotograma a fotograma el 2026-12-01)

| Referencia | Visualizaciones | Qué se tomó |
|---|---|---|
| Zack D. Films, «What If Humans Had Hummingbird Hearts» (YouTube Shorts `ob4_mDwWkM0`) | 33 M | Una imagen nueva por frase (cada 1-2 s); gancho en el primer segundo |
| Kurzgesagt, «The Deadly Power of a Coin-Sized Black Hole» (`n2sn4kkkGQM`) | 20 M | Mascota que reacciona; ilustración plana; etiquetas con cada dato; un color de fondo por escena; partículas |
| Two Cents (PBS), «What is Cash Stuffing?» (`AZ1JyNPMPuI`) | 1,9 M | Grabaciones en tarjetas inclinadas con margen y el presentador delante; emojis animados |

Las guías de edición para retener son blogs de herramientas, no estudios: algo cambia cada 1-4 s y abusar de los
golpes los convierte en ruido. No hay estudio público sobre dónde poner los subtítulos: la mitad superior es norma de
Mario.

### Estructura
- Gancho en 1-2 s con un objeto y una cifra (la factura que cae y «1.000 €» estampado encima) y la pregunta.
- Una idea por frase; cada frase tiene **su** imagen. Escena nueva (fondo nuevo) cada 2-4 s.
- La prueba en la app hacia el final, una vez (o 2-3 como mucho), y cierre con marca.

### Imagen
- **Mascota** abajo a la izquierda durante todo el vídeo: silueta de avatar (cabeza en círculo, cuerpo en parábola),
  blanca con contorno oscuro grueso, ojos y boca, brazos, insignia de Nokfi en el pecho. Cambia de gesto con cada
  idea: `hola`, `explica`, `senala`, `piensa` (?), `sorpresa` (!), `celebra` (salta, brillos), `triste`/`susto`
  (sudor), `duda`, `ok`. Dibujada en SVG por el montador: no es una persona ni una imagen generada.
- **Centro (y 520-1000)**: icono dibujado (factura, moneda, billete, banco, Hacienda, maletín, empresa, hucha,
  calendario, avión de papel, check…), cifra que cuenta o texto cinético con contorno. Lo secundario, **abajo a la
  derecha** (x 520-1040, y 1050-1450).
- **Fondos lisos** en la gama Nokfi, uno por escena (azul Nokfi, marino, azul claro, gris, blanco; en los v2 había
  amarillo, coral, verde y morado, ya no), con patrón
  suave en movimiento (rayos, puntos, rayas) y transición en **círculo** o **barrido**.
- **La app solo en tarjeta con marco blanco y margen**, inclinada 2°, con la mascota delante señalándola.
- **Subtítulos en la mitad superior** (franja 290-420). En v3 (`piezas/con-voz/v1.js`, `subsV3`): 70 px, en una caja marino
  casi opaca; la palabra que suena, blanca sobre una píldora azul `#2F7FE0`, y las que faltan, en gris azulado. (En los
  v2 eran 80 px blancos con contorno negro y la palabra activa en amarillo.)

### Movimiento y sonido
- Golpe de zoom en cada cifra clave; temblor en los sustos; deriva lenta siempre (nunca quieto).
- Iconos que caen con rebote, vuelan en arco de un sitio a otro (la moneda que se va a Hacienda) y flotan.
- Monedas y confeti que saltan en las cifras buenas.
- Un efecto por entrada (caída, vuelo, brillo, golpe, «boing» de la mascota), música a 11 %, voz a −15 LUFS.

## M2 · Historia dibujada a mano

Aprobado por Mario el 2026-12-02 (v2) y en v3 el 2026-12-03. Vídeo de referencia: `videos/4-aprobados/028-te-la-pago-esta-semana/entrega/`.


- **Referencia**: The Paint Explainer (vídeos de 5-9 M de visualizaciones, p. ej. «Scariest Urban Legends That Turned
  Out to Be True», `hDYQlhSQKsw`), analizado fotograma a fotograma el 2026-12-02: fondo blanco con suelo gris,
  monigotes de palo con caras expresivas que **cuentan una historia**, flechas y círculos rojos a mano, palabras
  tachadas y corregidas, bocadillos, fotos recortadas pegadas encima.
- **En qué se diferencia de M1**: no hay mascota ni fondos de color; es una **escena con personajes** (tú, el
  cliente) y humor de dibujo (los dedos cruzados a la espalda), estética «hecha con el ratón», letra manuscrita
  (Patrick Hand, OFL) y trazos que se dibujan solos y tiemblan un poco.
- **La app**: una vez, como foto pegada, con notas rojas («¿quién?», «¿cuánto?», «¿desde cuándo?») y flechas.
- **Subtítulos**: los mismos de M1 (mitad superior, blancos con contorno).
- Montador: `con-voz.mjs` (tipos `palito`, `trazo`, `nota`, `bocadillo`, `dibujo`); guion
  `videos/4-aprobados/028-te-la-pago-esta-semana/guion.json`.

- **Estructura**: una situación que todos reconocen (el cliente que «te la paga esta semana») contada como
  escena con 2 personajes; el chiste visual en el primer segundo; la app como prueba en el centro; la escena vuelve al
  final para cerrar el círculo.

## M3 · Noticia con datos

Referencia: `videos/4-aprobados/025-el-iva-una-vez-al-año/entrega/` (piloto v2: `…-v2/`).

- **Referencias** (analizadas el 2026-12-02): The Economist, «India's surprising baby bust» (YouTube Shorts
  `uEyDuIKEkNY`, 2,9 M): gráficos de línea que se dibujan solos sobre fondo de color, la fuente citada en cada
  gráfico, titulares con letra de periódico. The Wall Street Journal, «How Twinkies Became a $5 Billion Problem»
  (`QOiWrD5ZIW4`, 3,1 M): tarjeta con el titular del periódico, cifras enormes con su etiqueta («Shelf life of 65
  days»), los vídeos dentro de marcos sobre fondo oscuro.
- **En qué se diferencia de M1 y M2**: sin personajes; estética de periodismo de datos: letra de periódico (Playfair
  Display, OFL), raya roja sobre el titular, cifras grandes con **fuente** debajo, gráficos (línea de los 12 meses con
  marcas que se tachan, barra que se parte en cuartos y cuyos trozos vuelan a su mes), documento real (BOE) y la app
  en un marco sobrio. Fondos planos que alternan crema, negro, azul tinta, amarillo y rojo.
- **Subtítulos**: arriba, en cajas negras con letra blanca (`estiloSubs: "caja"`).
- **Para**: noticias y normas (BOE, AEAT), cifras públicas, «qué cambia en 2027».
- Montador: `con-voz.mjs` (tipos `titular`, `dato`, `meses`, `reparto`); guion
  `videos/4-aprobados/025-el-iva-una-vez-al-año/guion.json`.

## M4 · La pantalla del móvil

Referencia: `videos/4-aprobados/027-uno-de-febrero/entrega/` (piloto v2: `…-v2/`).

- **Idea**: el vídeo se cuenta a través de un móvil dibujado (genérico, sin marca): pantalla de bloqueo con la fecha
  que cambia (sábado 30 de enero → lunes 1 de febrero → «hoy»), notificaciones que se apilan con vibración y sonido,
  y al «desbloquear», la grabación real de Nokfi dentro de la pantalla (la app con margen, de forma natural).
- **Referencias**: los anuncios contados con la interfaz del móvil (p. ej. «Focus Mode | an iPhone 14 Concept Spot»,
  `Lo05lA4R9SI`, 916 k), que es imagen real en horizontal; de ahí solo se toma la idea de narrar con la pantalla. Las
  guías de formatos sin cara citan las capturas y avisos del móvil como recurso habitual, sin cifras verificables.
- **Cuidado**: las notificaciones solo dicen lo que es verdad (los plazos de la AEAT; Nokfi avisa por correo antes de
  cada plazo, sin cifras en el correo).
- Montador: `con-voz.mjs` (tipo `movil`: `estados`, `notis`, `vibra`); guion `videos/4-aprobados/027-uno-de-febrero/guion.json`.

## M5 · Dinero visualizado

Referencia: `videos/4-aprobados/024-casi-4700-si-acabara-hoy/entrega/` (piloto v2: `…-v2/`).

- **Referencias** (analizadas el 2026-12-02): «How much is 1 billion dollars in 1 dollar bills» (`EMjAfOQeiCA`, 463 k) y
  «How Much Space Would a Trillion One-Dollar Bills Take Up» (`WBxWdD9YKdY`, 302 k): el dinero hecho objeto (un
  billete que se multiplica en pilas y palés, comparaciones de tamaño) sobre un fondo de estudio liso.
- **En qué se diferencia**: sin personajes ni gráficos planos; **3D sencillo** (pilas de billetes sobre una mesa en
  perspectiva, cámara que se acerca a cada pila), la cifra se ve como volumen: 4.669 € = 47 billetes de 100 € que se
  reparten en IVA (303) y renta (130), una pila «apartado» y una pila **fantasma** en rojo con lo que falta.
- **Billetes inventados**: rectángulo verde con «100 € · EJEMPLO»; no reproducen el diseño de ningún billete real.
- **La app**: una vez, en tarjeta con marco, con facturas que vuelan dentro («lo calcula con las facturas apuntadas»).
- Montador: `con-voz.mjs` (tipo `mesa` con `pilas`: `cambios`, `mueve`, `cae`, `etiquetas`, `fantasma`); guion
  `videos/4-aprobados/024-casi-4700-si-acabara-hoy/guion.json`.

## S1 · Escena con truco y S2 · Reto (familia sintaxio, 2026-12-05)

Nacen del estudio de sintaxio.es (ver «Cómo lo hace sintaxio.es» más abajo, puntos 1-8 de «Cómo lo aplicamos», que son su
receta). Se montan con `con-voz.mjs` y las piezas de M2 (`palito`, `bocadillo`, `trazo`, `nota`, `tacha`, `marco`) más
las de `piezas/con-voz/v4.js` ([`FABRICA.md`](FABRICA.md)). Fondo blanco con suelo gris;
acentos en azul Nokfi, tachas en gris oscuro (nada de rojo).

- **Estructura (22-25 s):** gancho (0-3) · error que comete casi todo el mundo (3-8) · **regla de una línea** (8-15) ·
  ejemplo con la cuenta en pantalla (15-18) · Nokfi en un marco, 2-2,5 s (18-21) · llamada social (21-25). El cierre
  vuelve a la escena del principio.
- **S1 · Escena con truco**: personaje con nombre y oficio («MARTA · diseñadora»). Variantes: «Todos tenemos ese…»
  (062, 063, 058), «Este es X: antes y después» (065, 059), «¿Por qué X nunca…?» (064). Plan modelo:
  [`060-iva-incluido/plan.md`](../videos/2-preparados/060-iva-incluido/plan.md).
- **S2 · Reto «comenta antes de mirar»**: la pregunta, una pausa con cuenta atrás y la respuesta
  ([`066-fecha-de-pago/plan.md`](../videos/2-preparados/066-fecha-de-pago/plan.md), [`067-sin-nif-400/plan.md`](../videos/2-preparados/067-sin-nif-400/plan.md)).
  El plan [`068-tres-formas-de-meter-una-factura/plan.md`](../videos/2-preparados/068-tres-formas-de-meter-una-factura/plan.md) usa el nombre «S2 · Tres formas por turnos», que es otra
  mecánica: **pendiente de que Mario decida** si es una variante de S2 o un S3.
- **Estado:** planes aprobados (lotes 09, 10 y 11); esperan la voz de Mario. Ninguno montado todavía.

---

# Candidatos (aún no aprobados)

> Formatos investigados por subagentes (Mario, 2026-12-03). **No son ganadores** hasta que Mario ve un piloto montado y lo
> aprueba. Se miraron en hojas de imágenes pequeñas de YouTube (≈1 por segundo), **sin sonido**; lo marcado «supuesto»
> no está comprobado. Ninguna referencia trata de facturación. Visitas consultadas el 2026-12-03.

| # | Candidato | Referencias (youtube.com/shorts/…) | Dificultad |
|---|---|---|---|
| A1 | «Automatización futurista» (idea de Mario, sin voz) | ✅ aprobado 2026-12-05 (`018-mcp-agente`) | muy alta |
| J1 | «Encuéntrala entre 1.000» | `1p0vl1iUS_I` (1,45 M, español), `p-sIRVFrKAo` (1,31 M, español) | baja-media |
| J2 | «¿Llega o no llega?» | `xDZodOvOlqM` (3,66 M), `P8JeOWi89kY` (1,36 M), `d7QBr7JgD88` (1,96 M); canales de 2-4 k suscriptores | media |
| J3 | «Lo probamos todo» | `kBye-EaFyXY` (253,7 M), `dMDbSWRWRgw` (129,2 M), `tc0XUUTagzc` (82,2 M) | media-alta |
| P1 | «El caso por pistas» | `Lfcu0jmH6Nk` (6,94 M, 2026), `wjZrbkXmLpI` (1,55 M, 2026), `WBEDiqO6Xmk` (0,71 M, 2026); contenido infantil | media |
| P2 | «El chat con giro» | `vH8gkWOpvvA` (2,31 M, 2024), `w6pXwZ3mjUY` (1,34 M, 2024) | baja-media |
| P3 | «Causa arriba, consecuencia abajo» | `MVbBEtKNzGA` (12,5 M, 2026), `au6ixEF7ztw` (65,2 M, 2026, español), `8Dzp5oAb5WI` (100,1 M, 2026) | media-baja |
| D1 | «La cadena de montaje» | `uiLAXLyBwlY` (13,1 M, 2026), `pIyqJblEqbo` (7,6 M, 2026); son 3D con personajes ajenos: solo la mecánica | media-alta |
| D2 | «Novato contra experto» | `OtQhRzSWnL4` (11,6 M, 2025), `n0Ds_oA7KYE` (4,2 M, 2024); cada canal acertó una sola vez | baja |
| D3 | «Encuentra el fallo» | `vxB0q7v9-7k` (648 k, canal de 551 suscriptores), `gmvLwZc-0Qo` (536 k, canal de 1,5 k), 2026 | baja |

- **P1**: un objeto grande se queda sin trozos («¿quién se ha comido 210 €?») → 3 sospechosos (objetos) → pista con lupa →
  descartar con X y cuenta atrás → solución sobre el 70 % → «próximo caso». Ejemplo: cobras 1.000 € con IVA incluido; el
  IVA es 173,55 € (1.000 − 1.000 ÷ 1,21), no 210 €: la culpa es del cálculo. Rótulo «caso inventado · cifras de ejemplo».
- **P2**: conversación inventada y rotulada, sin copiar WhatsApp; cada mensaje es el subtítulo; salto de tiempo y giro.
  Abajo, un bucle propio en movimiento. Riesgo: se parece al tema de M2 y a la interfaz de M4.
- **P3**: chiste en bucle de 5-8 s: arriba «Lo apunto luego»; abajo, un cajón que se llena de tiques y revienta. Los
  originales usan clips ajenos: que funcione con objetos propios es un supuesto.
- **D1**: una factura avanza por una cinta; cada máquina la estropea (sin fecha, datos mal, «ya te la pago»); la cinta
  va al revés, se arregla y sale «COBRADA». Plano fijo, una estación cada 2-3 s, final que empalma con el principio.
- **D2**: la misma tarea hecha dos veces: copiando la factura anterior (con su fecha vieja) y bien. Contador de clics
  (contar los reales). La app, 3-4 s como mucho.
- **D3**: tres rondas de cuatro facturas con una mal (suma, número repetido, cantidad × precio), barra de tiempo y «¿cuántas
  has visto?». No afirmar que Nokfi detecta el fallo sin comprobarlo.
- **J1**: multitud de facturas en pantalla y «1.000 facturas · 1 sin cobrar» → zoom y contador de segundos → falsa pista
  (5-8 s) → pista (≈9-14 s) → todo se oscurece y un foco la señala (≈15 s) → «¿en qué segundo la viste?». Retiene por el
  reto personal (supuesto). Cuidado: la buena debe verse en un móvil y el revisor de solapes hay que adaptarlo.
- **J2**: bola que recorre una espiral hasta la meta («20 de abril»), con intentos: aparta 0 € y cae, 210 € y cae a un
  paso, 410 € y llega. Final que empalma con el principio. El sonido es probablemente clave y no se oyó. Antes de
  grabar: comprobar las cifras y poner los supuestos en pantalla. Nada de personajes ni canciones de marca.
- **J3**: cada 3 s una solución distinta (caja, clip, libreta, hoja de cálculo, Nokfi) sujeta un montón de papeles ante un
  ventilador y recibe nota sobre 10; la buena, al final. El original es 3D vistoso: en 2D puede perder mucho.
- **Lote 7** (044 P1, 045 J1, 046 D1, 047 D3, 048 P2): montado el 2026-12-03 con `piezas/con-voz/v2.js`, pendiente del
  visto bueno de Mario.
- **Descartado o en reserva**: «elige A o B» (`UTI0PrB6u2U`, 2,1 M) solo sin porcentajes inventados; tier list, barra de
  vida y píxel fiscal, sin pruebas sólidas.

## A1 · Automatización futurista (idea de Mario, 2026-12-03)

Propuesta de Mario («me parece muy bueno»); piloto montado el 2026-12-05, aún sin vídeos de referencia.

**Lo que pide Mario**
- **Sin voz ni locución:** solo música y efectos de sonido. Es una excepción a la regla de poner siempre voz, solo para este modelo.
- **Textos claros y breves** en pantalla.
- **Tema:** automatizaciones, agentes e IA.
- **Aspecto muy futurista.**
- **Música electrónica viral en TikTok.**
- **Grabaciones de la app** que van apareciendo, con las ventanas en movimiento y los apartados que se resaltan. La app tiene aquí más presencia que en M1-M5.
- **Edición muy compleja:** solo vale si queda muy bueno. Mejor tardar más que entregar algo sencillo.

**Propuesta para el piloto (sin aprobar)**
- Cortes y movimientos al ritmo de la música. Al no haber voz, los tiempos salen del ritmo y no de las frases.
- Ventanas con profundidad: giran, se apilan, se acercan y se separan; el apartado importante sale de la ventana y se amplía.
- Luz, reflejos y líneas que conectan ventanas, en los colores de Nokfi (azul, blanco, gris y negro).
- Se mantienen las reglas comunes: nada superpuesto, textos arriba y con contraste, sin caras, manos ni imágenes generadas.
- Mostrar solo funciones que existen de verdad (nodo n8n, MCP, API, chat con IA, lectura de facturas).

**Piloto `018-mcp-agente` — ✅ APROBADO por Mario el 2026-12-05 («los vídeos son increíbles»)**
- Tema: «Tu agente de IA ya mira tus cuentas» (MCP). 25,6 s, 8 escenas de 3,2 s (4 tiempos a 75 BPM): gancho con el núcleo
  del agente cargando → «drop» en el 3,2 → `mcp.json` → 31 herramientas en 6 zonas → IVA, 130 y plazos ejecutados en el Playground
  (modo prueba) con el dato clave ampliado → «La IA pregunta. Nokfi calcula.» → cierre con logo y «Claves reales en Pro y Max».
- Montador propio: [`sin-voz.mjs`](../fabrica/montar/sin-voz.mjs) + `piezas/sin-voz/pagina.html`; guion
  `videos/4-aprobados/018-mcp-agente/guion.json`; grabaciones `biblioteca/grabaciones/desarrolladores/grabacion.json` (espacio de desarrolladores, 30 fps).
- **Música:** Bit Shift (Pixabay, ya en [`licencias.md`](licencias.md)) desde el 73,55 s, para que el «drop»
  caiga en el 3,2. Se entregan dos versiones: `video.mp4` (con música) y `video-sin-musica.mp4` (solo efectos), por si se
  sube con un sonido de la biblioteca de TikTok. Si la cuenta es de empresa, solo vale la biblioteca comercial
  ([`PUBLICAR.md`](PUBLICAR.md)).

## A2 · El mapa que se recorre y A3 · Micro-demo en bucle (equipo de subagentes, 2026-12-05)

Propuestos por el investigador, aprobados por el revisor y montados por el montador ([`FABRICA.md`](FABRICA.md)).
✅ **APROBADOS por Mario el 2026-12-05** junto con el A1 («los vídeos son increíbles»). Los dos sin voz, con el montador del A1 (`sin-voz.mjs` + `piezas/sin-voz/v1.js`).
- **A2** `videos/4-aprobados/019-mapa-agente/entrega/` (28,8 s; referencia `youtube.com/shorts/z0BHjqFYwWg`, 466 k): el mapa de las 31
  herramientas del MCP, ilegible al principio a propósito; la cámara recorre cada zona con su respuesta real (modo prueba)
  y vuelve al mapa entero.
- **A3** `videos/4-aprobados/020-ia-lee-nokfi-comprueba/entrega/` (12,8 s, en bucle, tema claro; referencia
  `youtube.com/shorts/y0DMsRT2U1U`, 397 k): tres facturas «Leyendo…» → «La IA lee. Nokfi comprueba.» con las comprobaciones.

### Pilotos del 2026-12-05 (aprobados, favoritos ⭐)
- **V1** `videos/4-aprobados/022-viaje-del-dato/entrega/` (45,4 s, con voz del lote 08, toma 3): el viaje de una pregunta del agente
  por la API (clave, reglas fijas sin IA, 1.210 € ÷ 1,21, `check_action`). Piezas de `piezas/con-voz/v3.js`.
- **V2** `videos/4-aprobados/023-dos-torres/entrega/` (34,2 s, con voz del lote 08): «POV: tu agente de IA lleva tus cuentas»; torre
  sin revisar que se cae frente a la torre con Nokfi y permiso del dueño.
- **A4** `videos/4-aprobados/021-pausa-y-elige/entrega/` (20,8 s, sin voz): reto «pausa el vídeo y monta tu agente» (área, nivel,
  máximo por acción) con llamada a comentar.

## A5-A10 · Sin voz (2026-12-06)

Propuestos por el investigador (fichas de 034-038 y 049) y aprobados por el revisor. Montador: `sin-voz.mjs` con las escenas de
`piezas/sin-voz/v2.js`. Montados el 2026-12-06 y **pendientes del visto bueno de Mario** (`videos/`); notas de montaje
en la sección «Montaje» del `plan.md` de cada vídeo.

| # | Modelo | Plan | Piloto | Qué hace |
|---|---|---|---|---|
| A5 | Mal / Bien | [`034-factura-mal-bien/plan.md`](../videos/3-montados/034-factura-mal-bien/plan.md) | `034-factura-mal-bien` (28 s) | La misma factura hecha mal y bien, alternando |
| A6 | Examen con barra de tiempo | [`035-examen-del-autonomo/plan.md`](../videos/3-montados/035-examen-del-autonomo/plan.md) | `035-examen-del-autonomo` (28,8 s) | Tres preguntas tipo test con barra que se vacía |
| A7 | Cuadrícula, en bucle | [`036-saldo-no-es-gastable/plan.md`](../videos/3-montados/036-saldo-no-es-gastable/plan.md) | `036-saldo-no-es-gastable` (12 s) | «El saldo no es lo que puedes gastar» (`spendable_now`) |
| A8 | Inspección | [`037-antes-de-pagar/plan.md`](../videos/3-montados/037-antes-de-pagar/plan.md) | `037-antes-de-pagar` (25,6 s) | Cuatro cosas que mirar antes de pagar a un proveedor |
| A9 | Coge tu calculadora | [`038-coge-tu-calculadora/plan.md`](../videos/3-montados/038-coge-tu-calculadora/plan.md) | `038-coge-tu-calculadora` (24 s) | La cuenta que el espectador hace a la vez (× 1,06) |
| A10 | Serie cerrada «API en 30 s» | [`049-api-en-30-segundos/plan.md`](../videos/2-preparados/049-api-en-30-segundos/plan.md) | sin montar | Tres capítulos 1/3-3/3; falta grabar `webhooks` e `idem` |

### Variar el estilo de los vídeos sin voz (Mario, 2026-12-07)

Los A1-A9 salieron todos con el mismo aspecto «futurista/hacker» (fondo azul oscuro con rejilla, texto que se descifra,
código). **No tienen que ser todos iguales.** Los próximos sin voz cambian de estilo: por ejemplo papel y rotulador,
pizarra, fondo claro limpio, tarjetas tipo nota, collage de papel, pantalla del móvil, maqueta 3D sencilla, tipográfico
grande sin rejilla. El efecto de descifrar y la rejilla quedan para los que hablan de agentes, MCP o API, y aun así no en
todos. Colores Nokfi siempre.

## G1 · El dueño al límite (idea de Mario, 2026-12-07, en investigación)

El dueño de un negocio, **al límite**, grita y se queja de todo el tiempo que pierde (facturas, cobros, plazos, papeles).
Luego se calma y cuenta cómo lo ahorra con Nokfi: automatizaciones, IA, recordatorios. **Muchos efectos de tensión** para que
choque: temblor, zoom brusco, flash, alarma, contador de horas perdidas, ruido.
- El dueño es un **personaje animado** (palito, mascota o ilustración de formas simples), nunca una persona real.
- **Voz de ElevenLabs con emoción:** grito al principio y calma después.
- Sigue la regla de siempre: la queja es real, la solución sirve aunque no se use Nokfi, y Nokfi aparece al 70-85 %.
- El investigador busca referencias y un catálogo de efectos el 2026-12-08 ([`investigacion/`](investigacion/)).

# Cómo lo hace sintaxio.es: resolver un problema, no anunciar (2026-12-05)

Mario pidió estudiar la cuenta de TikTok `@sintaxio.es` (analizador sintáctico gratuito para estudiantes; 3,8 k
seguidores, 75 vídeos, éxito de 316,6 k). Se vieron sus 10 vídeos más recientes por el widget público, sin iniciar
sesión. Análisis completo en [`REFERENCIAS.md`](investigacion/REFERENCIAS.md).

1. **El problema es una escena que el espectador ha vivido** (las 8 de la mañana, el examen), nunca la web.
2. **Se resuelve con una regla de una línea que vale ya**, aunque no se use el producto. Los vídeos con truco funcionan
   (316 k, 7,9 k); los que solo anuncian la web, no (920 y 1.245).
3. **La marca entra al 70-85 %**, como «su secreto» o «compruébalo en…»; la web casi no sale (2-3 s como mucho).
4. **Personajes con nombre y ganchos de identidad:** «Todos tenemos ese…», «¿Por qué X nunca…?», antes y después.
5. **Vídeos de 14-30 s con una llamada a la acción social** («etiqueta a…», «comenta antes de mirarlo»), no «descárgate».

No copiar: tacos, estereotipos, voz de adolescente, vídeos que son solo producto.

**Cómo lo aplicamos (revisor, 2026-12-05):**

Revisión del 2026-12-05 (aprobadas 060, 066, 062, 065 con voz y 021 sin voz; planes en el `plan.md` de cada vídeo).

1. **Primero el error, luego la regla.** Cada guion nombra el fallo que comete casi todo el mundo (210 € de IVA en
   1.000 € con IVA incluido, borrar una factura) y lo corrige con **una frase que se pueda decir en voz alta y usar hoy**
   sin Nokfi. Si la regla no cabe en una línea, el tema no vale para este formato.
2. **Personaje con nombre y escena, nunca la app como tema.** Monigote dibujado con nombre neutro (Marta, Dani, Rubén,
   Inés) y un rasgo; el chiste es la situación, no la persona: sin burla, tacos ni estereotipos.
3. **Nokfi entra entre el 70 % y el 85 %** (ideal, 75-85 %), como «compruébalo en Nokfi» o «en Nokfi es un botón», con **una** grabación
   de 2-2,5 s dentro de un marco o un móvil dibujado. Si la función no existe tal cual (p. ej. porcentaje deducible de
   un gasto), solo se nombra de palabra y no se dibuja.
4. **Cifras: una fuente oficial por cifra y una cuenta que cuadre en pantalla** (826,45 + 173,55 = 1.000). En el plan,
   el enlace al BOE o la AEAT con el artículo; en el vídeo, un rótulo fijo con el alcance («cliente empresa», «vivienda
   habitual», «ejemplo»). Tipos que cambian (interés del BCE) se nombran sin cifra.
5. **22-25 s, una frase de voz cada 2-4 s**, siete bloques: gancho (0-3) · error (3-8) · regla (8-15) · ejemplo
   (15-18) · Nokfi (18-21) · llamada social (21-25). El cierre vuelve a la escena del principio.
6. **Llamada a la acción social, nunca «descárgate»**: «envíaselo a quien…», «comenta antes de mirar», o un segundo
   caso sin resolver cuya respuesta va en el texto de la publicación (Mario no tiene que contestar comentarios).
7. **No reciclar el contenido de un vídeo ya aprobado** (026, 027, 025): mismo formato sí, mismo truco no. Alternar
   temas: IVA, cobros, gastos, facturas y también agentes/MCP/API, estos con el formato sin voz (A1-A4).
8. **Voz para ElevenLabs con números escritos como se dicen** («ochocientos veintiséis con cuarenta y cinco»), frases
   cortas y una idea por línea, para que cada línea sea un subtítulo.

# Temas pendientes de contar (Mario, 2026-12-03)

Mario, tras ver todos los vídeos: hay que hablar de **temas interesantes de Nokfi: API, MCP, conexión con agentes, etc.**
Valen para cualquier modelo, no solo para el A1. Los ángulos son propuestas, sin guion ni aprobación.

| Tema | Ángulo propuesto |
|---|---|
| Conexión con agentes (MCP) | «Tu agente ya puede mirar tus cuentas» |
| Permisos de los agentes | «Que la IA te pida permiso antes de actuar» |
| API | «Llega una factura y sale ordenada, con las cuentas comprobadas» |
| n8n | «Esta factura se emite sola» |
| Avisos automáticos (webhooks) | «Que tu flujo se entere solo de cada plazo» |
| Pruebas sin riesgo (`nk_test_`) | «Pruébalo con datos inventados antes de usar los tuyos» |
| Cifras comprobadas | «La IA lee; Nokfi comprueba las cuentas» |

Antes de escribir cada guion: comprobar en producción y en `docs/api.md` que la función existe y cómo funciona. Decir en qué plan está
(claves reales: Pro y Max; de prueba: todos). No prometer que cualquier agente se conecta si no se ha probado.
