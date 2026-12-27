# La fábrica: cómo se hace un vídeo de Nokfi, de la idea a la entrega

> El camino completo, las herramientas y las reglas que se miden. Todas las órdenes se lanzan **desde `marketing/`**.
> Cómo se hace bien (ganchos, guion, edición, sonido): [`OFICIO.md`](OFICIO.md). Recetas aprobadas:
> [`MODELOS.md`](MODELOS.md). En qué punto está cada vídeo: [`ESTADO.md`](ESTADO.md). Publicar: [`PUBLICAR.md`](PUBLICAR.md).
> Si algo de aquí choca con otro documento, manda lo más reciente de Mario.

**Calidad antes que cantidad** (Mario, 2026-12-10): pocos vídeos, de edición experta. Un vídeo no pasa de paso si no
cumple la condición de salida del suyo.

---

## 1. Decisiones fijas de Mario

| Regla | Desde |
|---|---|
| El vídeo resuelve un problema del espectador; la app es prueba breve o mención al final. En las **réplicas** de un anuncio que Mario elige, la app puede ser protagonista | 2026-12-05 · 2026-12-10 |
| Sin caras, manos ni personas reales; sin imágenes generadas | 2026-12-03 |
| Subtítulos contrastados en la mitad superior; nada superpuesto; texto legible | 2026-12-02 |
| Colores Nokfi: blanco, azules, gris y negro (sin fondos amarillos, rojos, verdes ni morados; sellos azules) | 2026-12-02 |
| Texturas realistas, animación cuidada, algo cambia en pantalla cada 1,5 s | 2026-12-02 |
| Voz siempre (ElevenLabs, la locuta Mario), salvo los modelos A (música y efectos) | 2026-12-03 |
| Temas variados (también API, MCP, agentes, n8n, webhooks) y **estilos variados** en los sin voz | 2026-12-03 · 12-07 |
| M3 (noticia con datos) es el que menos gusta: usarlo poco | 2026-12-03 |
| Música solo con licencia comercial y fuera de Content ID ([`licencias.md`](licencias.md)); se descarga solo con su visto bueno | 2026-12-06 |
| Solo funciones que existen; la app solo en la **réplica local** con la cuenta de demo; nunca producción ni datos reales | siempre |
| Cifras con fuente oficial (BOE, AEAT, INE…) apuntada en el plan; no se atribuyen titulares a medios reales | siempre |
| No «corregir» por cuenta propia las fechas de VERI*FACTU, el tope de 2.000 € ni el 130 al 19 % | 2026-12 |
| Lotes pequeños con visto bueno antes del siguiente; Mario tiene la última palabra | 2026-10 |
| `publicar/para-subir/` y Buffer no se tocan; sube él, a mano, uno al día y nunca en ráfaga | 2026-10 |
| Todo gratis; la voz es la única herramienta de pago. No iniciar sesión en redes, no resolver CAPTCHA, no descargar vídeos ni audios sin su visto bueno, nada de `yt-dlp` | siempre |
| Sin límites de rendimiento en el PC nuevo (12 núcleos, 14 GB): ni `taskset`, ni `-threads 2`, ni pausas | 2026-12-10 |
| Subagentes solo si Mario los pide; sin worktree y sin commits (los hace la sesión principal) | 2026-12-05 |
| Nunca claves, contraseñas ni el contenido de un `.env` (tampoco `publicar/.env`) | siempre |

## 2. Qué es un vídeo top

| # | Criterio | Cómo se mide |
|---|---|---|
| 1 | **Gancho en 1-2 s** | En el fotograma 1 ya hay cifra, objeto o pregunta legible y algo se mueve. La voz empieza antes de 0,5 s |
| 2 | **Problema real** | Una escena que el espectador ha vivido. Nunca «mira la app» |
| 3 | **Regla de una línea** | Una frase que se puede usar hoy sin Nokfi («Si el IVA va incluido, divide entre 1,21») |
| 4 | **Nokfi al 70-85 %** | Una grabación de 2-3 s (2-3 apariciones breves como mucho). Los A y las réplicas, como diga su plan |
| 5 | **Duración** | Con voz 22-30 s (S: 22-25 s); sin voz 12-30 s; V hasta 45 s; réplica de anuncio 40-50 s |
| 6 | **Algo cambia cada 1,5 s** | Escena nueva cada 2-4 s; golpe, entrada, rótulo o subtítulo entre medias |
| 7 | **Subtítulos** | Contrastados, en la mitad superior (franja 290-420 px), palabra que suena resaltada |
| 8 | **Nada superpuesto** | `con-voz.mjs --solapes` sin avisos; en `sin-voz.mjs`, a ojo en la hoja de fotogramas |
| 9 | **Volumen** | Mezcla final −14 a −16 LUFS integrados, pico ≤ −1 dB |
| 10 | **Cifras verdaderas** | Fuente oficial en el plan, la cuenta cuadra en pantalla, rótulo con el alcance («Ejemplo · IVA general del 21 %») |
| 11 | **Llamada social** | «Envíaselo a quien…», «comenta antes de mirar». Nunca «descárgate» |
| 12 | **Distinto del anterior** | Otro modelo o, al menos, otro truco y otro gancho |

---

## 3. Mapa de carpetas

```
marketing/
├── README.md                 entrada: mapa y flujo en una página
├── CLAUDE.md                 cómo trabaja Claude aquí (local, fuera de git)
├── workflow/                 el workflow de n8n: COMO-SE-USA.md · n8n.sh · flujos/ (fabrica, investigar,
│                             registrar) · pasos/ (un script por paso) · encargos/ (lo que se le pide a Claude) ·
│                             node_modules/ y datos/ (n8n y su base de datos, fuera de git)
├── fabrica/                  el motor (nada de herramientas de vídeo fuera de aquí y de workflow/)
│   ├── montar/               sin-voz.mjs (sin voz, anuncios y a medida) · con-voz.mjs (con voz) · acabado.mjs (acabado
│   │                         y efectos) · medida.js (utilidades de los vídeos a medida)
│   │   ├── piezas/sin-voz/   pagina.html · v1-v4.js (cada versión se añadió sin tocar la anterior)
│   │   ├── piezas/con-voz/   pagina.html · v1-v6.js
│   │   └── plantilla/        escena.html + guion.json de partida de un vídeo a medida
│   ├── cine/                 cine.py (piezas 3D de Blender) · render.py (lo lanza sin-voz.mjs) · plantilla/
│   │                         (escena3d.py + escena.html de partida de un vídeo cinematográfico)
│   ├── grabar/               grabar-clips-hd.js (clips de la app) · demo-navegador.mjs (demo real de una sola toma)
│   ├── voz/                  decir.py · partir_audio.py · revisa_audio.py · requirements.txt · .venv/
│   └── package.json          playwright-core
├── biblioteca/               todo lo recopilado, cada parte con su índice
│   ├── musica/               indice.json (en git: licencia, Content ID, BPM, golpes, estado) · pistas/ (mp3, fuera de git)
│   ├── sfx/                  indice.json (en git) · propios/ (6 sintetizados, en git) · banco/<familia>/ (grabados, fuera)
│   ├── referencias/videos/   <plataforma>-<tema>/ficha.md (en git) + video.mp4 (fuera) · README.md (índice)
│   ├── referencias/prompts/  copia del repositorio awesome-opus5-5-videos (fuera de git)
│   ├── grabaciones/<biblio>/ grabaciones de la app: grabacion*.json en git, vídeos fuera (agentes, anuncio, app-general,
│   │                         automatizaciones, desarrolladores, ia)
│   ├── fuentes/              Plus Jakarta Sans (la de la marca) y 32 familias más, cada una con su licencia; índice en indice.json
│   └── texturas/             grano.png
├── videos/                   UNA carpeta por vídeo, dentro del paso del flujo en que está
│   ├── 1-ideas/<id>/         entrada y brief (referencia/ fuera de git)
│   ├── 2-preparados/<id>/    brief aprobado: se programa la escena
│   ├── 3-montados/<id>/      montado y con el control pasado; espera el visto bueno de Mario
│   └── 4-aprobados/<id>/     aprobado por Mario (⭐ = favorito, en ESTADO.md)
├── docs/                     FABRICA (esto) · OFICIO · MODELOS · PUBLICAR · ESTADO · licencias
│   └── investigacion/        UN archivo por tema, en mayúsculas, que el workflow usa y amplía: MUSICA · EFECTOS ·
│                             EDICION · REFERENCIAS · TEMAS (nada de archivos por ronda o por encargo)
├── textos-voz/               una carpeta por vídeo: <id>/<id>.txt (texto de la voz) y su audio <id>/<id>.mp3 (fuera de git)
└── publicar/                 REGISTRO.md + registro.json (cómo le ha ido a lo publicado) · viaje.mjs (modo viaje de
                              Buffer) · .env (fuera de git) · historial/ · para-subir/ · subidos/
```

**Dentro de la carpeta de un vídeo** (`videos/<paso>/<id>/`), siempre los mismos nombres:

| Archivo | En git | Qué es |
|---|---|---|
| `entrada.md` | sí | lo que pasó Mario (método y texto, tal cual) |
| `plan.md` | sí | brief: investigación + plan de edición + notas de montaje |
| `guion.json` | sí | lo que lee el montador |
| `escena.html` | sí | la página del vídeo a medida (`window.pinta(t)`) |
| `escena3d.py` | sí | la escena 3D de un vídeo cinematográfico (Blender, con `fabrica/cine/cine.py`) |
| `registro.md` | sí | bitácora del workflow: un renglón con fecha por paso |
| `referencia/` | no | el vídeo que se replica y su análisis en bruto (fotogramas, transcripción) |
| `voz/` | no | `voz.wav`, `tiempos.json` (palabra a palabra), `externa.json`, `revision.json`, `frases/NN.wav` |
| `entrega/` | no | `video.mp4`, `portada.png`, `texto.txt`, `titulo.txt`, `portada-ms.txt` (`sin-voz.mjs`: también `video-sin-musica.mp4` y, con `--voz`, `video-con-voz.mp4`) |
| `pruebas/` | no | `fotos/` de `--foto`, `hoja.jpg` (hoja de contactos), `control.json`, `claude-sesion.json` |

Un vídeo **cambia de paso moviendo su carpeta entera** (el workflow lo hace con `node workflow/pasos/mover.mjs
<número> <paso>`). Las órdenes aceptan la carpeta del vídeo, así que no hay rutas que tocar.

**Nombres:** `<número>-<descripción>` (`056-del-caos-a-nokfi`, `060-iva-incluido`), con el número de tres cifras único
en toda la fábrica (lo comparte `publicar/para-subir/`, que llega al 017). El siguiente lo da
`node workflow/pasos/nuevo.mjs`. Los modelos (M1-M5, A, S, G, R, X…) son recetas, no parte del nombre: van en
`MODELOS.md` y en el `plan.md`.

---

## 4. El flujo, paso a paso

Lo lleva el **workflow** (flujo «Fábrica» de n8n, [`workflow/COMO-SE-USA.md`](../workflow/COMO-SE-USA.md)): cada caja
de abajo es un paso suyo (`workflow/pasos/`) o un encargo a Claude (`workflow/encargos/`), con una parada para Mario
después del brief, del borrador y de la versión final. Lo de este apartado es lo que se hace en cada paso, también a mano.

```
1 idea o réplica ─► 2 investigación ─► 3 preparación (plan de edición) ─► 4 montaje ─► control ─► entrega ─► Mario ─► publicar
   videos/1-ideas                          videos/2-preparados            videos/3-montados                    4-aprobados
   (nuevo.mjs)        (encargo brief)       (encargo escena)               (montar.mjs)   (control.mjs)        (mover.mjs, guardar.mjs)
```

### Paso 1 · Idea o vídeo que replicar

- **Idea:** del [banco de problemas](investigacion/TEMAS.md), del [inventario de la IA](investigacion/TEMAS.md),
  de los [temas pendientes](MODELOS.md#temas-pendientes-de-contar-mario-2026-12-03) o de un vídeo viral (en la práctica
  YouTube Shorts: TikTok sin sesión no deja buscar). Antes de proponer, buscar el tema en [`ESTADO.md`](ESTADO.md) y en
  [`TEMAS.md`](investigacion/TEMAS.md): **no repetir** truco ni enlace.
- **Réplica:** los vídeos de otros que se encuentran se guardan primero en [`biblioteca/referencias/videos/`](../biblioteca/referencias/videos/README.md) (una
  ficha por vídeo). Cuando Mario elige uno, se crea `videos/1-ideas/<id>/referencia/` y se deja ahí el vídeo.
- **Sale cuando:** el problema (o la promesa de la réplica) cabe en una frase.

### Paso 2 · Investigación

Va a la parte «1 · Investigación» del `plan.md`.

- **Desmontar la referencia**, si la hay, sin descargar nada nuevo (el vídeo lo trae Mario):
  ```bash
  R=videos/1-ideas/<id>/referencia
  ffprobe -hide_banner $R/<video>.mp4                                         # medidas, fps, duración
  ffmpeg -hide_banner -i $R/<video>.mp4 -vf "fps=2,scale=270:-1,tile=8x8" $R/hoja-%02d.png   # hoja de fotogramas (0,5 s)
  ffmpeg -hide_banner -i $R/<video>.mp4 -vf "select='gt(scene,0.25)',showinfo" -an -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'  # cortes
  ffmpeg -hide_banner -nostats -i $R/<video>.mp4 -af ebur128=peak=true -f null - 2>&1 | tail -12        # volumen
  fabrica/voz/.venv/bin/python fabrica/voz/revisa_audio.py --transcribe $R/<video>.mp4               # texto con tiempos
  ```
- **Escribir la mecánica segundo a segundo:** qué se ve, qué se dice, cuánto dura cada plano, tipografía, color,
  movimiento de cámara, transiciones, efectos de sonido, música, y **por qué engancha**.
- **Pasarlo a Nokfi:** cada función que se cite, comprobada en el código (`grep`) o en `docs/api.md` (archivo y línea),
  con su plan (Gratis, Pro, Max). Cada cifra, con fuente oficial y fecha de lectura. Lo que no exista en Nokfi se quita
  o se dice de otra forma; no se inventa.
- **Sale cuando:** cada función y cada cifra tiene su comprobación.

### Paso 3 · Preparación: el plan de edición

Va a la parte «2 · Preparación» del `plan.md` y la carpeta pasa a `videos/2-preparados/`. Plantilla real:
[`060-iva-incluido/plan.md`](../videos/2-preparados/060-iva-incluido/plan.md). Lleva:

1. Modelo y montador; duración; en qué segundo entra Nokfi.
2. Zonas de pantalla (subtítulos 290-420 · título ≈ 440-600 · escena 600-1500 · rótulo fijo ≈ 1530; nada importante
   en los 220 px de arriba ni en los 400 de abajo).
3. Guion **segundo a segundo**: textos exactos de pantalla y qué frase de voz cubre cada tramo.
4. Grabaciones necesarias (pantalla, datos que se escriben, tema claro u oscuro, vista de escritorio o de móvil).
5. Piezas del montador que usa (y las que hay que construir).
6. Fuentes de cada cifra con enlace y fecha; la cuenta completa.
7. Texto de la publicación con 3-5 etiquetas.
8. Si lleva voz: **el texto exacto de la voz**, en `textos-voz/<id>/<id>.txt` (§5).

- **Sale cuando:** no repite un vídeo aprobado, cumple §1 y §2 y Mario ha visto el texto de la voz.

### Paso 4 · Montaje

1. **Voz** (si lleva): §5.
2. **Grabaciones** de la app: §6. Se mira un fotograma de cada plano antes de usarlo.
3. **`guion.json`**: se parte de uno aprobado del mismo modelo y se copia a la carpeta del vídeo (§7).
4. **Fotos sueltas, solapes y vídeo entero**, en ese orden (§7). Los cambios se agrupan: nunca una pasada completa por un detalle.
5. **Control de calidad** (§8) y **entrega** en `entrega/`.
6. Notas de montaje en la parte «3 · Montaje» del `plan.md`: duración, LUFS, comprobaciones, cambios respecto al
   plan y **defectos pendientes numerados**. La carpeta pasa a `videos/3-montados/` y se actualiza [`ESTADO.md`](ESTADO.md).
7. Mario lo ve. Si lo aprueba, pasa a `videos/4-aprobados/`; a `publicar/para-subir/` solo lo lleva él (o lo pide él).

---

## 5. Voz

- Dos voces, a elegir en «Nuevo vídeo» (opción «Voz»; también «Sin voz»):
  - **ElevenLabs**: «Martin Osborne – Deep and Passionate» con el plan comercial de Mario; ajustes en
    `textos-voz/VOZ.txt`. La locuta Mario, fuera.
  - **Local** (solo en inglés: en español pronuncia mal, Mario 2026-12-15): `fabrica/voz/decir.py <número|id> --idioma en`
    la genera en este ordenador, gratis, y deja `textos-voz/<id>/<id>.wav`. Motor y voces: [`investigacion/VOZ.md`](investigacion/VOZ.md).
  Publicaciones marcadas como contenido con IA.
- **Cómo se escribe el texto** ([`OFICIO.md`](OFICIO.md), «Cómo se escribe para la voz» y lecciones V1-V10): una idea por
  línea (cada línea será un subtítulo) y cada línea acaba en punto; números **escritos como se dicen** («ochocientos
  veintiséis con cuarenta y cinco», la cifra exacta va en pantalla); tras «:» hay pausa; rutas de menú como se hablan
  («Finanzas e Impuestos»); «Nokfi» al final de una frase corta.
- **Una carpeta por vídeo:** `textos-voz/<id>/` con el texto `<id>.txt` (lo escribe el brief; una frase por línea; en ElevenLabs, una etiqueta
  de tono opcional al principio de la línea, como `[calm]`, que no se dice). El audio va en la misma carpeta con el mismo nombre:
  `textos-voz/<id>/<id>.mp3` (o .wav, .m4a…), uno solo. **Un texto ya locutado no se reescribe**: el audio se corta contra
  ese texto exacto; si cambia, se vuelve a locutar (la voz local se rehace sola: `workflow/pasos/voz.mjs`).
- **Elegir toma** (si hay varias): transcribir cada una y quedarse con la que dice bien **todas las cifras y «Nokfi»** (`partir_audio.py <id> <toma> --prueba` con cada una). La elegida se queda como `textos-voz/<id>/<id>.mp3`; las demás, en la misma carpeta como `<id>-2.mp3`… (no cuentan: solo vale el audio con el nombre exacto).
- **Partir** (primero en prueba; busca solo la carpeta del vídeo en `videos/*/`):
  ```bash
  fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py <número|id> [audio] [--idioma en] --prueba
  fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py <número|id> [audio] [--idioma en]
  fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py --retoque <id> <nº de frase> <audio> ["texto nuevo"]  # cambiar una frase
  fabrica/voz/.venv/bin/python fabrica/voz/revisa_audio.py <id>                                                     # revisar otra vez
  ```
  Deja en `videos/<paso>/<id>/voz/` el `voz.wav`, `tiempos.json` (cada palabra), `externa.json`, `revision.json` y
  `frases/NN.wav`. Una frase reconocida por debajo del 80 % marca el vídeo como **DUDOSO**: no pasa a montaje.
- **Sale cuando:** ninguna frase dudosa y revisados los avisos «sin pausa antes de la frase N» y «pausa abierta tras :».

## 6. Grabaciones de la app

- **Solo en la réplica local** con la cuenta de demo (`backend/scripts/demo-account.js`): base de datos propia en
  `/tmp`, datos inventados, sesión por token. Nunca producción.
- Cada **biblioteca** es una carpeta `biblioteca/grabaciones/<biblioteca>/` con su `grabacion.json` (en git) y los
  `<clip>.mp4` + `<clip>.json` que salen (fuera de git). Bibliotecas: `desarrolladores`, `agentes`, `ia`, `app-general`, `automatizaciones`, `anuncio`.
- Graban fotograma a fotograma con reloj virtual: el resultado es el mismo aunque el PC vaya cargado.
  ```bash
  HD_TEMA=light node fabrica/grabar/grabar-clips-hd.js biblioteca/grabaciones/<biblioteca>/grabacion.json [clip]
  ```
  Pantalla Agentes: `"agente": { "niveles": {…}, "maximo": 500, "pendiente": true }` en el `grabacion.json` crea antes
  de grabar el agente de ejemplo («Mi agente», clave de prueba; `pendiente` deja un permiso por aprobar) y graba con
  la app del repo, que es la que tiene Agentes: compílala antes como en producción
  (`cd ../frontend && VITE_API_URL=/api npm run build`); sin esa variable sale «No podemos conectar con Nokfi».
  Escriben junto a su `grabacion.json` (o en `HD_SALIDA` si se da). Variables: `HD_TEMA` (`dark` | `light`), `HD_FPS`
  (60; las bibliotecas A van a 30), `HD_CODEC`. Pasos del guion de grabación: `ir`, `esperar`, `tocar`, `escribir`,
  `elegir`, `bajar`, `subir`, `leer`, `marca`, `adjuntar` (rutas relativas al `grabacion.json`). Vista en el propio
  `grabacion.json`, del guion o de cada clip: `"vista": { ancho, alto, escala, tema, fps, movil }` (móvil 390×844 a escala 2;
  escritorio 1280×800 a escala 1,5 con `movil: false`; ancho × escala tiene que salir par). `preparar` hace llamadas a la
  API de la réplica antes de grabar (emitir una factura de ejemplo) y lo guardado se usa en las rutas (`{f1.id}`). Con
  `preparar` que pone fechas, dar `SHOTS_DATE=AAAA-MM-DD` (si no, la réplica vive el 2026-09-29 y rechaza fechas futuras).
  `"cajas": { "<nombre>": "<selector>" | ["<selector>", …] }` en un clip: tras cada paso (y al final) se mide la caja
  del primer elemento visible de cada selector de Playwright (con varios, la unión) y se guarda en el `<clip>.json` como
  `"cajas": [{ t, c: { <nombre>: [x, y, ancho, alto] } }]`, en píxeles de la grabación. Las usa el estilo «anuncio» para
  recortar elementos reales; medir no cambia ningún fotograma.
- `grabar-clips-hd.js` usa por defecto el `demo-account.js` de la copia de trabajo local
  `.claude/worktrees/agent-ae24e263f5a0b5f13` (lleva `SHOTS_DATE`: la cuenta de demo vive en el día de la grabación;
  **eso no va a GitHub**). Otra copia: `DEMO_ACCOUNT=/ruta/demo-account.js`.
- Un plano de «resultado» empieza con la cifra ya completa (lección I6). Sin avisos, sin pantallas vacías, sin nombres
  reales (lección I5), IBAN siempre enmascarado.
- **Sale cuando:** existen `<clip>.mp4` y `<clip>.json` y se ha mirado un fotograma de cada uno.

### Demo real en el navegador, de una sola toma (`demo-navegador.mjs`)

Para enseñar un programa o una web de principio a fin (n8n, un formulario, la app) sin cortes y **sin usar el ratón ni el
teclado del PC**: abre un Chromium propio y le manda los clics y las teclas por dentro. La flecha y el aro del clic los dibuja
la página, y los fotogramas los da el navegador, así que no salen avisos ni otras ventanas. Va en tiempo real a 30 fps, en
horizontal (1600×900) o en vertical nítido (1080×1920). Así se hizo el vídeo con el que n8n revisa el nodo de Nokfi (2 min 44 s,
2026-12-27), que a Mario le encantó.

```js
import { abrir, grabar, manos, rotular } from '/ruta/a/nokfi/marketing/fabrica/grabar/demo-navegador.mjs';
const { navegador, pagina } = await abrir();                          // vertical: abrir({ ancho: 360, alto: 640, escala: 3 })
await pagina.goto('http://localhost:4106/login');                     // la réplica local
const m = manos(pagina, 1), toma = await grabar(pagina, 'toma.mp4');  // para ensayar deprisa: manos(pagina, .35)
toma.marca('1 · Escribir el email');
await m.pulsar(pagina.locator('input').first()); await m.escribir('demo@example.com');
toma.marca('2 · Ver los planes');
await m.pulsarHasta(pagina.getByText('Ver planes y precios'), pagina.getByText('Paquetes de créditos'));
await m.rueda(600); await m.pausa(2000);
await toma.parar(); await navegador.close();
await rotular('toma.mp4', 'final.mp4', 'Datos de ejemplo');           // opcional: banda debajo con el paso que se ve
```

- **El guion de cada demo es de un solo uso:** va en `~/.cache/nokfi-<tarea>/`, no en el repo.
- **Ensayar antes:** sin ventana y deprisa hasta que salga entera; luego una vez a ritmo 1; después, la buena.
- **Cada clic comprueba su efecto** (`pulsarHasta`). Si la página se repinta justo entonces, el clic se pierde, y en una toma
  sin cortes no hay arreglo.
- **Claves y contraseñas, nunca en el guion:** `abrir({ visible: true })` abre la ventana a pantalla completa, la toma espera en
  el campo y Mario pega con Ctrl+V. Comprobar en los fotogramas que solo se ven puntos.
- **Que se lea:** apartar la flecha del texto y dejar de 2 a 4 segundos en cada resultado.
- **Si sale una IA contestando:** los modelos gratuitos de OpenRouter se saturan a ratos (error 429). Probar varios justo antes
  y pedir la respuesta corta para que quepa en pantalla.
- **Sale cuando:** se ha mirado a tamaño real un fotograma de cada paso.

## 7. Montadores

```bash
# Con voz (M, S, V, G): guion con "piezas": "v3"
node fabrica/montar/con-voz.mjs videos/<paso>/<id> --foto 0.5 4 9 15 21   # fotos sueltas → pruebas/fotos/
node fabrica/montar/con-voz.mjs videos/<paso>/<id> --solapes               # revisor de solapes
node fabrica/montar/con-voz.mjs videos/<paso>/<id>                         # vídeo entero → entrega/
node fabrica/montar/con-voz.mjs videos/<paso>/<id> --rehacer-sonido        # solo el sonido

# Sin voz (A) y anuncios con voz en off: mismo esquema, sin --solapes
node fabrica/montar/sin-voz.mjs videos/<paso>/<id> --foto 0.5 3.2 9.6
node fabrica/montar/sin-voz.mjs videos/<paso>/<id>
node fabrica/montar/sin-voz.mjs videos/<paso>/<id> --voz          # versión con voz → solo entrega/video-con-voz.mp4
```

| Montador | Archivos | Qué tiene |
|---|---|---|
| `con-voz.mjs` | `piezas/con-voz/pagina.html` + `piezas/con-voz/v1.js` (M1-M5 v3), `v2.js` (lote 7), `v3.js` (V1, V2), `v4.js` (lotes 09-10: `opciones`, `linea`, `plano`, `objeto`, `apunte`, `tacha` con `rect`, complementos del `palito`), `v5.js` (lote 11: `opciones` con `activa`, `hojaCalculo`, `mesa`, `movil` con pantallas), `v6.js` (G1-G3: poses `grita`, `cortocircuito`, `respira`, `duerme` y efectos de tensión) | Tiempos por **ancla** de la voz: `"3"` (empieza la frase 3), `"3$"` (acaba), `"4/palabra"`, `"2+0.4"`. La palabra va como la escribió Whisper (cifras en número). Lee `voz/voz.wav` y `voz/tiempos.json` de la carpeta del vídeo. Opciones `--foto t…`, `--solapes`, `--rehacer-sonido`, `--tiempo` |
| `sin-voz.mjs` | `piezas/sin-voz/pagina.html` + `piezas/sin-voz/v1.js` (A2-A4) + `piezas/sin-voz/v2.js` (A5-A10) + `piezas/sin-voz/v3.js` (A11-A14; solo con `"estilo"`) + `piezas/sin-voz/v4.js` (anuncio: mockups, texto cinético, tarjetas 3D; solo con `"estilo":"anuncio"`) | Tiempos en segundos o al ritmo de la música (`pulso`). Efectos sintetizados. Voz en off opcional (`"voz"`: lee `voz/voz.wav` y baja la música debajo). Saca `video.mp4` y `video-sin-musica.mp4`. Con `--voz` (voz partida en `voz/`, aunque el guion no lleve `"voz"`) dura lo que la voz (o `"totalVoz"`) y saca solo `video-con-voz.mp4`, sin tocar los otros dos: la entrega tiene las tres versiones. Opción `--foto t…` |

Estilo «anuncio» (`piezas/sin-voz/v4.js`, réplicas de anuncio; ejemplo: `videos/3-montados/033-un-solo-trabajo/guion.json`):
escenas `papeles`, `palabra`, `marca`, `dispositivo`, `dos` y `cta`. Titular con `lineas` / `lineasAbajo`
({ t: "Tu **IVA**…", en, hasta }), `seccion: "azul"`, `pie`, `camara`. Todos los tiempos de dentro de una escena cuentan
desde su inicio. Sonido: `entraMusica` en la escena donde entra la música, `musicaAntes` (volumen de la música apagada
de antes), `fx` por escena, ganancia fija a `lufs`. Con `"voz": true` las escenas se colocan por `frase` (ver la
cabecera de `sin-voz.mjs`).

`dispositivo`: `disp` (`portatil` | `movil`), `clip`, `desde` (segundo o marca), `entra` (0,3), `zoom` (acercamiento
de la cámara a la primera tarjeta: 1,6 portátil, 1,12 móvil; 0 = sin acercamiento) y `saca`, las tarjetas que saltan de
la pantalla. Cada tarjeta: `en`, `hasta`, `seg` (segundo o marca del clip, `"a+0.8"`, del que sale la imagen),
`crop` y, opcionales, `turno`, `fila`, `ancho`, `giro`, `inclina`, `radio`, `a`.
- `crop: { "caja": "<nombre>", "margen": 12 }` recorta la caja real de un elemento (medida por el grabador, `cajas`
  del `grabacion.json`, en el primer momento ≥ `seg`) con un margen en píxeles CSS de la app; `margen` puede ser
  `[arriba y abajo, lados]` cuando hay otro texto muy cerca. Sigue valiendo `crop: [x, y, ancho, alto]` en píxeles de la
  grabación. Si falta la caja, el montaje se para con un aviso.
- Las tarjetas se colocan solas: cada `turno` (0 por defecto) se maqueta aparte; dentro, una fila por tarjeta salvo
  las que comparten `fila`. Llenan el ancho útil sin pasar de 1,3 px de lienzo por px de grabación ni de `ancho`, y se
  centran en la zona del objeto. Con `a: { x, y, w }` manda el guion.

Zonas del estilo anuncio (lienzo 1080×1920; constantes `Z` de `piezas/sin-voz/v4.js`):

| Zona | Dónde | Regla |
|---|---|---|
| Interfaz de TikTok | arriba hasta 150; abajo desde 1490; derecha desde x = 960 | nada importante |
| Titular | desde y = 250 (`yTitulo`) | manda: más peso (800, 74-84 px, sombra) y entra primero |
| Separación | 72 px bajo la última línea del titular | nunca la cruza nada |
| Objeto | del final de la separación a 1410; x de 120 a 960 | dispositivo y tarjetas; el dispositivo se desvanece por arriba y por abajo de la zona |
| Rótulo (`pie`) | 1436 | pequeño, en píldora |

Orden de entrada: titular (0,1 s) → dispositivo (0,3 s) → la cámara se acerca a la caja de la primera tarjeta →
salta la tarjeta (≥ 1,35 s, cuando el titular ya se ha leído) y el dispositivo se aleja, se oscurece y se desenfoca.
La tarjeta queda en su propio plano: borde fino azul, sombra larga, radio 22, leve inclinación que flota.

Campos comunes del guion: `biblio` (biblioteca de grabaciones), `musica` (archivo de `biblioteca/musica/pistas/`),
`acento`, `titulo`, `cierre`. Poses del `palito`: neutro, espera, habla, contento, senala, triste, sorpresa, cruza,
telefono, relax (`piensa`, `ok` y `duda` son de la mascota). Detalle de las piezas de los lotes 09-12 en el anexo.

**Acabado «pro» (`acabado.mjs`; vale en los dos montadores). Desde 2026-12-13 es el normal:** un guion sin `"acabado"`
sale con el preset «pro»; `"acabado": false` lo quita (los vídeos de `4-aprobados` lo llevan para salir idénticos, byte
a byte, a su entrega). Cuesta tiempo: 033 (44 s) tarda unos 27 min. Los efectos de la biblioteca y el ducking siguen
siendo opt-in.

| Campo | Qué hace |
|---|---|
| `"acabado": "pro"` (o sin campo) | Desenfoque de movimiento (8 subfotogramas), captura PNG, curva que abre las luces, saturación +6 %, viñeta 0,2 (0 en `tema: "claro"`), nitidez de texto (CAS 0,35, solo luma) y exportación para TikTok/Reels: H.264 High 4.1, CRF 15 con tope de 16 Mb/s, GOP de 2 s, `yuv420p` BT.709 de rango limitado y bien etiquetado, `+faststart`, AAC 256k. Por partes: `{ "preset": "pro", "vineta": 0, "nitidez": 0.2, "gradacion": false, "crf": 16, "captura": "jpeg" }` |
| `"desenfoque": N` | Solo el desenfoque: N subfotogramas (2-16) en medio fotograma de obturador (`"obturador": 0.5`), promediados. Lo quieto queda igual; lo rápido deja estela. Pocos subfotogramas (4) se ven «a saltos» en los movimientos más rápidos: 8 es el valor bueno. Tarda N veces más en pintar |
| `"sfx": [{ "t": 7.2, "s": "riser", "vol": 0.22 }]` | Efectos de la biblioteca (`biblioteca/sfx/`: `whoosh`, `pop`, `clic`, `golpe`, `riser`, `tic`). **`t` es el instante del golpe** (centro del whoosh, final del riser), no el comienzo. `"cada": 0.08, "hasta": 9.1` lo repite (contador). En `con-voz.mjs`, `t` admite anclas de la voz (`"3/doscientos"`); en los vídeos a medida de `sin-voz.mjs`, `t` y `hasta` admiten anclas de frase (`"3"`, `"3+0.4"`, `"3-0.1"`: el comienzo de la frase 3 con voz y `"marcas"[2]` sin ella), así cada efecto cae en su sitio en la versión con voz y en la de música. Si con voz el golpe va a una palabra que cae en otro sitio, `"tVoz"` / `"hastaVoz"` dan su instante solo en la versión con voz (`{ "t": "9+1.25", "tVoz": "9+1.87", … }`) y la página hace lo mismo con `DATA.voz` |
| `"sfxAuto": true` | (`sin-voz.mjs`) efectos por evento de escena: `transicion` (whoosh), `titular` (pop por línea con `en`), `salto` (tarjeta que sale de la pantalla), `golpe` (palabra o cifra gigante, cierre) y `contador` (tic por número de `cuenta`). Por partes: `{ "transicion": false, "titular": "pop" }` |
| `"sfxBiblioteca": true` | Los efectos de siempre (`zas`, `paso`, `barrido`, `pop`, `clic`, `golpe`, `impacto`, `tic`…) suenan con la biblioteca nueva, alineados por su golpe |
| `"ducking": true` | La música se aparta bajo la voz y los efectos (compresor con llave, 4:1). `{ "umbral": 0.03, "ratio": 4, "ataque": 15, "suelta": 300 }` |
| `"volSfx"` | Volumen de toda la pista de la biblioteca (1) |
| `"techoSfx": -9` | (`sin-voz.mjs`) Limita los picos de la pista de efectos 9 dB por debajo del más alto antes de mezclar, sin tocar su cuerpo: el limitador final deja de hundir la música en cada golpe seco. Con efectos seguidos, esto en vez de `"ducking"`, que hace subir y bajar la música (OFICIO V12) |

Con cualquier campo de sonido nuevo, `sin-voz.mjs` mezcla siempre con **ganancia fija** (también los estilos que antes usaban
`loudnorm`). Las fotos de `--foto` con acabado salen en PNG y ya llevan desenfoque y acabado. Para probar una versión
«pro» sin tocar el guion aprobado: copiar `guion.json` a `guion-pro.json` en la misma carpeta, añadir los campos y
pasar esa ruta al montador. La biblioteca se regenera (igual, byte a byte) con `node fabrica/montar/acabado.mjs sfx`.

**Banco de efectos grabados** (`biblioteca/sfx/banco/<familia>/<nombre>.wav`, 709 efectos, Kenney y OpenGameArt CC0 y Mixkit;
el audio **no está en git**, solo `biblioteca/sfx/indice.json`). En `"sfx"` (y en `"sfxAuto"`), `s` acepta también un efecto del
banco por nombre o por familia/nombre: `{ "t": 7.6, "s": "riser-corto-1" }`, `{ "t": 5, "s": "transicion/whoosh-corto-1" }`.
El índice da a cada uno su `pico` (instante del golpe, igual que en los sintetizados), su `vol` recomendado bajo música
(conservador; `vol` en el guion manda) y una línea de `uso`. Familias: `transicion` (whoosh corto/medio/largo, barrido,
zoom, riser, reverse, bajada), `impacto`, `interfaz` (clics, toques, tecleo, éxito, error, notificación), `texto` (pop,
blip, tic, cristal), `dinero` (monedas, contador, ding), `papel` (hoja, sello, boli), `ambiente` (reloj, latido, drone),
`glitch`, `personajes`, `tecnologia`, `cinematico`, `magia`, `reloj`, `oficina`, `publico` y `camara` (qué hay en cada una:
[`investigacion/EFECTOS.md`](investigacion/EFECTOS.md), sección del 2026-12-14). Qué efecto para qué momento: [`OFICIO.md`](OFICIO.md) 06 §6. Si falta un archivo, el montaje se para antes
de pintar con la ruta que falta (en un PC nuevo, copiar `banco/` del anterior). Los nombres sin banco (`whoosh`, `pop`,
`clic`, `golpe`, `riser`, `tic`) siguen siendo los sintetizados, y un guion sin efectos del banco sale igual.

- **No romper lo aprobado:** si se toca el código de una pieza, sacar con `--foto` los mismos instantes de un vídeo
  aprobado antes y después, y compararlos (PSNR):
  ```bash
  ffmpeg -hide_banner -i antes.jpg -i despues.jpg -lavfi psnr -f null - 2>&1 | grep -o 'average:[^ ]*'   # inf = idéntico
  ```
- Velocidad en el PC nuevo: V1 (45 s) entero en 1,7 min; 028 en 1,1 min; A11 en 0,3 min.

**Vídeo a medida (`"pagina"`, 2026-12-13; métodos «prompt» e «idea» del [`README`](../README.md)).** Para ideas y prompts: en
vez de piezas fijas, el vídeo trae **su propia página** `escena.html` que define `window.pinta(t)` (puede ser async), función
pura de `t`. `sin-voz.mjs` le carga antes `data.js` (`window.DATA`: guion, clips, `carpeta`, `fuentes`, `voz`) y
[`medida.js`](../fabrica/montar/medida.js) (`window.NK`): colores y fuente de Nokfi, `muelle`/`muelles` (muelles de
forma cerrada, un muelle por cambio de destino), `ease`, `tramo`, `pulso(n)`/`golpe` (con `"bpm"` y `"pulso0"`),
`palabras` (texto palabra a palabra; la máscara deja sitio a colas y tildes), `recorte` (recorte de una grabación de la app con hueco
obligatorio relleno con el color de fondo de la app: nunca la caja a pelo), `carga` (precarga de imágenes), `cursor` (con clics), `camara` (zoom estilo Screen Studio), `icono`/`marca`
(logo centrado), `euros`, `SEGURA` (zona segura de TikTok) y, con voz, `frase(n)` (inicio y fin de la frase n, para
colocar los planos con lo que se dice) y `subtitulo(t, {y})` (subtítulos con el estilo de la casa). Plantilla para copiar:
[`fabrica/montar/plantilla/`](../fabrica/montar/plantilla/). Campos del guion: `pagina`, `total`, `bpm`,
`pulso0`, `musica`, `musicaDesde`, `clips` (grabaciones opcionales, con `biblio`; un clip con «/» es una ruta dentro de `biblioteca/grabaciones/`, como `"agentes/oscuro/agentes"`, para mezclar bibliotecas), `sfx`, `volSfx`, `volMusica`, `techoSfx`,
`ducking`, `limite` (techo del limitador, 0,84 por defecto; más bajo si los golpes secos pasan de −1 dBFS tras el AAC), `portada`, `texto`.
`"mezcla": "efectos"` (la de la plantilla, 2026-12-14): la música va de fondo, `bajoMusica` dB por debajo del primer
plano (efectos y voz; 12 sin voz y 16 con voz, medidos en LUFS integrados). Sin `musica` (o `"musica": null`), sin música.
Con voz (`"voz": true`, de `voz/tiempos.json`): `total` se puede quitar (final de la voz + `cola`, 1,5 s), `vozDesde`
(0,3 s) la retrasa y `subtitulos` (`{"3": "1.210 € de IVA"}`) cambia el texto de los subtítulos de una frase cuando la
voz dice las cifras en palabras.
Sin efectos automáticos y siempre con ganancia fija. `--borrador` monta sin el acabado «pro» (minutos en vez de media
hora) para iterar; la entrega final, sin él.

**Vídeo cinematográfico (`"cine": "escena3d.py"`, 2026-12-15; opción «Cine» de «Nuevo vídeo»).** Un vídeo a medida
cuyo fondo es una escena **3D renderizada con Blender** en la GPU: un espacio con luz real, reflejos, niebla,
profundidad de campo y una cámara que se mueve, con pantallas que muestran las grabaciones reales de la app. La escena
es un script de Blender del propio vídeo (`escena3d.py`) que usa [`fabrica/cine/cine.py`](../fabrica/cine/cine.py):
`preparar` (1080×1920, 30 fps, AgX, desenfoque de movimiento, niebla), `material`, `brillo`, `caja`, `plano`, `tubo` +
`crece` (cables que se dibujan), `pulso` (un dato que viaja por un cable), `aristas`, `pantalla` (grabación de
`biblioteca/grabaciones/` a su velocidad real aunque sea de 60 fps, en bucle desde el segundo `desde`; encendido animado), `portatil` (portátil con una grabación de escritorio en la pantalla; la tapa se abre con `abre`), `luz`, `camara` + `recorrido` (claves con inercia) y `anima`; los
colores, en `C.K`, y la duración, `C.TOTAL`. `sin-voz.mjs` la renderiza con
[`fabrica/cine/render.py`](../fabrica/cine/render.py) (Blender en `~/Aplicaciones/blender/blender` o `BLENDER=<ruta>`;
EEVEE, ~1,2 s por fotograma a tamaño completo y menos de 0,3 s en borrador, a la mitad) y guarda los JPG en
`pruebas/cine/<borrador|final>-<huella>/`, que se reutilizan mientras no cambien `escena3d.py`, `cine.py` ni la duración;
con `--foto` solo renderiza los fotogramas de las fotos. La página (`escena.html`) pone el fotograma con
`await NK.cine(t)` y encima, sin fondo opaco, lo que se lee. Plantilla: [`fabrica/cine/plantilla/`](../fabrica/cine/plantilla/).
Sin personas, caras ni manos ni imágenes generadas.

## 8. Control de calidad

Tres puertas: sonido, fotogramas fijos y vídeo reproducido ([`OFICIO.md`](OFICIO.md), «Control de calidad»).

```bash
E=videos/<paso>/<id>/entrega
ffmpeg -hide_banner -nostats -i $E/video.mp4 -af ebur128=peak=true -f null - 2>&1 | tail -12          # LUFS y pico
ffmpeg -hide_banner -i $E/video.mp4 -vf "fps=1,scale=270:-1,tile=6x5" -frames:v 1 videos/<paso>/<id>/pruebas/hoja.png
ffmpeg -hide_banner -i $E/video.mp4 -vf blackdetect=d=0.1 -an -f null - 2>&1 | grep black            # negros
fabrica/voz/.venv/bin/python fabrica/voz/revisa_audio.py --transcribe $E/video.mp4                 # subtítulos contra la voz
ffprobe -v error -select_streams v:0 -show_entries stream=profile,level,pix_fmt,color_range,color_space -of compact=p=0 $E/video.mp4   # «pro»: High 41, yuv420p, tv, bt709
```

Con `"acabado"`, mirar además en `--foto` un instante de movimiento rápido (la estela debe ser continua, no copias
sueltas) y que el blanco siga blanco y el azul noche no se hunda.

**Contenido**
- [ ] Resuelve un problema (o cumple la promesa de su referencia); la regla se entiende sin ver Nokfi.
- [ ] Cada cifra cuadra en pantalla (escribir la cuenta en las notas) y tiene su rótulo de alcance.
- [ ] Ninguna clave, IBAN ni dato personal en pantalla.
- [ ] Las pantallas de la app enseñan de verdad lo que dice el plan.

**Imagen** (hoja de fotogramas + `--foto` en entradas y vuelos de cámara)
- [ ] Primer fotograma: gancho legible y compone como portada.
- [ ] Subtítulos en 290-420 px y contrastados; `--solapes` limpio (o solo «FUERA» pasajeros explicados).
- [ ] Ningún texto cortado en un borde ni tapado por un icono; nada roza marcos.
- [ ] Texto que se descifra: legible entero al menos 1 s antes de cambiar.
- [ ] Letra de código y tarjetas ≥ 27 px; rótulos ≥ 30 px.
- [ ] Colores Nokfi. En bucle, el último fotograma igual que el primero.

**Sonido**
- [ ] Mezcla −14 a −16 LUFS integrados, pico ≤ −1 dB. Si sale alta, bajar solo el audio y copiar el vídeo tal cual.
- [ ] La música no tapa la voz; los efectos no caen sobre una sílaba; sin negros.

**Puerta final:** una persona lo ve entero con sonido y sin él. Sin sonido se entiende en 3 s.

## 9. Errores aprendidos

**Al elegir la idea**

| No hagas | Por qué | Caso |
|---|---|---|
| Un vídeo que solo enseña o anuncia la app (salvo réplica pedida por Mario) | No resuelve nada; los que solo anuncian se quedan en ~1.000 visitas | regla 2026-12-05 |
| Repetir el truco o el mensaje de un aprobado | Mario pide variedad real | «El que nunca se agobia», «Editorial mínimo del MCP», «Ranking con huecos», «Lista ancla que se rellena», «No copies la factura a mano», «Por qué la IA se inventa cifras», «Pregunta quién te debe», «Tres correos para cobrar» |
| Una idea que es estética pura | Bonita pero no deja regla | «Si las cifras sonaran», «Dibujar con código, no con IA» |
| Un tema que no cabe en una línea | Pierde la regla | «No todos pueden leer esto», «Crees que no puedes, pero sí» |
| Presentar el IVA como dinero que «te quitan» | Engañoso | «Edificio en corte» |
| Inventar tiempos, porcentajes, comparativas o titulares | Sin cifra comprobable no se publica | «Carrera de algoritmos» |
| Prometer una función que no existe tal cual | Solo se nombra de palabra, o no se usa | «Carrera de algoritmos» |
| Volver a M1-M5 con otra piel | Se ve igual (lección I1) | «Fábula de la moneda inventada» |
| Tres vídeos seguidos del mismo tema | Cansa | cobros: 039, 028, 046, 048 |

**Al montar**

| No hagas | Por qué | Caso |
|---|---|---|
| La app a pantalla completa con voz de principio a fin | «Aburridos e iguales» | lección I9, 024-043 |
| Subtítulos abajo o del color del fondo | Se pierden | M1-M5 v2 → v3 |
| Dejar texto descifrándose cuando hay que leerlo | No da tiempo | 037 |
| Letra pequeña en código o rótulos | No se lee en el móvil | 036, 037, 038 |
| Fiarse de `--solapes` en `sin-voz.mjs` | No existe: revisar a ojo | 021 |
| Normalización dinámica del volumen | El volumen sube y baja (lección V3) | `con-voz.mjs` |
| Una pasada completa por cada cambio | Tiempo perdido (lección R2) | — |

**Al publicar:** varios seguidos hundieron la cuenta en octubre (lección P1); bucles automáticos contra Buffer agotaron su
API (P2); fabricar un lote sin aprobar el anterior tiró decenas de vídeos (R1). Nada de «ahorra X €» ni consejo personalizado.

## 10. Puesta en marcha (PC nuevo o limpio)

```bash
node -v                                   # Node 24 (pacman: nodejs-lts-krypton; si no arranca, mirar simdjson)
cd fabrica && npm ci && cd ..             # playwright-core
# Blender (vídeos cinematográficos): el oficial de blender.org, descomprimido, sin tocar el sistema
mkdir -p ~/Aplicaciones && cd ~/Aplicaciones && curl -LO https://download.blender.org/release/Blender5.3/blender-5.3.1-linux-x64.tar.xz \
  && tar -xf blender-5.3.1-linux-x64.tar.xz && mv blender-5.3.1-linux-x64 blender && rm blender-5.3.1-linux-x64.tar.xz && cd -
ls ~/.cache/ms-playwright                 # chromium-NNNN; si falta: npx --prefix fabrica playwright-core install chromium
python3 -m venv fabrica/voz/.venv && fabrica/voz/.venv/bin/pip install -r fabrica/voz/requirements.txt   # Whisper y voz local
cd ../backend && npm ci && cd ../marketing   # para los grabadores (cuenta de demo)
cd workflow && npm ci && cd ..            # n8n (los scripts de instalación permitidos están en workflow/package.json)
```

Prueba de humo: `node fabrica/montar/sin-voz.mjs videos/4-aprobados/020-ia-lee-nokfi-comprueba --foto 2` debe dejar una foto
en `pruebas/fotos/`. Lo que no está en git se copia del PC anterior: `biblioteca/grabaciones/` (vídeos),
`biblioteca/musica/pistas/`, `biblioteca/sfx/banco/` y `biblioteca/referencias/` (vídeos y la copia del repositorio de
prompts: `git clone https://github.com/yihui-dev/awesome-opus5-5-videos biblioteca/referencias/prompts`). El workflow:
`workflow/n8n.sh importar` y `workflow/n8n.sh` ([`COMO-SE-USA.md`](../workflow/COMO-SE-USA.md)).

## 11. Subagentes (solo si Mario los pide)

| Papel | Hace | Entrega |
|---|---|---|
| Investigador de vídeos | Busca vídeos virales replicables y los desmonta (paso 2) | `biblioteca/referencias/videos/<carpeta>/ficha.md`; si Mario lo elige, `videos/1-ideas/<id>/plan.md`, parte 1 |
| Investigador de música | Música gratis, con licencia comercial y fuera de Content ID | `docs/investigacion/MUSICA.md` (Mario aprueba qué se descarga) |
| Revisor | Comprueba la investigación contra §1-§2 y escribe el plan (paso 3), o descarta con motivo | `plan.md`, parte 2; o una línea en `TEMAS.md` |
| Montador | Graba, monta y controla (paso 4); nunca graba y monta a la vez | `entrega/` y `plan.md`, parte 3 |

Todos: sin worktree, sin commits, nada fuera de `marketing/` (salvo leer el código de la app para comprobar funciones).

## 12. Glosario

| Término | Qué es |
|---|---|
| **Modelo** | Receta aprobada de cómo se ve y se mueve un vídeo (M1-M5, S, V, A, G) — [`MODELOS.md`](MODELOS.md) |
| **Formato** (F1-F10) | Estructura del guion (recorrido, la cifra, el mito…) — [`OFICIO.md`](OFICIO.md) |
| **Réplica** | Vídeo que copia la mecánica y la edición de una referencia que eligió Mario, con contenido de Nokfi |
| **Texto de la voz** | Lo que dice la voz de un vídeo, una frase por línea (`textos-voz/<id>/<id>.txt`) |
| **Ancla** | Tiempo atado a la voz en `con-voz.mjs` (`"3/palabra"`) |
| **Piezas** | Elementos de dibujo de cada montador (`piezas/con-voz/v*.js`, `piezas/sin-voz/v*.js`) |
| **Biblioteca** | Grabaciones de la app en `biblioteca/grabaciones/<biblioteca>/` |
| **Réplica local** | La app en el PC con la cuenta de demo; nunca producción |
| **LUFS** | Volumen percibido; objetivo −14 a −16 integrado |
| **Modo prueba / `nk_test_`** | Claves de prueba de la API con datos inventados |

---

# Anexo · Notas de las piezas y grabaciones (lotes 09-12)

Escritas por el montador al construirlas. Rutas actualizadas a la fábrica; el resto, tal cual.

## Piezas 4 · lotes 09 y 10 (montador, 2026-12-06)

Piezas nuevas para los planes aprobados que esperan la voz: 060, 066, 062, 065, 063, 059, 064, 067, 061, 058.
Archivo nuevo `fabrica/montar/piezas/con-voz/v4.js`, cargado por `con-voz.mjs` detrás de `v3.js` cuando el guion
lleva `"piezas": "v3"`. No hay vídeos montados (faltan las voces): solo fotogramas de prueba.

### Piezas (todos los tiempos de `pasos[].en` admiten anclas de con-voz.mjs)

| Tipo | Parámetros | Pasos | Planes |
|---|---|---|---|
| `opciones` | `items` («A · texto»: la letra va en un círculo; `\n` = 2.ª línea pequeña), `y0` 700, `alto` 170, `hueco` 30, `w` 860, `x`, `tam` 64, `fila` (cajas en fila), `apagaResto` | `{en, tacha: i\|[i…]}` raya gris `#3A4150` y baja al 40 % · `{en, buena: i}` azul, crece y lleva ✓ | 066, 067 (tarjetas), 061 (1T-4T en fila, `buena: 3`), 067 (casillas Nombre · NIF · Domicilio, en fila) |
| `linea` | `y`, `x0` 110, `x1` 970, `rango` [0, 1], `tam` 54, `tono: "oscuro"` (tinta blanca sobre marino) | `{en, marca: {pos, txt, sub, lado: arriba\|abajo, color: "azul", alinea}}` · `{en, tramo: [de, a], color: "azul"\|"gris", txt}` · `{en, candado: pos}` | 066 (0 · 30 · 60 con candado; usar `tono: "oscuro"`), 059 (20 oct → 20 nov → 20 dic), 058 (dic 2022 → 30 ene 2023 → +4 años → 30 ene 2027) |
| `plano` | `x`, `y` (esquina sup. izq.), `ancho` 620, `alto` 460, `zona` {x, y, ancho, alto} (fracciones; por defecto 0,4 × 0,5 = 20 %), `etiquetas` [arriba, abajo], `muebles` | `{en, zona: 1}` (barrido azul); sin pasos sale a los 0,4 s | 062 |
| `objeto` | `forma`: caja · papelera · cajon · calendario · tique · sobre · factura · maquina · ordenador · estante · bano; `x`, `y` (centro), `tam` (ancho), `txt` (rótulo dentro, `**azul**`, `\n`), `cab` (calendario: cabecera; factura: número), `tamTxt`, `lleno` (caja con papeles), `pdf` (factura), `anim`: cae · pop · nada, `giro` | `{en, mueve: [x, y], dur, arco, gira}` · `{en, tiembla: 1}` · `{en, txt}` (cambia el rótulo) · `{en, oculta: 1}` · `{en, gris: 1}` · `{en, rompe: 1}` · `{en, parte: {txt, hasta: [x, y], w}}` (tique: un trozo azul se va) | 062 (caja GASTOS, tiques que caen y rebotan, «Luz 100 €» que se parte en «6 €»), 058 (caja FACTURAS 2022 que vuela y se para, papelera, estante, calendario ENERO 2027), 059 (cajón, calendario 23 DIC, hoja «303 · 800 €» que entra con `mueve` + `oculta`), 061 (máquina, calendario JULIO), 065 (ordenador, factura que se rompe), 063 (baño, sobres 600 €), 064 y 060 (sobre con cifra que cambia) |
| `apunte` | `x`, `y`, `w` 820, `alto` 420, `tam` 66, `giro` −1, `titulo` | `{en, escribe: "texto", tam, color, centro, dura}` (se escribe a mano; `**azul**`; `[[…]]` marca lo que se tachará) · `{en, tacha: i}` (tacha lo marcado o la línea; `entera: true`) · `{en, rodea: i}` · `{en, limpia: 1}` (hoja nueva) | 060, 063, 059, 064, 067, 061 (cuentas escritas, tachas del error y la cuenta buena) |
| `tacha` + `rect` | `rect` [x, y, w, h] en pantalla, `forma`: raya · cruz, `color`, `grosor` | — | 059 (bocadillo «A ver si cuela…»: la tacha con `de` no sirve en bocadillos), 063 (los dos sobres a la vez) |
| `palito` + complementos | `complementos: ["casco"]`; `lleva`: camara · diccionario · carpeta · sierra · tijeras; `mano`: izq (defecto) · der | — | 063 Sergio (casco), 059 Andrea (cámara), 064 Julia (diccionario), 067 Leo (carpeta), 061 Jorge (sierra), 058 Toni (tijeras) |

Sonidos automáticos (con-voz.mjs, solo para estos tipos): opciones (pop al entrar, golpe en la tacha, brillo en la
buena), objeto (caída, vuelo, golpe al romperse o temblar, brillo al partirse), apunte (lápiz al escribir, golpe en la
tacha, barrido al limpiar), linea (subida en los tramos, clic en el candado; las marcas ya suenan con «brillo»), plano.

### Comprobaciones

- Fotogramas de prueba de cada pieza, revisados a ojo: nada se pisa en las piezas.
- `--solapes` funciona con las piezas nuevas (el cuerpo de cada una cuenta como objeto; su texto no se avisa contra sí
  mismo). Los avisos que quedaron en la prueba son de su maqueta (objetos en vuelo, caja junto a la papelera).
- **Sin cambios en lo aprobado**: fotogramas de 028-v3 (M2) y V1 con el código anterior y el nuevo, idénticos píxel a
  píxel. El monigote solo cambia si el guion usa `lleva` o `casco`; la tacha, si usa `rect`.

### Notas para montar estos planes

- `piensa`, `ok` y `duda` no son poses del monigote (060, 066, 062): usar `espera` y `contento`.
- El «`marco` con la grabación» de los planes es un `app` con `caja: { …, marco: "#FFFFFF", giro: 2 }` (como 028-v3);
  el tipo `marco` de v3 es el resaltado azul sobre una app.
- `trazo` no escribe texto: las cuentas a mano van en `apunte` (o `nota` con `tono: "nada"`).
- El `dibujo` de v3 no pinta `txt`: para objetos con rótulo, `objeto`.
- `meses` es la línea de 12 meses de M3; para tramos entre fechas (059, 058) usar `linea`.
- La factura rota aparta cada mitad ~50-60 px: dejarla a más de 120 px del borde.
- Los objetos con `anim: "cae"` cruzan un instante la zona del título al caer (aviso de un solo instante en `--solapes`).
- El rótulo fijo de abajo a y ≈ 1530 roza el margen del revisor (1560); en la prueba, a 1512 aún dio un aviso «FUERA»
  en un tramo: pasar `--solapes` y subirlo si hace falta.
- No se ha oído el sonido (no hubo montaje completo).

## Piezas 5 · lote 11 (IA de Nokfi) · montador, 2026-12-08

Piezas para los planes 053, 055, 057, 054 y 068 (esperan la voz). Archivo nuevo
`fabrica/montar/piezas/con-voz/v5.js`, cargado por `con-voz.mjs` detrás de `v4.js` con `"piezas": "v3"`.
**Solo cambian algo si el guion usa los parámetros nuevos**: sin ellos, opciones, mesa y móvil llaman al código de antes.
No hay vídeos montados (faltan las voces): solo fotogramas de prueba.

### Piezas

| Pieza | Parámetros nuevos | Para |
|---|---|---|
| `opciones` | pasos `{en, activa: i}` (la tarjeta se ilumina en azul **sin ✓**; la anterior se apaga en 0,3 s: la luz «pasa» de una a otra) · `{en, buena: [i…]}` (varias con ✓ a la vez) · `{en, apaga: 1}` (todas a blanco) · `{en, golpe: i \| [i…]}` (bote suave al nombrarla; suena «golpe») | 068 (1 → 2 → 3 por turnos; `buena: 2` al final; `golpe` en el cierre), 057 (fila Nombre/Cifra/Fecha: `buena: 1` y luego `buena: [0,1,2]`) |
| `objeto` forma `calculadora` | `txt` va en la pantalla (`tamTxt` para cifras largas); vale `tiembla` y `{en, txt}` | 053 (calculadora con «?») |
| `hojaCalculo` (tipo nuevo) | `x`, `y`, `w` 760, `nFilas` 8, `alto` 62 (fila), `cols`, `anchos`, `datos`, `total`, `tam` 34, `altoMax` 860, `giro`. Pasos: `{en, alarga: n}` (crece hacia abajo; con muchas filas se ve como hoja de lejos, con barras) · `{en, foco: [desde, hasta], txt}` (oscurece el resto, marco azul claro y etiqueta blanca) · `{en, foco: null}` · `{en, total: '…'}` (cambia y tiembla; `quieto: true` sin temblor) · `{en, ok: 1}` (✓ a la derecha del total) · `{en, formula: '=SUMA(B2:B2000)'}` (se escribe en la barra fx) | 053 (hoja azul con cuadrícula blanca, total que cambia, foco «solo mira esto», fórmula y ✓) |
| `mesa` con `papel: true` | pilas de **facturas** (hojas en 3D isométrico, «FACTURA» y «EJEMPLO», sin cifras) en vez de billetes. Por pila, además de lo de siempre (`n`, `cambios`, `mueve` con `dur`, `cae`, `semilla`, `de`): `desorden` 0-1 (montaña revuelta) y `grises: [{en, n}]` (las n de arriba se levantan y se ponen grises: «sin pagar») | 055 (montaña de 80 → 4 pilas; nivel 2 con grises) |
| `movil` | `pantallas: [{en, tipo: 'subir' \| 'nube' \| 'nada', cuenta: [{en, n}], txt}]` (subir: factura con cliente/NIF/importe difuminados y botón «Subir»; nube: hojas que vuelan a una nube y contador con «facturas»; nada: vuelve el bloqueo). En `notis`: `icono: 'pregunta'` (cuadro azul con «?») y `ok: en` (✓ azul a la derecha) | 054 |

`con-voz.mjs`: carga `v5.js` y resuelve las anclas de `pilas[].grises[].en`, `notis[].ok` y `pantallas[].en` /
`pantallas[].cuenta[].en`.

### Comprobaciones

- **Sin cambios en lo aprobado:** fotogramas de V1 y 028-v3 a 2 · 8,5 · 15 · 22 · 30 · 37 s con el código de antes y el
  nuevo, **idénticos píxel a píxel** (md5 de los píxeles decodificados).
- Fotogramas de prueba de cada pieza, revisados a ojo.
- No se ha pasado `--solapes` ni se ha oído el sonido (no hubo montaje completo).

### Avisos para montar

- `hojaCalculo` usa `nFilas`, **no** `filas`: con-voz.mjs trata `filas` como lista de pasos y falla.
- `opciones` en `fila` con letras («1 · A mano») deja poco sitio al texto con 3 cajas en 900 px: mejor sin letra
  («A mano») o con `\n` («1\nA mano»), o `tam` ≈ 44.
- `hojaCalculo` a 2.000 filas: el foco debe abarcar bastantes filas (p. ej. `[0, 300]`) para verse «un trozo»; tiene alto
  mínimo de 140 px. La ✓ del total sale 104 px a la derecha de la hoja: dejar sitio.
- Notificaciones del móvil: con ✓, el texto tiene menos ancho; si la segunda línea es larga, `alto: 230` en esa noti.
- `mesa` con `papel`: todas sus pilas son de papel (no mezcla con billetes).
- Las «tres tarjetas numeradas que salen de las pilas» (055) y la «barra de texto» (055, `busca`) ya existían.
- Mascota: `duda`, `ok` y `susto` sí son poses de la **mascota** (M1); no del monigote.

## Piezas 6 · G1-G3 con voz, A11-A14 sin voz · montador, 2026-12-08

### 1. con-voz.mjs (G1-G3, esperan la voz)
Archivo nuevo `fabrica/montar/piezas/con-voz/v6.js`, cargado por `con-voz.mjs` detrás de `v5.js` con `"piezas": "v3"`.
**Solo cambia algo si el guion usa los tipos o parámetros nuevos**: el palito pasa a la versión nueva solo con
`delantal`, `aplasta`, `tiembla` o una pose nueva; las capas `#flash6`/`#negro6` solo se crean si hay `flash`/`apagon`.
Comprobado: V1 y 028-v3 dan **los mismos píxeles** antes y después (2 / 8,5 / 15 / 22 / 30 / 37 s).

#### Palito (monigote)
| Pose / opción | Qué hace |
|---|---|
| `pose: 'grita'` | brazos arriba, boca abierta, ojos ×1,6, tiembla. Suena golpe grave. |
| `pose: 'cortocircuito'` | brazos en zigzag, boca en zigzag, ojos grandes, garabato sobre la cabeza con chispas azules y vapor. Suena olla. |
| `pose: 'respira'` | ojos cerrados, hombros bajan, el pecho sube y baja (escala lenta). |
| `pose: 'duerme'` | ojos cerrados, cabeza ladeada, «Zzz» que sube. |
| `delantal: true` | delantal blanco con bolsillo y lazos azules (vale con `gafas`, `gorra`, `pelo`, `casco`, `lleva`). |
| `aplasta: '<id de hincha>'` | se encoge cuando el bocadillo con ese id se hincha. |
| `tiembla: true` | temblor en cualquier pose. |

#### Efectos (`efectos: [{tipo, ini, fin, …}]`)
| Tipo | Parámetros (por defecto) | Sonido |
|---|---|---|
| `flash` | `color` 'blanco' \| 'azul' (#3D8BFF; nunca rojo), `fuerza` 1, `cae`; dura 0,35 s si no hay `fin` | platillo |
| `apagon` | `dur` 0,5: negro total **y silencio de todo el audio, música incluida** | (silencio) |
| `acerca` | `ritmo` 0,015/s: acercamiento lento de la cámara entre `ini` y `fin` | — |
| `grano` | `fuerza`, `mezcla` | — |
| `foco` | `x`, `y`, `ancho`, `tope`, `enciende` (ancla), `lampara`, `oscuridad`, `entra`: foco cenital, el resto oscuro | interruptor |
| `cortocircuito` | `x`, `y`, `dura` 1,2, `color`, `variante: 'remolino'` (facturas girando que se cierran hacia el centro), `n`, `radio` 440, `tapa`, `zona`, `semilla` | rotulador + pitido que sube |
| `lluvia` | `n`, `cada`, `x0`, `x1`, `suelo`, `tam`, `forma` 'caja' \| 'factura', `rotulo`, `caida`, `semilla`: caen y se apilan | golpe grave por caída (≥ 0,09 s entre golpes) |
| `reloj` | `x`, `y`, `tam`, `de`, `a`, `dura`, `tamHora`, `ejemplo` (rótulo «Ejemplo») | tic-tac que acelera |
| `bucle` | `x`, `y`, `r`, `iconos` (pedido, factura, pdf, sobre, hoja, chat), `vueltas`, `acelera`, `dura`, `etiquetas`, `centro`, `tamIcono` | vuelo por vuelta |
| `hincha` | `items: [{en, txt, x, y, w, h, tam}]` (anclas valen en `en`), `cola`, `explota` | boing grave; golpe al explotar |
| `diagonal` | `y0`, `y1`, `izq: {fondo, txt, en, color, tam}`, `der: {…}`, `entra`, `dibuja` | rotulador |

Capas: `hincha`/`reloj` z 500+i; `foco`/`grano`/`cortocircuito` z 400+i; `#flash6` z 870 (encima del mundo, debajo de
subtítulos z 900); `#negro6` z 940 (tapa también los subtítulos). Los subtítulos siguen fuera de `#mundo`: se leen
aunque la cámara tiemble.

Sonidos nuevos en `con-voz.mjs` (solo suenan con los tipos nuevos): golpe grave (`thud`), platillo, rotulador
(bandpass `width_type=h`), pitido que sube, interruptor, olla, tic-tac, boing grave. El apagón añade al final de la
mezcla `volume='clip((abs(t-c)-h)/0.015,0,1)':eval=frame`.

### 2. sin-voz.mjs (A11-A14, sin voz)
Archivo nuevo `fabrica/montar/piezas/sin-voz/v3.js` (cargado desde `piezas/sin-voz/pagina.html` detrás de `v2.js`). **Solo se activa si
el guion tiene `"estilo"`**: entonces pinta fondo liso (`colorFondo`), quita título/viñeta/flash del futurista y usa sus
propias escenas. Sin `estilo`, nada cambia: A3, A4 y 038 dan los mismos píxeles antes y después (0,5 / 3,3 / 6,1 /
9,7 / 11,5 / 18,2 s).

| Escena | Parámetros | Vídeo |
|---|---|---|
| `blanco` | pantalla en blanco (pausa) | A11 |
| `apila` | `cabecera`, `filas`, `comprime`, `top`, `bajo`, `alto`, `tam` (lo azul a 1,18 em) | A11 |
| `frase` | texto grande centrado, `y` | A11 |
| `pasos3` | `items`, `checks`, `cada`, `pie2`, `w`, `altoCaja`, `tamCaja` | A11 |
| `cierre3` | `nota`, `empalme {txt, y, tam, dur}` (acaba 0,07 s antes del final para que el bucle empalme) | A11 |
| `movil3d` | pasos `cae`, `pantalla` (apagada \| hoja \| blanco \| aviso), `gira` [x,y,z], `a` [x,y,escala], `tira`, `despieza` (capas), `junta`; `reloj`, `etiquetas` (medidas en vivo para no salirse), `xEtiquetas`, `gapCapas`, `tarjeta` | A12 |
| `plano2d` | `modo` tazas \| facturas \| columnas \| final | A13 |
| `encuesta` | `opciones [{txt, llena}]`, `llenaEn`, `y`, `nota` | A13 |
| `fugas2d` | tarjeta dibujada «Fugas» con «Ejemplo», «Posibles cargos duplicados», «mismo importe en menos de 7 días»; `proveedor`, `importe`, `fechas`, `marcaY` | A13 |
| `mapaLuz` | `centro`, `destinos [{icono, txt, en, curva}]`, `eventos [{hacia, en, dur}]`, `late`, `alejar`, `recarga`, `apagaEn`, `tarjeta`, `cierre`, `yLogo` | A14 |

Rótulos por escena (`rotulos`), pie por tiempo (`pies: [{en, txt}]`) o `pie`. En `sin-voz.mjs`: sonidos pop, trazo, zip,
acorde, pulso, tic-tac; con `estilo` no suenan subida/ruido/impacto/glitch/zas; `fx` con tiempos absolutos; `silencios`
([[ini, fin]]) en las dos mezclas; `lufs` (−14 por defecto).

### Avisos
- El `#rotulo` de abajo se fuerza con `!important` en gris (en `body.claro` piezas/sin-voz/v1.js lo pinta en blanco).
- `encuesta`: la barra se llena sin raya vertical (la raya cruzaba el texto).
- `mapaLuz`: el nombre de los destinos de arriba va encima del icono (si no, la línea de luz lo cruza).

## Grabaciones del lote 11 (IA de Nokfi) · montador, 2026-12-08

Réplica local con la cuenta de ejemplo (`demo-account.js` de la copia de trabajo que usa `grabar-clips-hd.js`), lanzada
desde su `backend/`, que **no tiene `.env`**: sin claves de IA ni nada real. Ninguna grabación llama a la IA. Tema claro,
360×640 a escala 3 (1080×1920), 30 fps, `SHOTS_DATE=2026-12-08`. Guion de grabación: `biblioteca/grabaciones/ia/grabacion.json`.
Salida: `biblioteca/grabaciones/ia/` (`<clip>.mp4` + `<clip>.json` con las marcas). Réplica parada al acabar; sin
procesos ni puertos colgados.

| Clip | Plan | Dura | Marcas (s) | Qué se ve |
|---|---|---|---|---|
| `import-xml` | 068 | 18,2 | aviso 3,0 · leida 8,0 · fila 9,2 · **sinIA 11,9** · fila2 15,8 | Libro → «Leer facturas con IA» → avisos «PDF, JPG… los archivos no se guardan» y «Las facturas electrónicas… sin gastar créditos» (aviso); se sube la Facturae de ejemplo y «Leer facturas»; fila de revisión con la etiqueta «Facturae» (fila); «Ver documento» muestra «Factura electrónica: los datos vienen del propio archivo, sin IA.» (sinIA); campos 200 / 42 / 30 / 212 € (fila2). No se pulsa «Guardar». |
| `import-aviso` | 054 | 6,0 | aviso 3,0 | El mismo panel con los dos avisos (archivos que no se guardan; XML sin créditos). |
| `chat-privacidad` | 054 | 5,0 | nota 1,8 | Asistente abierto, sin mensajes; abajo la nota «Asistente con IA · tus mensajes no se usan para entrenar modelos ni se guardan · no incluyas datos personales de terceros» (letra pequeña: hace falta zoom, `foco` ≈ [0.5, 0.96]). |
| `diagnostico` | 057 | 13,0 | informe 2,1 · prioridades 6,4 · marcada 10,8 | Historial → «Diagnóstico de negocio» (el informe escrito a mano en `demo-account.js`, por eso el rótulo «de ejemplo»); bloque «Prioridades» («Aparta lo que falta para el 1 de febrero · Te faltan 1.553 € de los 4.653 €…», «Reclama a Transportes López · 2.287 € vencidos…»); se marca la primera casilla del plan de acción (0 → 1 de 3 hechas). |
| `carpeta-frase` | 055 | 15,4 | carpeta 1,9 · frase 11,0 · aviso 12,6 | Excel → Carpeta: se abre la carpeta de ejemplo (16 archivos leídos), se escribe «Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar» y se ve «Se van a analizar 16 archivos. Gastará 1 crédito aunque se procese por partes.» No se pulsa «Analizar carpeta». |

Archivos de entrada inventados (`biblioteca/grabaciones/ia/entrada/`):
- `facturae-ejemplo.xml`: copia de `frontend/test/fixtures/einvoice/facturae.xml` con emisor «Proveedor de Ejemplo S.L.»
  (NIF de prueba B12345674, que pasa el dígito de control; con el B12345678 del original salía «El NIF no es válido» en
  ámbar), cliente «Cliente Ejemplo» y concepto «Material de oficina». El original traía «Asesoría Pérez S.L.» y un
  cliente «Mario García»: no se usó.
- `carpeta-facturas-ejemplo/`: 16 facturas de texto, «Proveedor A-D (datos de ejemplo)», cuyos totales suman lo del plan
  (A 1.240,00 · B 860,50 · C 615,20 · D 410,00 €); 5 «Pendiente de pago».

Cambio en la herramienta: `grabar-clips-hd.js` tiene un paso nuevo `{ "adjuntar": { "en": selector, "archivos": [rutas
relativas al guion], "n" }, "ms" }` que entrega archivos (o una carpeta a un input `webkitdirectory`) sin abrir el
diálogo. El resto de pasos no cambia.

### No hecho

- **053 `excel-cifras`: no se grabó.** La réplica no tiene proveedor de IA (sin `.env`), así que no hay informe real
  que enseñar y no se inventa. Queda pendiente de decidir: o grabarlo con IA en un entorno que la tenga, o la
  alternativa del plan (solo el módulo con el Excel cargado, «n filas»), que no se ha hecho porque el encargo pedía
  saltarlo.

### Visto de paso (no tocado)

- En el diagnóstico de la cuenta de ejemplo, «Cifras clave» muestra «Vencido por cobrar **3,45 €**», «Impuestos del 4T
  **4,65 €**» y «Caja a 90 días **2,91 €**»: parecen miles mal formateados en `sampleReport` de `demo-account.js` (o en
  cómo se pinta). No sale en el clip si se usa desde la marca `prioridades`; no recortar más arriba.
