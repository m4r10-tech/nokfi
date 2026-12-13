# Efectos de sonido

> **Para qué lo usa el workflow:** Qué efecto va en cada evento del vídeo y cuál del banco usar (`fabrica/recursos/sfx/banco/`, por nombre en el guion; FABRICA §7).
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean archivos sueltos por ronda o por encargo.

## Índice

- Efectos de sonido en vídeo corto profesional (2026-12-13)

## Efectos de sonido en vídeo corto profesional (2026-12-13)

> Los ~100 efectos que más se usan en anuncios de apps, motion graphics, lanzamientos de producto y vídeos
> explicativos, por familias. Se han dejado fuera los efectos de memes y de streamer (vine boom, bruh, bocina, risas
> enlatadas, «bonk», silbato de dibujos). El banco descargado con estos efectos está en `fabrica/recursos/sfx/banco/`
> (índice en `banco/indice.json`; uso en [`FABRICA.md`](../FABRICA.md) §7; licencias en
> [`musica-licencias.md`](../musica-licencias.md)).

### Qué dicen las guías (resumen)

- **El núcleo son cuatro familias: whoosh, riser, impacto y clic/pop de interfaz.** Con ellas se sonoriza casi todo
  un motion graphics. Detrás vienen stingers, pass-bys, reverse, sub drops, glitch y tecleo.
- **Cada movimiento visible lleva su sonido, y el sonido tiene el tamaño del movimiento.** Un deslizamiento corto
  pide un whoosh ligero de 0,3-0,5 s; un cambio de escena, uno medio de 0,8 s; un vuelo grande, uno grave de 1,4 s.
- **El golpe cae en el fotograma exacto.** El whoosh culmina en el corte, el riser acaba en el revelado y el
  reverse lleva al golpe.
- **Capas, pero pocas: dos, no cinco.** Whoosh + golpe grave para un revelado; whoosh base + textura (eléctrico,
  papel) cuando aparece una tarjeta. Cada capa más baja, para que el conjunto quede debajo de la música.
- **No repetir el mismo whoosh en todo el vídeo**: suena barato. Variantes del mismo carácter para la misma acción
  (reconocimiento) y otra textura para otra acción.
- **Contención.** No todo cambio necesita sonido; si una transición no es importante, mejor sin él. Si el efecto
  «se oye como efecto», está alto.
- **Texto en pantalla:** un tic o un clic suave por palabra o línea hace que el texto parezca diseñado y no pegado.
- **Riser antes del gancho o del revelado:** medio segundo a dos de subida que acaba justo en el golpe crea
  expectación. Uno por vídeo.
- **Niveles:** los efectos debajo de la voz y de la música, sobre todo para el altavoz del móvil; acentos cortos
  mejor que efectos largos. Mezcla final −14 a −16 LUFS (lo que normalizan TikTok e Instagram).
- **Altavoz del móvil:** por debajo de ~150 Hz casi no suena; un golpe solo de graves desaparece. Los impactos
  buenos llevan chasquido o cuerpo en medios (300-5000 Hz) además del grave.

### Tabla

Prioridad: **A** = se usa en casi todos los vídeos; **B** = a menudo; **C** = para momentos concretos.
La columna «En el banco» dice qué archivo lo cubre (`familia/nombre`); «—» = no hay buena fuente libre.

| # | Familia | Efecto | Para qué se usa | Prioridad | En el banco |
|---|---|---|---|---|---|
| 1 | transición | whoosh corto (0,2-0,5 s) | cada corte o deslizamiento corto | A | `transicion/whoosh-corto-*` |
| 2 | transición | whoosh medio (0,6-1 s) | cambio de escena, tarjeta que cruza | A | `transicion/whoosh-medio-*` |
| 3 | transición | whoosh largo y grave (1-2 s) | gran movimiento de cámara, entrada de sección | B | `transicion/whoosh-largo-*` |
| 4 | transición | swoosh de aire / viento | transición suave, fondo que se desplaza | A | `transicion/whoosh-aire-*` |
| 5 | transición | swipe / barrido rápido | gesto de deslizar en una app, cambio de pantalla | A | `transicion/barrido-*` |
| 6 | transición | whip pan (latigazo) | paso brusco entre planos | B | `transicion/whoosh-corto-5`, `transicion/whoosh-corto-6` |
| 7 | transición | whoosh tecnológico / sci-fi | transición de producto digital, interfaz que vuela | B | `transicion/whoosh-tecno-*` |
| 8 | transición | whoosh metálico | logotipo o tarjeta brillante que pasa | C | `transicion/whoosh-metal-1` |
| 9 | transición | pass-by (pasa de lado a lado) | objeto que cruza la pantalla | B | `transicion/whoosh-medio-*` |
| 10 | transición | whoosh con tartamudeo (stutter) | corte rítmico, vídeo «tech» | C | `transicion/whoosh-tartamudeo` |
| 11 | transición | vacío / succión (zoom in) | zoom rápido hacia un detalle | B | `transicion/zoom-succion-*` |
| 12 | transición | riser corto (0,5-2 s) | subida antes del revelado o del gancho | A | `transicion/riser-corto-1`, `transicion/subida-ui-1` (micro) |
| 13 | transición | riser largo (4-10 s) | tensión antes de un clímax o de la música | B | `transicion/riser-largo-1` |
| 14 | transición | swell (crece y se apaga) | apertura suave de una sección | C | — (el libre que había era casi todo graves) |
| 15 | transición | downlifter (bajada) | salida de un clímax, vuelta a la calma | B | `transicion/bajada-1`, `transicion/bajada-ui-1` (micro) |
| 16 | transición | reverse (sonido al revés que lleva al golpe) | entrada a un golpe, rebobinado | B | `transicion/reverse-1` |
| 17 | transición | rebobinado de cinta | «volvamos atrás», antes / ahora | C | `transicion/rebobinado-1` |
| 18 | transición | tape stop (frenazo de cinta) | corte en seco de la música, «espera» | C | — (se hace con la propia música) |
| 19 | transición | sub drop (caída de graves) | golpe de entrada de la música o del revelado | B | `impacto/caida-grave-1` |
| 20 | transición | stinger / transición de noticias | cabecera, cambio de bloque | C | — (todos los libres eran de noticiario o de tráiler) |
| 21 | impacto | golpe cinematográfico (hit) | revelado, cifra grande, marca | A | `impacto/golpe-cine-1` |
| 22 | impacto | boom de tráiler | revelado de la marca, cierre | B | `impacto/boom-1` |
| 23 | impacto | golpe seco grave (thud) | algo que se posa con peso: sello, tarjeta | A | `impacto/golpe-seco-1`, `impacto/golpe-suave-1` |
| 24 | impacto | golpe corto de bajo | acento al pulso, palabra que entra | A | `impacto/golpe-bajo-1` |
| 25 | impacto | punch / golpe rápido | texto que entra de golpe | B | `impacto/punetazo-1` |
| 26 | impacto | whoosh + golpe | transición que acaba en revelado | A | `impacto/whoosh-golpe-*` |
| 27 | impacto | golpe de tambor profundo | ritmo de tráiler, énfasis | C | `impacto/tambor-1` |
| 28 | impacto | braam (metal de tráiler) | gran revelado dramático | C | — (los libres suenan a película de miedo) |
| 29 | impacto | golpe de madera | objeto que cae sobre la mesa | C | `impacto/golpe-seco-1` (es madera) |
| 30 | impacto | latido-golpe | tensión antes de la cifra | C | `ambiente/latido-golpe-1` |
| 31 | impacto | impacto con cola (ondas) | cierre, logotipo | C | `impacto/golpe-cine-1`, `impacto/whoosh-golpe-*` |
| 32 | interfaz | clic de ratón | clic en la app, botón | A | `interfaz/clic-raton-*` |
| 33 | interfaz | clic suave de interfaz | toque en pantalla táctil, selección | A | `interfaz/clic-suave-*` |
| 34 | interfaz | tap (toque en móvil) | dedo que pulsa en la app | A | `interfaz/toque-*` |
| 35 | interfaz | toggle / interruptor | activar una opción | B | `interfaz/interruptor-*` |
| 36 | interfaz | selección / hover | cursor sobre una opción | B | `interfaz/seleccion-1` |
| 37 | interfaz | casilla marcada (check) | tarea hecha, lista que se completa | A | `interfaz/casilla-1` |
| 38 | interfaz | notificación (tono corto) | aviso que aparece, mensaje | A | `interfaz/notificacion-*` |
| 39 | interfaz | burbuja / mensaje recibido | chat, respuesta de la IA | B | `interfaz/mensaje-*` |
| 40 | interfaz | éxito / confirmación | «hecho», pago correcto, informe listo | A | `interfaz/exito-*` |
| 41 | interfaz | error / negativo suave | el problema: plazo vencido, dato mal | B | `interfaz/error-*` |
| 42 | interfaz | tecleo (secuencia) | escribir en la app o en un buscador | A | `interfaz/tecleo-*` |
| 43 | interfaz | tecla suelta | una pulsación, enter | B | `interfaz/tecla-1` |
| 44 | interfaz | teclado del móvil | escribir en el móvil | B | `interfaz/tecleo-movil-*` |
| 45 | interfaz | scroll / desplazamiento | lista que corre en la app | B | `interfaz/scroll-1` |
| 46 | interfaz | abrir / cerrar ventana | panel que se despliega o se pliega | B | `interfaz/abrir-1`, `interfaz/cerrar-1` |
| 47 | interfaz | arranque de app | la app se abre | C | `interfaz/arranque-1` |
| 48 | interfaz | atrás / quitar | se descarta algo | C | `interfaz/atras-1` |
| 49 | interfaz | obturador de cámara (captura) | captura de pantalla, foto de un tique | B | `interfaz/captura-*` |
| 50 | interfaz | pitido de escáner | escanear un tique o un código | C | `interfaz/escaner-1` |
| 51 | interfaz | teclado de cajero / PIN | pago, clave | C | `dinero/cajero-1` |
| 52 | interfaz | afirmación tecnológica | la IA responde, la comprobación pasa | B | `interfaz/afirmacion-tecno-1` |
| 53 | texto | pop (entrada de texto o icono) | cada titular, pegatina, icono | A | `texto/pop-*` |
| 54 | texto | blip / pluck (nota corta) | rótulo pequeño, viñeta de lista | A | `texto/blip-*` |
| 55 | texto | tic (muy corto y agudo) | cada palabra que aparece, contador | A | `texto/tic-*` |
| 56 | texto | clic de cristal | aparición fina, dato que se marca | B | `texto/cristal-*` |
| 57 | texto | gota (drop) | burbuja que cae, elemento que se posa | B | `texto/gota-*` |
| 58 | texto | pop con whoosh (explicativos) | elemento que entra volando y se posa | A | `texto/pop-whoosh-1` |
| 59 | texto | campanilla de página | siguiente paso, página nueva | C | `texto/campanilla-1` |
| 60 | texto | revelado brillante | cifra o logro que aparece | C | `texto/revelado-*` |
| 61 | dinero | caja registradora | venta, cobro | B | — (sin fuente libre limpia; usar `dinero/monedas-*` + `dinero/ding-*`) |
| 62 | dinero | monedas que tintinean | dinero que entra o sale | A | `dinero/monedas-*` |
| 63 | dinero | monedas apiladas | ahorro, cifra que crece | B | `dinero/fichas-*` |
| 64 | dinero | bolsa de monedas | gran cantidad, devolución de Hacienda | C | `dinero/bolsa-monedas-1` |
| 65 | dinero | tic de contador | número que sube rodando | A | `dinero/contador-1`, `texto/tic-*` |
| 66 | dinero | ding (campana de servicio) | total final, cifra clave | A | `dinero/ding-*` |
| 67 | dinero | campana de logro | objetivo cumplido | C | `dinero/campana-1` |
| 68 | dinero | carillón de éxito | cierre positivo | C | `dinero/carillon-1` |
| 69 | papel | hoja que pasa | factura, libro de registro, página | A | `papel/hoja-*` |
| 70 | papel | papel que se desliza | factura que entra en plano | A | `papel/deslizar-*` |
| 71 | papel | papel que se mueve / roza | montón de papeles, desorden | B | `papel/roce-*` |
| 72 | papel | papel arrugado | «tira eso», el problema | C | `papel/arrugar-*` |
| 73 | papel | sello (golpe seco sobre papel) | «pagado», «aprobado», sello azul | A | `papel/sello-*` |
| 74 | papel | grapadora | documento cerrado | C | `papel/grapa-1` |
| 75 | papel | bolígrafo escribiendo / firma | firma, rellenar un modelo | B | `papel/boli-*`, `papel/firma-1` |
| 76 | papel | lápiz rápido | anotar, tachar | C | `papel/lapiz-1` |
| 77 | papel | libro que se cierra / se posa | fin de trámite | C | `papel/libro-1` |
| 78 | papel | carta que se posa sobre la mesa | tarjeta de dato que aterriza | B | `papel/carta-1` |
| 79 | papel | corte de papel (tijera, cúter) | recortar gastos | C | `papel/corte-1` |
| 80 | ambiente | reloj (tic-tac) | plazo que se acaba | A | `ambiente/reloj-*` |
| 81 | ambiente | tic de reloj suelto | cada segundo de una cuenta atrás | B | `ambiente/reloj-tic-1` |
| 82 | ambiente | latido | tensión, «¿llegarás a tiempo?» | B | `ambiente/latido-golpe-1` (los latidos largos eran solo graves) |
| 83 | ambiente | drone grave | fondo de tensión bajo el gancho | B | `ambiente/drone-1` |
| 84 | ambiente | zumbido de viento cinematográfico | atmósfera, pausa | C | — (zumbido continuo, solo graves) |
| 85 | ambiente | pulso de bajo misterioso | suspense antes del revelado | C | — (solo graves) |
| 86 | ambiente | oficina / tecleo de fondo | escena de trabajo | C | — (las tomas libres llevan voces de fondo) |
| 87 | glitch | glitch corto | error, cambio brusco de pantalla | B | `glitch/glitch-corto-*` |
| 88 | glitch | estática | fallo de señal, «esto no funciona» | C | `glitch/estatica-1` |
| 89 | glitch | interferencia digital | transición digital, datos | C | `glitch/interferencia-1` |
| 90 | glitch | glitch de texto | titular que se descompone | C | `glitch/texto-1` |
| 91 | glitch | rotura digital | algo que falla de golpe | C | `glitch/rotura-1` |
| 92 | glitch | micro-glitch de interfaz | parpadeo de la app | B | `glitch/micro-*` |
| 93 | otros | cristal / chasquido brillante | brillo sobre un logo | C | `texto/cristal-*` |
| 94 | otros | pluck melódico | elemento simpático, no cómico | C | `texto/blip-*` |
| 95 | otros | campanilla de aviso | recordatorio | B | `interfaz/notificacion-*` |
| 96 | otros | timbre (ding-dong) | llegada, aviso de cita | C | — (suena a casa, no a app) |
| 97 | otros | estallido de confeti / burbuja | celebración | C | — (casi todos los libres son cómicos) |
| 98 | otros | vinilo / scratch | corte «para el carro» | C | — (es de los de meme) |
| 99 | otros | aplauso | celebración | C | — (risas y aplausos enlatados: fuera) |
| 100 | otros | swish de espada / katana | corte limpio | C | — (suena a videojuego) |

### Reparto por momentos (receta)

| Momento | Efecto | Nivel bajo música |
|---|---|---|
| Gancho (0-1 s) | golpe de bajo o golpe seco en el primer fotograma; o riser de 0,5-1 s que acaba en el titular | medio |
| Cada corte | whoosh corto o barrido, variando entre 2-3 variantes | bajo |
| Cada titular o línea | pop o blip; una palabra clave, tic | bajo |
| Tarjeta que salta o vuela | whoosh medio + pop al posarse | bajo-medio |
| Clic o toque en la app | clic de ratón o toque, en el fotograma del dedo o cursor | bajo |
| Escribir en la app | tecleo (portátil) o teclado del móvil | bajo |
| Cifra que sube | tic de contador por número + ding al final | bajo / medio |
| Revelado (la regla, la marca) | riser 1-2 s → golpe cine o boom, con 0,2-0,4 s de hueco antes | medio-alto |
| Problema / error | error suave o glitch corto | bajo |
| Solución / hecho | éxito o confirmación, casilla | bajo-medio |
| Papeles, facturas | hoja, deslizar, sello azul con golpe seco | bajo-medio |
| Plazo, Hacienda | reloj, latido o drone bajo el texto | muy bajo |
| Cierre | golpe cine suave, ding o carillón | medio |

### Fuentes consultadas (2026-12-13)

- [VidPlate: Free Motion Graphics Sound Effects](https://vidplate.app/free-tools/motion-graphics-sound-effects) (whoosh ligero/medio/pesado por duración, ping, tic de cristal, pop suave, boom, braam, sub drop, drones).
- [Pixabay blog: Free and high quality sound effects for video editing](https://pixabay.com/blog/posts/free-and-high-quality-sound-effects-for-video-edit-453/).
- [FlexClip: 9 Cinematic Transition Sound Effects](https://www.flexclip.com/learn/transition-sound-effects.html).
- [Sound Effects for Motion Graphics: Beginner's Guide](https://marketliva.com/sound-effects-for-motion-graphics/) (seis tipos base: whoosh, riser, impacto, clic de UI, stinger, pass-by, reverse).
- [VideoEditingSFX: Best Sound Effects for TikTok, Reels & Shorts](https://videoeditingsfx.com/best-sound-effects-for-tiktok-reels-shorts) (whoosh en cada corte, clic por palabra, riser antes del gancho; −16 LUFS).
- [Epidemic Sound: TikTok sound effects](https://www.epidemicsound.com/tiktok/tik-tok-sound-effects/).
- [Morphic: Sound effects for explainer videos](https://morphic.com/resources/use-cases/sound-effects-for-explainer-videos) (pop al entrar, whoosh en transiciones, snap para el dato clave; dos capas, no cinco; no repetir el mismo whoosh).
- [Motion The Agency: Sound Design for Explainer Videos](https://www.motiontheagency.com/blog/sound-design-for-explainer-videos) y [Creative Video Production: whoosh en explicativos de empresa](https://www.creativevideoproduction.co.uk/using-whoosh-effects-to-connect-scenes-in-business-explainer-videos/) (la voz manda; contención).
- Contenido anunciado de paquetes «esenciales» (solo para saber qué traen, no se han comprado): [InstaSounds](https://www.asoundeffect.com/sound-library/instasounds-viral-video-sound-effects-toolkit/) (whoosh y transiciones, clics de UI, notificaciones, impactos, glitch, chimes y pops), [Explainer Video Sound Kit](https://sonniss.com/sound-effects/explainer-video-sound-kit/), SoundMorph Motion Graphics (whoosh, swoosh, whip, riser, braam, burbujas, impactos, acentos, drones, downshifters).
- Ya en casa: [`EDICION.md`](EDICION.md) §1.5 y S1-S6.
