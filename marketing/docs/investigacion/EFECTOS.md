# Efectos de sonido

> **Para qué lo usa el workflow:** Qué efecto va en cada evento del vídeo y cuál del banco usar (`biblioteca/sfx/banco/`, por nombre en el guion; FABRICA §7).
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean archivos sueltos por ronda o por encargo.

## Índice

- Efectos de sonido en vídeo corto profesional (2026-12-13)
- Ampliación del banco: efectos para vídeos modernos de TikTok e Instagram (2026-12-14)

## Efectos de sonido en vídeo corto profesional (2026-12-13)

> Los ~100 efectos que más se usan en anuncios de apps, motion graphics, lanzamientos de producto y vídeos
> explicativos, por familias. Se han dejado fuera los efectos de memes y de streamer (vine boom, bruh, bocina, risas
> enlatadas, «bonk», silbato de dibujos). El banco descargado con estos efectos está en `biblioteca/sfx/banco/`
> (índice en `biblioteca/sfx/indice.json`; uso en [`FABRICA.md`](../FABRICA.md) §7; licencias en
> [`licencias.md`](../licencias.md)).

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
| 14 | transición | swell (crece y se apaga) | apertura suave de una sección | C | `cinematico/swell-*`, `cinematico/swell-angelical-1` (2026-12-14) |
| 15 | transición | downlifter (bajada) | salida de un clímax, vuelta a la calma | B | `transicion/bajada-1`, `transicion/bajada-ui-1` (micro) |
| 16 | transición | reverse (sonido al revés que lleva al golpe) | entrada a un golpe, rebobinado | B | `transicion/reverse-1` |
| 17 | transición | rebobinado de cinta | «volvamos atrás», antes / ahora | C | `transicion/rebobinado-1` |
| 18 | transición | tape stop (frenazo de cinta) | corte en seco de la música, «espera» | C | `transicion/frenazo-cinta-1` (2026-12-14) |
| 19 | transición | sub drop (caída de graves) | golpe de entrada de la música o del revelado | B | `impacto/caida-grave-1` |
| 20 | transición | stinger / transición de noticias | cabecera, cambio de bloque | C | `transicion/cortinilla-noticias-*` (2026-12-14; de noticiario) |
| 21 | impacto | golpe cinematográfico (hit) | revelado, cifra grande, marca | A | `impacto/golpe-cine-1` |
| 22 | impacto | boom de tráiler | revelado de la marca, cierre | B | `impacto/boom-1` |
| 23 | impacto | golpe seco grave (thud) | algo que se posa con peso: sello, tarjeta | A | `impacto/golpe-seco-1`, `impacto/golpe-suave-1` |
| 24 | impacto | golpe corto de bajo | acento al pulso, palabra que entra | A | `impacto/golpe-bajo-1` |
| 25 | impacto | punch / golpe rápido | texto que entra de golpe | B | `impacto/punetazo-1` |
| 26 | impacto | whoosh + golpe | transición que acaba en revelado | A | `impacto/whoosh-golpe-*` |
| 27 | impacto | golpe de tambor profundo | ritmo de tráiler, énfasis | C | `impacto/tambor-1` |
| 28 | impacto | braam (metal de tráiler) | gran revelado dramático | C | `cinematico/braam-*` (2026-12-14) |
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
| 84 | ambiente | zumbido de viento cinematográfico | atmósfera, pausa | C | `cinematico/swell-*` (el de viento, 9 s; 2026-12-14) |
| 85 | ambiente | pulso de bajo misterioso | suspense antes del revelado | C | `cinematico/transicion-bajo-1` (2026-12-14; casi solo graves) |
| 86 | ambiente | oficina / tecleo de fondo | escena de trabajo | C | `ambiente/oficina-1` (2026-12-14; cama de 20 s, muy baja) |
| 87 | glitch | glitch corto | error, cambio brusco de pantalla | B | `glitch/glitch-corto-*` |
| 88 | glitch | estática | fallo de señal, «esto no funciona» | C | `glitch/estatica-1` |
| 89 | glitch | interferencia digital | transición digital, datos | C | `glitch/interferencia-1` |
| 90 | glitch | glitch de texto | titular que se descompone | C | `glitch/texto-1` |
| 91 | glitch | rotura digital | algo que falla de golpe | C | `glitch/rotura-1` |
| 92 | glitch | micro-glitch de interfaz | parpadeo de la app | B | `glitch/micro-*` |
| 93 | otros | cristal / chasquido brillante | brillo sobre un logo | C | `texto/cristal-*` |
| 94 | otros | pluck melódico | elemento simpático, no cómico | C | `texto/blip-*` |
| 95 | otros | campanilla de aviso | recordatorio | B | `interfaz/notificacion-*` |
| 96 | otros | timbre (ding-dong) | llegada, aviso de cita | C | `oficina/timbre-dingdong-1` (2026-12-14; suena a casa) |
| 97 | otros | estallido de confeti / burbuja | celebración | C | `personajes/matasuegras-1`, `magia/purpurina-1` (2026-12-14) |
| 98 | otros | vinilo / scratch | corte «para el carro» | C | — (es de los de meme) |
| 99 | otros | aplauso | celebración | C | `publico/aplausos-*`, `publico/vitores-*` (2026-12-14; 4 s con fundido) |
| 100 | otros | swish de espada / katana | corte limpio | C | `transicion/whoosh-micro-*` (2026-12-14) |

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

## Ampliación del banco: efectos para vídeos modernos de TikTok e Instagram (2026-12-14)

> Encargo: ampliar el banco con efectos modernos para vídeos cortos en los que los efectos mandan y la música va baja
> de fondo. El banco pasa de 136 a 709 efectos grabados (573 nuevos), con ocho familias nuevas. Esta vez
> sí entran efectos de dibujos, de personajes 3D y de público (aplausos, risas cortas, «¡oh!»): son para momentos
> concretos de humor o de personajes, no para todos los vídeos. Siguen fuera los de meme (vine boom, bruh, bocina de
> aire). Fuentes y licencias en [`licencias.md`](../licencias.md) (todas con uso comercial y sin atribución); uso en el
> montaje en [`FABRICA.md`](../FABRICA.md) §7 (`"s": "familia/nombre"`). Cada nombre lleva su `uso` en
> `biblioteca/sfx/indice.json`.

### Familias nuevas

| Familia | Qué trae | Nombres (sin el número de variante) |
|---|---|---|
| `cinematico` (33) | lo de tráiler: golpes épicos con cola, braams, risers y swells, sub drops, tambores de tensión, fanfarrias | `subgrave-explosion`, `explosion-crujido` ×2, `golpe-tambor`, `golpe-epico` ×2, `acento-epico`, `acento-tecno`, `pisoton`, `golpe-cristal-tension`, `golpe-vibracion`, `golpe-explosion`, `onda-expansiva`, `riser-rapido`, `tension`, `swell` ×3, `swell-suspense`, `subida-grave`, `golpe-sordo`, `braam` ×3, `tension-bocina`, `swell-angelical`, `fanfarria` ×2, `tambores-tension`, `transicion-bajo`, `latigazo-eco`, `latigazo-tecno`, `retumbe` |
| `tecnologia` (46) | sonido de producto digital: pitidos y confirmaciones futuristas, encendidos, puertas y compuertas, escáneres, datos que se procesan, bloqueos, láser y zap | `ordenador-procesando` ×2, `compuerta-abre`, `compuerta-cierra`, `campo-fuerza` ×2, `golpe-metal-tecno`, `laser`, `laser-retro`, `zap`, `zap-subida`, `zap-bajada`, `pitido-tecno` ×3, `pitido-liquido`, `confirmacion`, `notificacion-tecno`, `alerta-positiva`, `objeto-conseguido`, `confirmacion-glitch`, `apertura-tecno`, `puerta` ×2, `carga-sistema`, `chip`, `calculo`, `datos-procesando`, `analisis`, `parpadeo`, `apagado`, `encendido` ×2, `activacion`, `carga-electrica`, `bloqueo`, `desbloqueo`, `bloqueo-digital`, `escaner-tecno` ×2, `pulsos`, `revelado-metalico`, `zumbido`, `toque-magnetico`, `alerta-transicion`, `timbre-tecno` |
| `magia` (28) | brillos, varitas, purpurina, destellos, apariciones, whooshes con brillo, campanillas | `campanillas`, `brillo` ×2, `varita`, `aparicion`, `purpurina`, `destello`, `campanilla-magica`, `hechizo-luz`, `teletransporte`, `particulas`, `whoosh-brillo` ×2, `whoosh-magico` ×2, `polvo-estrellas`, `giro-magico`, `barrido-brillo`, `barrido-magico`, `transicion-luz`, `campanilla-cristal`, `carillon-viento`, `logro-magico`, `exito-magico`, `notificacion-magica`, `latigazo-magico`, `coro-brillo`, `burbujas-magicas` |
| `personajes` (56) | dibujos, personajes 3D y humor: pasos por superficie, saltos, boings y muelles, caídas con silbido, globos, power-ups, risitas, trombón triste, «ba-dum-tss» | `paso-hormigon` ×2, `paso-madera`, `paso-moqueta`, `paso-cesped`, `paso-nieve`, `power-up` ×3, `salto-retro` ×2, `ropa` ×2, `caida-silbido` ×2, `caida`, `caida-eco`, `muelle`, `boing`, `boing-metal`, `mareo`, `golpe-dibujos`, `punetazo-dibujos`, `punetazo-silbido`, `temblor`, `soplido`, `resbalon`, `giro-dibujos`, `salto-giro`, `salto-tecno`, `salto-juego`, `chirrido` ×2, `juguete`, `dar-cuerda`, `globo-desinflado`, `inflar-globo`, `globo-revienta`, `pasos-tacones`, `sorpresa-dibujos`, `celebracion`, `positivo-dibujos`, `risita`, `risa-dibujos`, `caida-piano`, `trombon-decepcion`, `trombon-triste`, `piano-fallo`, `chiste-malo` ×2, `matasuegras`, `matasuegras-triste`, `fallo-gracioso`, `fallo-melodico`, `fallo` ×2 |
| `publico` (25) | gente: aplausos y vítores (4 s con fundido), risas cortas, «¡oh!» de asombro, abucheo, fuegos artificiales y brindis | `aplausos-suaves`, `ovacion`, `aplausos`, `aplausos-fuertes`, `aplausos-final`, `aplausos-risas`, `vitores-aplausos`, `aplauso-lento`, `palmada`, `risas-aplausos`, `risas` ×2, `risa` ×2, `risa-nino`, `sorpresa` ×2, `vitores` ×2, `grito-victoria`, `decepcion`, `fuegos-artificiales` ×2, `brindis` ×2 |
| `reloj` (28) | tic-tac, temporizadores, cuentas atrás, alarmas, campanadas, timbre de fin (los tic-tac de antes siguen en `ambiente/reloj-*`) | `alarma-musical`, `tictac`, `tictac-lento`, `tictac-pared`, `tictac-temporizador`, `temporizador`, `contador-electrico`, `cuenta-atras-rapida`, `cuenta-atras` ×2, `cuenta-atras-carrera`, `cuenta-atras-pitidos`, `salida-pitidos`, `cuenta-atras-campana`, `mecanismo`, `girar-corona`, `gong`, `campanadas`, `timbre-escuela`, `alarma-despertador` ×2, `alarma-digital`, `alarma-corta`, `alarma-critica`, `alarma-emergencia`, `temporizador-cocina`, `ding-cocina`, `bocina-final` |
| `oficina` (26) | impresora, cinta adhesiva, tijeras, boli de clic, cajón, teléfono, timbres, puertas, llaves, crujidos | `crujido` ×2, `puerta-cerrar`, `clic-metal`, `pestillo`, `corte-cuchillo`, `impresora`, `cinta-adhesiva`, `tijeras`, `boli-clic` ×2, `cajon`, `telefono`, `telefono-antiguo`, `timbre`, `timbre-dingdong`, `timbre-portero`, `llamar-puerta`, `portazo`, `puerta-automatica`, `puerta-chirrido`, `llaves`, `llaves-caen`, `llave-cerradura`, `cerrar-llave`, `silla-cruje` |
| `camara` (11) | obturadores, autoenfoque, objetivo, flashes de prensa, proyector (las capturas de pantalla siguen en `interfaz/captura-*`) | `obturador` ×3, `obturador-largo`, `obturador-objetivo`, `obturador-antiguo`, `enfoque` ×2, `objetivo-cierra`, `flashes-prensa`, `proyector` |

### Lo nuevo en las familias de antes

| Familia | Qué se añade | Nombres nuevos o con más variantes |
|---|---|---|
| `transicion` (63) | más whooshes (aire, corto, largo, grave, tecno, metal, cristal, eléctrico, remolino, doble, triple, micro), latigazos (whip), zooms, barridos, rebobinados, avance rápido, frenazo de cinta, cortinilla de noticias | `subida-ui` ×3, `bajada-ui` ×3, `whoosh-micro` ×4, `whoosh-aire` ×4, `whoosh-corto` ×6, `whoosh-doble`, `whoosh-grave` ×2, `whoosh-largo` ×4, `whoosh-remolino` ×2, `whoosh-subida`, `whoosh-triple`, `whoosh-giro`, `whoosh-metal` ×2, `whoosh-cristal`, `whoosh-electrico`, `whoosh-estatica`, `whoosh-tecno` ×5, `barrido` ×2, `latigazo` ×3, `zoom-entrada` ×2, `zoom-salida`, `zoom-ida-vuelta`, `zoom-aire`, `zoom-tecno` ×2, `rebobinado` ×4, `avance-rapido`, `frenazo-cinta`, `cortinilla-noticias` ×2, `reverse` |
| `impacto` (29) | golpes de cine, puñetazos, bofetada, golpes de madera, metal, cristal, campana y plástico, martillazos, dominó | `punetazo` ×4, `golpe-madera`, `toque-madera`, `golpe-metal` ×3, `toque-metal`, `golpe-cristal` ×3, `toque-cristal`, `golpe-campana` ×2, `golpe-tabla`, `golpe-ligero` ×2, `golpe-cine` ×3, `bofetada`, `golpe-suave`, `golpe-plastico`, `golpe-objeto`, `martillazo` ×2, `domino` |
| `interfaz` (112) | clics de todo tipo, cursor encima, correcto/incorrecto de concurso, logros, avisos, tecleo real, teclas, PIN, pregunta | `subida-tono`, `bajada-tono`, `subida-phaser`, `bajada-phaser`, `tonos` ×2, `fallo-retro` ×2, `atras`, `clic-fino`, `cerrar` ×2, `exito` ×4, `error` ×7, `abrir` ×3, `pregunta` ×2, `scroll` ×2, `seleccion` ×3, `interruptor` ×5, `rasgado`, `clic-suave` ×5, `cursor-encima` ×3, `clic-raton` ×4, `tecleo` ×3, `tecleo-rapido` ×2, `tecla` ×6, `clic-musical` ×4, `ding-agudo`, `ding-grave`, `negativo` ×2, `nota-grave`, `aviso` ×3, `clic-seco`, `clic-burbuja`, `clic-tonal`, `clic-deslizante`, `clic-tecno` ×2, `quitar`, `boton`, `pagina-siguiente`, `pagina-anterior`, `correcto` ×3, `correcto-premio`, `incorrecto` ×4, `notificacion` ×4, `aviso-megafonia`, `ding-ascensor`, `pitido-doble`, `acceso-permitido`, `logro` ×3, `tecleo-lento`, `borrar-texto`, `tecleo-movil` ×2, `pitido-censura`, `pitido-listo`, `zumbador`, `pin` ×2 |
| `texto` (29) | máquina de escribir (tecla, campanilla, retorno), tecleo letra a letra, burbujas y pops, revelados | `blip-retro` ×2, `gota` ×2, `cristal` ×3, `tic`, `tecleo-texto` ×2, `burbuja` ×2, `burbujas`, `pop-electrico`, `pop` ×2, `pop-globo`, `maquina-escribir` ×4, `campanilla-maquina`, `retorno-carro`, `tecleo-digital` ×2, `revelado` ×3, `pops` |
| `dinero` (25) | monedas de premio, contador, caja fuerte, PIN del cajero, campanilla de tienda, fichas, dados, cartera | `fichas` ×3, `dados-agitar`, `dados-lanzar` ×2, `monedas-mano` ×2, `cartera-cae`, `moneda-premio`, `moneda-oro`, `moneda-melodica`, `moneda-girando`, `monedas-magicas`, `moneda-juego` ×2, `premio` ×3, `contador`, `cajero-pin`, `caja-fuerte`, `ding`, `campanilla-tienda` ×2 |
| `papel` (28) | cartas, periódico, hojear, garabato, rotulador, tiza, firma, papelera, abanico de cartas, barajar, abrir un sobre | `abanico-cartas`, `barajar`, `carta` ×3, `deslizar` ×2, `abrir-sobre`, `sacar-cartas`, `libro-abrir`, `hoja` ×3, `periodico-cae`, `periodico`, `hojear`, `garabato`, `roce`, `papelera`, `desenrollar`, `arrugar` ×2, `papeles-caen`, `firma`, `tiza`, `rotulador`, `lapiz`, `boli` |
| `glitch` (22) | glitches de cine y tecno, estática, interferencias, chispas, distorsión, rotura | `glitch-retro`, `glitch-ui`, `glitch-cine` ×2, `glitch-corto` ×3, `glitch-eco`, `glitch-tecno`, `chasquidos`, `zumbido-electrico`, `glitch-electrico`, `fallo-dispositivo`, `rotura` ×2, `interferencia` ×2, `estatica` ×3, `distorsion`, `chispas` |
| `ambiente` (12) | camas de 20 s con fundidos (oficina, calle, ciudad, cafetería, supermercado, sala tecnológica, habitación con reloj) y latidos | `oficina`, `calle-trafico`, `calle`, `calle-gente`, `ciudad`, `cafeteria`, `supermercado`, `interior-gente`, `sala-tecnologia`, `habitacion-reloj`, `zumbido-sala`, `latido` |
### Qué efecto en cada momento de un vídeo moderno

Con la música baja, los efectos llevan el ritmo: casi cada movimiento visible suena, pero corto y por debajo de la voz.
Siguen valiendo las reglas de la sección anterior (el golpe en el fotograma, dos capas como mucho, variar entre 2-3
variantes, contención). `base-*` = cualquiera de sus variantes.

| Momento | Efecto | Nivel bajo la música |
|---|---|---|
| Gancho (primer fotograma) | `impacto/golpe-cine-*` o `cinematico/acento-epico-*`; si es serio, `cinematico/braam-*`; si es tecnológico, `glitch/glitch-cine-*` | medio-alto |
| Antes del revelado | `cinematico/riser-rapido-*` (1 s), `transicion/reverse-*` o `cinematico/subida-grave-*` (corta en seco); acaban en el golpe | medio |
| Revelado (cifra, regla, marca) | `cinematico/golpe-epico-*`, `cinematico/onda-expansiva-*` o `impacto/golpe-cine-*`, y encima `magia/brillo-*` o `magia/destello-*` | medio-alto |
| Tensión de fondo (plazo, Hacienda) | `cinematico/tension-*`, `cinematico/tambores-tension-*`, `reloj/tictac-*` o `ambiente/latido-*` | muy bajo |
| Cada corte | `transicion/whoosh-corto-*`, `transicion/latigazo-*` o, muy rápido, `transicion/whoosh-micro-*` | bajo |
| Cambio de sección | `transicion/whoosh-largo-*`, `transicion/whoosh-grave-*` o `cinematico/swell-*` | bajo-medio |
| Zoom a un dato | `transicion/zoom-entrada-*`; al salir, `transicion/zoom-salida-*`; ida y vuelta, `transicion/zoom-ida-vuelta-*` | bajo |
| Pantalla que se desliza | `transicion/barrido-*`, `transicion/whoosh-tecno-*` | bajo |
| Antes / después, volver atrás | `transicion/rebobinado-*`; «meses después», `transicion/avance-rapido-*` | bajo-medio |
| «Espera», corte en seco | `transicion/frenazo-cinta-*` y silencio (la música se para con él) | medio |
| Noticia, «última hora» | `transicion/cortinilla-noticias-*` | medio |
| Titular o rótulo | `texto/pop-*`, `texto/burbuja-*`; varios a la vez, `texto/pops-*` | bajo |
| Texto que se escribe solo | `texto/tecleo-texto-*` (letra a letra) o `texto/maquina-escribir-*` (una por palabra) y `texto/campanilla-maquina-*` al final | bajo |
| Clic o toque en la app | `interfaz/cursor-encima-*` al llegar el cursor y `interfaz/clic-suave-*` o `interfaz/clic-raton-*` en el fotograma del clic | bajo |
| Escribir | `interfaz/tecleo-*` (ordenador), `interfaz/tecleo-movil-*`, `interfaz/tecla-*` para el enter | bajo |
| PIN, pago, acceso | `interfaz/pin-*`, `dinero/cajero-pin-*`, `interfaz/acceso-permitido-*` | bajo |
| La IA lee o calcula | `tecnologia/analisis-*`, `tecnologia/calculo-*`, `tecnologia/datos-procesando-*`, `tecnologia/escaner-tecno-*` | muy bajo |
| La IA acierta, todo listo | `tecnologia/confirmacion-*`, `tecnologia/objeto-conseguido-*`, `interfaz/correcto-*`, `interfaz/exito-*` | bajo-medio |
| Error, el problema | `interfaz/error-*`, `interfaz/incorrecto-*` (zumbador de concurso), `glitch/fallo-dispositivo-*`, `glitch/rotura-*` | bajo-medio |
| Notificación, mensaje | `interfaz/notificacion-*`, `interfaz/mensaje-*`, `tecnologia/notificacion-tecno-*` | bajo |
| Logro, objetivo cumplido | `interfaz/logro-*`, `magia/logro-magico-*`; en clave de videojuego, `personajes/power-up-*` | medio |
| Dinero que entra | `dinero/moneda-premio-*`, `dinero/moneda-oro-*`, `dinero/premio-*`; cifra que sube, `dinero/contador-*` y `dinero/ding-*` al final | bajo-medio |
| Ahorro guardado, datos seguros | `dinero/caja-fuerte-*`, `tecnologia/bloqueo-*`, `tecnologia/campo-fuerza-*`, `oficina/cerrar-llave-*` | bajo |
| Facturas y papeles | `papel/hoja-*`, `papel/carta-*`, `papel/abanico-cartas-*`, `papel/papeles-caen-*`, `papel/arrugar-*` | bajo-medio |
| Imprimir un tique, firmar | `oficina/impresora-*`; `papel/firma-*`, `papel/boli-*`, `oficina/boli-clic-*` | bajo |
| Foto de un tique | `camara/enfoque-*` 0,3 s antes y `camara/obturador-*` en el disparo | bajo |
| Cuenta atrás, se acaba el tiempo | `reloj/cuenta-atras-*`, `reloj/salida-pitidos-*`; al final, `reloj/alarma-despertador-*`, `reloj/alarma-digital-*`, `reloj/timbre-escuela-*` o `reloj/bocina-final-*` (1-2 s) | medio |
| Personaje 3D que se mueve | `personajes/paso-hormigon-*` (o `paso-madera`, `paso-moqueta`, `paso-cesped`, `paso-nieve`; uno por pisada, alternando variantes), `personajes/salto-juego-*`, `personajes/ropa-*`, `personajes/muelle-*` | bajo |
| Humor, fallo cómico (una vez por vídeo como mucho) | `personajes/trombon-triste-*`, `personajes/chiste-malo-*`, `personajes/caida-silbido-*`, `personajes/boing-*`, `personajes/globo-desinflado-*` | medio |
| «¡Oh!» de asombro | `publico/sorpresa-*` (corto, sin palabras); en dibujos, `personajes/sorpresa-dibujos-*` | bajo-medio |
| Celebración | `publico/aplausos-*` o `publico/vitores-*` (4 s, ya con fundido), `personajes/matasuegras-*`, `publico/fuegos-artificiales-*`, `magia/purpurina-*` | bajo-medio |
| Magia, transformación | `magia/varita-*`, `magia/aparicion-*`, `magia/whoosh-brillo-*`, `magia/destello-*` | bajo |
| Escena con lugar (oficina, calle, cafetería) | `ambiente/oficina-*`, `ambiente/calle-*`, `ambiente/cafeteria-*`… (camas de 20 s con fundidos) | muy bajo, toda la escena |
| Cierre, llamada a la acción | `cinematico/fanfarria-*` si se celebra; si no, `impacto/golpe-cine-*` suave o `interfaz/logro-*` | medio |
### Cómo se prepararon y midieron (para añadir más igual)

- **Formato:** WAV PCM 16 bits, 48 kHz, estéreo, pico a −1 dBFS (como el banco de antes). Los originales mono se
  guardan con los dos canales iguales: el montaje mezcla la pista de efectos con `amix`, que toma la disposición de
  canales del primer efecto, y un primer efecto mono deja **toda** la pista en mono (probado con `acabado.mjs`). Si
  algún día `pistaSfx` fuerza estéreo (`aformat=channel_layouts=stereo`), los mono podrían guardarse en mono.
- **Recorte:** sin silencio al principio (empieza 5 ms antes del primer sonido a −45 dB del pico, con fundido de 2 ms,
  sin comerse el ataque) ni al final (hasta el último sonido a −60 dB del pico + 20 ms, con fundido de 10 ms si se corta
  sonido). Los largos se cortan con fundido (secuencias de 4-8 s; ambientes a 20 s con 0,5 s de fundido). Remuestreo
  con soxr. Cada archivo se lee entero con ffmpeg y se comprueba con ffprobe (códec, 48 kHz, 2 canales, duración).
- **`pico`:** final de la ventana de 10 ms (paso de 5 ms) con más energía, redondeado a 5 ms; con el banco de antes da
  una diferencia mediana de 0. Excepciones: risers, swells y reverse = final de la subida; secuencias (tic-tac, cuentas
  atrás, tecleo, alarmas, aplausos) y braams = primer golpe o arranque.
- **`duracion`:** la del archivo, en segundos.
- **`vol`:** `10^((objetivo − L50) / 20)`, entre 0,03 y 0,9, con L50 = sonoridad K (filtro de BS.1770) máxima en
  ventanas de 50 ms del archivo ya normalizado, y un objetivo por familia sacado del banco de antes (vol × L50 de sus
  archivos): impacto −13, cinematico −14, transicion −21, personajes −22, dinero −22,5, texto −23, papel y oficina
  −23,5, glitch −23,5, camara, magia, publico y ambiente −24, tecnologia y reloj −25, interfaz −26; ambientes continuos
  («camas») −32. Es un punto de partida conservador: en el guion, `vol` manda.
- **Descartes:** duplicados por huella (espectrograma en 32 bandas: parecido ≥ 0,93 con otro del banco o de la tanda;
  de dos casi iguales se queda uno), recorte en el original (tramos de ≥ 3 muestras a fondo de escala) y los que en el
  altavoz de un móvil casi desaparecen (con un paso alto de 250 Hz pierden más de 20 dB; los graves que se quedan dicen
  «capa grave» en su `uso`).
### Fuentes (2026-12-14)

- [Mixkit](https://mixkit.co/free-sound-effects/) (Mixkit Sound Effects Free License): elegidos uno a uno por título en
  sus categorías (whoosh, transition, cinematic, glitch, interface, notification, typewriter, money, paper, office,
  camera, magic, cartoon, crowd, applause, laugh, clock, alarm, ambience…) y bajados uno a uno, con pausa.
- [Kenney](https://kenney.nl) (CC0): Impact Sounds, Sci-Fi Sounds, Digital Audio, Interface Sounds, UI Audio, Casino
  Audio y RPG Audio.
- [OpenGameArt](https://opengameart.org), solo páginas con CC0 como única licencia: teclado de Unicae Games, swishes de
  artisticdude, sonidos de interfaz de Robin Lamb (muestras de VCSL y VSCO 2 CE) y el whoosh de aire de pyranostudios.
- Mirado y no usado: [99Sounds](https://99sounds.org/license/) (libre de derechos y sin atribución, pero la descarga
  pasa por Gumroad y pide un correo) y los «jingles» musicales de Kenney (son música, no efectos). Un «wow» hablado no
  apareció en ninguna fuente libre sin atribución: lo cubren los «¡oh!» de `publico/sorpresa-*`.
