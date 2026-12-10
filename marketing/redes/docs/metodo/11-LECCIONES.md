# 11 · Lecciones: cada corrección se convierte en norma

> Aquí se apunta **todo lo que alguien ha tenido que corregir a mano**, con su causa y con la
> regla que evita que se repita. El objetivo es que cada lote necesite menos revisión que el
> anterior. Una lección no está cerrada hasta que tiene **comprobación automática** o un
> punto en la lista de control de calidad (documento 09).

## Cómo se apunta

| Campo | Qué se escribe |
|---|---|
| Qué se notó | con las palabras de quien lo vio, y el segundo del vídeo |
| Causa | la real, comprobada; si no se pudo comprobar, se dice |
| Regla | qué se hace a partir de ahora |
| Dónde vive | el documento o la herramienta que la aplica |

## Voz y sonido

| # | Qué se notó | Causa | Regla | Dónde vive |
|---|---|---|---|---|
| V1 | «Un corte raro o pausa» al final de una frase (x002, 00:03 y 00:16) | El cortador se fiaba de la marca de tiempo del reconocedor, que acaba la palabra antes de tiempo: cortaba la última sílaba («vein-») y metía un silencio de 0,3 s. Pasa sobre todo cuando el locutor enlaza dos líneas | Donde no hay silencio real entre dos líneas (menos de 0,10 s), **no se corta ni se añade pausa**: se dejan pegadas, como sonaron | `partir_audio.py` (avisa: «sin pausa antes de la frase N») |
| V2 | Finales de palabra comidos («veinte», «tres») | El recorte a −45 dB quitaba las sílabas finales suaves | El final de frase se busca por energía a −52 dB y se dejan 90 ms de cola; cada trozo entra y sale con fundido | `partir_audio.py` |
| V3 | El volumen sube y baja a mitad de frase | El normalizador automático de ffmpeg cambia la ganancia sobre la marcha (hasta 6 dB medidos) | **Una sola ganancia fija** por vídeo, medida antes; nunca normalización dinámica | `editor.mjs` |
| V4 | Faltan pausas después de los dos puntos | El locutor no siempre para tras «:» | Tras «:» tiene que haber al menos 0,15 s; si no, se abre una pausa de 0,24 s en el punto más silencioso | `partir_audio.py` (avisa: «pausa abierta tras :») |
| V5 | «Finanzas, Impuestos» debía ser «Finanzas e Impuestos» | El texto imitaba la ruta del menú en vez de decirlo como se habla | **Se escribe como se dice**: las rutas de menú se leen con «e», «y» o «de» («Finanzas e Impuestos», «el Playground de la API»). Nunca una enumeración con comas que no sea una lista | documento 03 |
| V6 | Una frase mal hay que repetirla sin rehacer todo | — | Cada frase se guarda suelta; una frase nueva se sustituye con `partir_audio.py --retoque` | `partir_audio.py` |
| V7 | El reconocedor confunde «sin cuenta» con «cincuenta» | Suenan igual | Evitar en el texto expresiones que suenen como una cifra si hay cifras cerca («sin registrarte» en vez de «sin cuenta») | documento 03 |
| V8 | Una frase entera desaparece o sale cortada aunque el locutor la dijo | En una pasada larga el reconocedor a veces se salta una frase y coloca mal las vecinas | El cortador vuelve a escuchar, él solo, cada tramo con frases flojas y se queda con la lectura que reconoce más palabras; ninguna frase dudosa pasa a montaje sin esa segunda escucha | `partir_audio.py` |
| V9 | En un plano con cifras, el zoom corta los números del borde | Encuadre demasiado cerrado en ventanas estrechas (dos casos) | En ventanas de media anchura, zoom máximo 1,2 y foco centrado: ninguna cifra a medias | documento 04 · guiones |
| V10 | El pico de sonido pasa de 0 dB al comprimir | La mezcla llegaba al techo del limitador y la compresión añade un poco | 1,2 dB de margen después del limitador; el pico real del vídeo final se mide siempre (≤ −1 dB) | `editor.mjs` · documento 09 |

## Imagen y montaje

| # | Qué se notó | Causa | Regla | Dónde vive |
|---|---|---|---|---|
| I1 | «La estructura, la edición y el desarrollo son iguales que en el primero» (x002) | Cambiar apertura y transición no cambia la **composición**: el teléfono centrado con cabecera y rótulos se ve igual | La variedad se hace con **formatos completos** (documento 12), que cambian composición, desarrollo y ritmo; no con retoques sobre el mismo molde | documento 12 |
| I2 | El teléfono tapaba el contador de la portada | La cámara se movía aunque el zoom fuera 1 | Con zoom 1 no hay movimiento | `editor.mjs` |
| I3 | Parpadeo del fondo del título entre escenas | El velo se fundía en cada cambio de escena | El velo solo entra y sale en los extremos de un bloque de producto | `editor.mjs` |
| I4 | Rótulo de una pantalla que sigue en la siguiente | Los rótulos duraban toda la escena | Un rótulo puede ir atado a su plano (`plano`) | `editor.mjs` |
| I5 | Pantallas con avisos, vacías o a medio cargar | Se usó el plano sin mirarlo | Todo plano se mira en fotograma fijo antes de montar; los planos flojos se anotan en el inventario | documento 09, puerta 2 |
| I6 | Cifras a medio teclear en pantalla (12,10 € en vez de 1.210 €) | El plano empezaba durante la escritura | Un plano de «resultado» empieza cuando la cifra ya está completa | guion visual |
| I7 | El reloj de «60 s» salía en una portada que no iba de tiempo | Estaba fijo en la plantilla de título | Los adornos de portada son opcionales y los pide el guion | `editor.mjs` |
| I8 | En el cierre, el botón pisaba la frase cuando esta ocupaba tres líneas | El botón tenía una posición fija | Frase, botón y pie van en columna y se recolocan solos; todo texto variable se prueba con su versión más larga | `editor.mjs` y documento 09 |
| I9 | Pilotos de la etapa 3 «aburridos e iguales que los de antes» (2026-12-01) | Solo se cambió la calidad de imagen: seguía siendo grabación de la app de principio a fin + voz, a pantalla completa | **Subtítulos con contraste y en la mitad superior** (obligatorio); la app solo en los momentos clave, en tarjeta con margen; efectos, movimiento y ritmo en todo el vídeo; un gancho que entretenga; probar un presentador animado (silueta de avatar) | montador de la etapa 3 y documento 04 |
| I10 | En una lista, el plano no enseña el número del que se habla | Se usó la pantalla de inicio ampliada, con el texto cortado y otra cifra | Cada punto de una lista enseña la pantalla donde ese dato se ve mejor, a tamaño completo; la pantalla resumen, solo cuando se nombra | guiones · documento 12 |
| I11 | La regla seguía con letras revueltas en el 19,6 s (r028) | El efecto de descifrar duraba casi toda la escena | Todo texto que hay que leer queda fijo al menos 1 s antes de cambiar (opción `revela`) | `a1-piezas2.js` · documento 09 |
| I12 | El ✓ tapaba la palabra «que» en una opción larga (r023) | No se reservó sitio para el icono | El hueco del icono se reserva en el diseño, no se superpone | documento 09 |
| I13 | «Fecha de la operación» cortada en el borde de la factura (r022) | Objeto demasiado justo para su texto | Márgenes internos y probar siempre la versión más larga del texto | documento 09 |
| I14 | Código y rótulos «se leen justo» en el móvil (r026, r028, r029) | Letra de 22-26 px | Mínimo 27 px en código y 30 px en rótulos | documentos 04 y 09 |
| I15 | Un bloque que cae baja bajo las etiquetas o cruza el título (V2, piezas4) | `anim: "cae"` sin límites de trayectoria | Las caídas pasan por fuera de las zonas de texto; `--solapes` antes del montaje final | `editor4-piezas*.js` |
| I16 | Planes que pedían poses `piensa`, `ok` o `duda` al palito | Son poses de la mascota | El plan usa solo poses que existen (lista en `../nokfi/equipo/montados/piezas4.md`) | revisor · planes |

## Publicación

| # | Qué se notó | Causa | Regla | Dónde vive |
|---|---|---|---|---|
| P1 | Vídeos con 0-10 visualizaciones | Se publicaron muchos seguidos | Nunca en ráfaga; mínimo 4-5 horas entre vídeos | documento 08 |
| P2 | No se podía corregir la cola | Un proceso consultaba al programador cada 10 minutos y agotó su cupo | Nada de bucles contra servicios externos; una pasada y fuera | documento 08 |

## Proceso

| # | Qué se notó | Causa | Regla | Dónde vive |
|---|---|---|---|---|
| R1 | Decenas de vídeos que hubo que tirar | Se fabricó en masa antes de aprobar la voz y el estilo | Lotes pequeños con visto bueno | documento 01 |
| R2 | Media hora perdida por cada cambio pequeño | Se montaba entero para ver un detalle | Fotogramas fijos primero; cambios agrupados | documentos 01 y 09 |
| R3 | Se perdieron las 8 primeras fichas del equipo (2026-12-05) | Un subagente en worktree escribió en su `salida/`, que se borró al terminar | Subagentes sin worktree; la bandeja es `salida/_equipo/` del repo principal | `../nokfi/SUBAGENTES.md` |
| R4 | El PC se apagó (2026-12-05) | Dos procesos pesados a la vez | Un proceso pesado cada vez, 2 núcleos, `nice`, pausa por encima de 72 °C. **Retirada el 2026-12-10** con el PC nuevo (12 núcleos, 14 GB) | `../nokfi/SUBAGENTES.md` |

## Antes de cada lote

Se relee esta página entera. Si una regla de aquí no está todavía en una herramienta o en la
lista del documento 09, se pone antes de fabricar.
