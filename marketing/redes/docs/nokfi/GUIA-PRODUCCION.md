# Guía de producción: un vídeo top de Nokfi, de principio a fin

> Para quien llega sin contexto. Aquí está **el camino completo y las reglas que se miden**; el detalle vive en otros
> documentos y se enlaza. Si algo de aquí choca con otro documento, manda lo más reciente de Mario (fecha en
> [`MODELOS.md`](MODELOS.md) y [`ESTADO.md`](ESTADO.md)) y se apunta la contradicción para la sesión principal.
> Escrita el 2026-12-08 por el editor de documentación a partir de todo `docs/` y de las notas del equipo.
> Pendiente de Mario: confirmar la cuenta de TikTok ([`ESTADO.md`](ESTADO.md) §6).

Orden de lectura para empezar: esta guía → [`ESTADO.md`](ESTADO.md) (en qué punto estamos) →
[`MODELOS.md`](MODELOS.md) (recetas) → [`SUBAGENTES.md`](SUBAGENTES.md) (quién hace qué).

---

## 1. Qué es un vídeo top de Nokfi

Un vídeo top **resuelve un problema del espectador**. Nokfi aparece como prueba breve, no como tema
(regla de Mario del 2026-12-05; estudio de sintaxio.es en
[`equipo/investigacion/sintaxio-analisis.md`](equipo/investigacion/sintaxio-analisis.md)).

| # | Criterio | Cómo se mide | Dónde se explica |
|---|---|---|---|
| 1 | **Gancho en 1-2 s** | En el fotograma 1 ya hay cifra, objeto o pregunta legible y algo se mueve. La voz empieza antes de 0,5 s | [`metodo/02-GANCHOS.md`](../metodo/02-GANCHOS.md) §2 |
| 2 | **Problema real** | Una escena que el espectador ha vivido (el cliente que no paga, el IVA incluido). Nunca «mira la app» | [`MODELOS.md`](MODELOS.md), «Cómo lo hace sintaxio.es» |
| 3 | **Regla de una línea** | Una frase que se puede decir en voz alta y usar hoy sin Nokfi («Si el IVA va incluido, divide entre 1,21»). Si no cabe en una línea, el tema no vale | idem |
| 4 | **Nokfi al 70-85 %** | Una sola grabación de 2-3 s (como mucho 2-3 apariciones breves en M1-M5), en marco o móvil dibujado. En los A la app pesa más, pero también entra tarde | idem; [`aprobados/r017-plan.md`](equipo/aprobados/r017-plan.md) |
| 5 | **Duración** | Con voz: 22-30 s (S: 22-25 s). Sin voz (A): 12-30 s. V (técnico): hasta 45 s. Una frase de voz cada 2-4 s | §3 de esta guía |
| 6 | **Algo cambia cada 1,5 s** | Escena nueva cada 2-4 s; golpe, entrada, rótulo o subtítulo entre medias | [`metodo/04-EDICION.md`](../metodo/04-EDICION.md) §5 |
| 7 | **Subtítulos** | Contrastados, **en la mitad superior** (franja 290-420 px), palabra que suena resaltada. Nada los tapa | §7 de esta guía |
| 8 | **Nada superpuesto** | `editor4.mjs --solapes` sin avisos (salvo «FUERA» pasajeros justificados); en `a1.mjs`, a ojo en la hoja de fotogramas | §7 |
| 9 | **Colores Nokfi** | Blanco, azules, gris y negro. Sin fondos amarillos, rojos, verdes ni morados | [`MODELOS.md`](MODELOS.md), reglas comunes |
| 10 | **Volumen** | Mezcla final **−14 a −16 LUFS integrados**, pico ≤ −1 dB; voz delante, música que no la tapa | [`metodo/06-VOZ-Y-SONIDO.md`](../metodo/06-VOZ-Y-SONIDO.md) §5 |
| 11 | **Cifras verdaderas** | Cada cifra con fuente oficial (BOE, AEAT) en el plan y una cuenta que cuadre en pantalla. Rótulo fijo con el alcance («Ejemplo · IVA general del 21 %») | [`MODELOS.md`](MODELOS.md), «Cómo lo aplicamos» punto 4 |
| 12 | **Solo funciones que existen** | Comprobadas con `grep` en el código o en `docs/api.md`, y con su plan («claves reales en Pro y Max») | [`MODELOS.md`](MODELOS.md), «Temas pendientes» |
| 13 | **Llamada social** | «Envíaselo a quien…», «comenta antes de mirar». Nunca «descárgate» | idem, punto 6 |
| 14 | **Distinto del anterior** | Otro modelo o, al menos, otro truco y otro gancho. No se recicla el truco de un vídeo aprobado | [`metodo/05-VARIACION.md`](../metodo/05-VARIACION.md) |

---

## 2. Catálogo de modelos: cuál elegir

Un vídeo nuevo parte **siempre** de un modelo aprobado. Receta completa en [`MODELOS.md`](MODELOS.md).

| Modelo | Qué es | Úsalo cuando… | Montador | Referencia |
|---|---|---|---|---|
| **M1** Explicador con mascota | Mascota abajo a la izquierda, un icono por frase, fondos lisos | hay un concepto con cifra (cuánto de esta factura es tuyo) | `editor4.mjs` | [§ M1](MODELOS.md#m1--explicador-animado-con-mascota) · `PILOTOS/x026-…-v3/` |
| **M2** Historia dibujada a mano | Monigotes de palo, trazos, bocadillos | una situación con dos personajes (el cliente que «te la paga esta semana») | `editor4.mjs` | [§ M2](MODELOS.md#m2--historia-dibujada-a-mano) · `PILOTOS/x031-…-v3/` |
| **M3** Noticia con datos | Periodismo de datos, titular, fuente bajo cada cifra | una norma o un cambio del BOE. **El que menos gusta: usarlo poco** | `editor4.mjs` | [§ M3](MODELOS.md#m3--noticia-con-datos) · `PILOTOS/x024-…-v3/` |
| **M4** Pantalla del móvil | Se cuenta con un móvil dibujado: fechas, avisos | plazos y avisos (el 1 de febrero) | `editor4.mjs` | [§ M4](MODELOS.md#m4--la-pantalla-del-móvil) · `PILOTOS/x028-…-v3/` |
| **M5** Dinero visualizado | Pilas de billetes inventados en 3D sencillo | una cantidad que hay que ver como volumen | `editor4.mjs` | [§ M5](MODELOS.md#m5--dinero-visualizado) · `PILOTOS/x023-…-v3/` |
| **S1** Escena con truco | Familia sintaxio: personaje con nombre → error común → regla de una línea → Nokfi al 75-85 % → llamada social. Variantes «Todos tenemos ese…», «Este es X: antes y después», «¿Por qué X nunca…?» | el error lo comete casi todo el mundo y la regla cabe en una frase | `editor4.mjs` (piezas de M2 + `piezas4`) | [§ S1 y S2](MODELOS.md#s1--escena-con-truco-y-s2--reto-familia-sintaxio-2026-12-05) · [`r017-plan.md`](equipo/aprobados/r017-plan.md) |
| **S2** Reto | «Comenta antes de mirar»: pregunta, pausa, respuesta | hay una duda con respuesta que sorprende | `editor4.mjs` | [§ S1 y S2](MODELOS.md#s1--escena-con-truco-y-s2--reto-familia-sintaxio-2026-12-05) · [`r018-plan.md`](equipo/aprobados/r018-plan.md). r041 usa «S2» para otra mecánica: pendiente de Mario |
| **V1, V2** Técnico con voz | Animación técnica (el viaje de una pregunta por la API; dos torres) | API, agentes y permisos contados con voz | `editor4.mjs` (`piezas3`) | [MODELOS, «Pilotos de la ronda 2»](MODELOS.md#pilotos-de-la-ronda-2-2026-12-05-aprobados-y-en-videos-top) · `VIDEOS-TOP/v1-…`, `v2-…` |
| **A1-A10** Sin voz | Música + efectos, texto breve, cortes al ritmo | agentes, MCP, API y retos visuales (A5 mal/bien, A6 examen, A7 cuadrícula, A8 inspección, A9 calculadora, A10 serie) | `a1.mjs` | [§ A1](MODELOS.md#a1--automatización-futurista-idea-de-mario-2026-12-03) · [§ A5-A10](MODELOS.md#a5-a10--sin-voz-de-la-ronda-4-2026-12-06) · `VIDEOS-TOP/a1…a4` |
| **G1-G3** El dueño al límite | Personaje animado que grita y luego se calma; muchos efectos de tensión | el tiempo que se pierde con facturas y cobros | `editor4.mjs` (`piezas6`) | [§ G1](MODELOS.md#g1--el-dueño-al-límite-idea-de-mario-2026-12-07-en-investigación) · planes [`g1`](equipo/aprobados/g1-plan.md)-[`g3`](equipo/aprobados/g3-plan.md); esperan la voz (lote 12) |
| **A11-A14** Sin voz, estilos nuevos | Tipográfico, móvil 3D, ilustración plana, mapa de luz | lo mismo que los A, sin aspecto futurista | `a1.mjs` (`a1-piezas3.js`) | `PILOTOS/a11…a14`, pendientes de Mario |

**Ojo con los sin voz:** A1-A9 salieron todos «futurista/hacker». Los próximos cambian de estilo (papel, pizarra,
fondo claro, collage, móvil, tipográfico…). La rejilla y el texto que se descifra quedan para agentes, MCP o API, y no
en todos ([MODELOS, «Variar el estilo»](MODELOS.md#variar-el-estilo-de-los-vídeos-sin-voz-mario-2026-12-07)).

Candidatos sin aprobar (J1-J3, P1-P3, D1-D3, lote 7 `x033-x037`): en [MODELOS, «Candidatos»](MODELOS.md#candidatos-aún-no-aprobados).
No son modelos hasta que Mario aprueba un piloto.

---

## 3. El flujo, paso a paso

```
idea ─► ficha ─► plan ─► (voz de Mario) ─► grabación ─► montaje ─► control ─► entrega ─► visto bueno ─► publicación
 investigador     revisor     Mario         montador     montador   montador   montador     Mario          Mario
```

Quién lanza a quién y la bandeja `salida/_equipo/`: [`EQUIPO.md`](EQUIPO.md) y [`SUBAGENTES.md`](SUBAGENTES.md).
Cada paso tiene una condición de salida: si no se cumple, no se avanza ([`metodo/01-FLUJO.md`](../metodo/01-FLUJO.md)).

### Paso 1 · Idea

- Fuente: vídeos virales reales (en la práctica, YouTube Shorts: TikTok sin sesión no deja buscar), el
  [banco de problemas](equipo/investigacion/banco-problemas.md), el [inventario de la IA](equipo/investigacion/inventario-ia.md)
  y los [temas pendientes](MODELOS.md#temas-pendientes-de-contar-mario-2026-12-03) (API, MCP, agentes, n8n, webhooks…).
- Antes de proponer: buscar el tema en `equipo/aprobados/` y `equipo/descartados/`. **No repetir** truco ni enlace.
- **Sale cuando:** el problema cabe en una frase y tiene una regla de una línea.

### Paso 2 · Ficha (investigador)

`salida/_equipo/1-investigacion/rNNN-slug.md`, numeración seguida (la última usada es **r041**). Contiene: enlace,
cuenta, visualizaciones y fecha (sin inventar), mecánica segundo a segundo, por qué engancha, con o sin voz, y cómo se
aplica a Nokfi con funciones que existen. Lo marcado «supuesto» se dice.

- **Sale cuando:** cada función citada tiene su comprobación (archivo y línea, o sección de `docs/api.md`).

### Paso 3 · Plan (revisor)

`salida/_equipo/2-aprobados/rNNN-plan.md`. Plantilla real: [`r017-plan.md`](equipo/aprobados/r017-plan.md). Lleva:

1. Modelo y montador; duración; en qué segundo entra Nokfi.
2. Zonas de pantalla (subtítulos 290-420 · título ≈ 440-600 · escena 600-1500 · rótulo fijo ≈ 1530).
3. Guion **segundo a segundo** con los textos exactos de pantalla y qué frase de voz cubre cada tramo.
4. Grabaciones necesarias (pantalla, datos que se escriben, tema claro u oscuro).
5. Piezas del montador (y si alguna no existe).
6. Fuentes de cada cifra con enlace y fecha de lectura; la cuenta completa.
7. Texto de la publicación con 3-5 etiquetas.
8. Si lleva voz: **el texto exacto para ElevenLabs**.

- **Sale cuando:** pasa la lista del revisor de [`SUBAGENTES.md`](SUBAGENTES.md) §3 y no repite un vídeo aprobado.
- El revisor no corrige por su cuenta las fechas de VERI*FACTU, el tope de 2.000 € ni el 130 al 19 %.

### Paso 4 · Voz (solo modelos con voz)

**Cómo escribir el texto** (detalle en [`metodo/03-GUION.md`](../metodo/03-GUION.md) y lecciones V1-V10 de
[`metodo/11-LECCIONES.md`](../metodo/11-LECCIONES.md)):

- Una idea por línea; cada línea será un subtítulo. Cada línea acaba en **punto**.
- Números **escritos como se dicen**: «ochocientos veintiséis con cuarenta y cinco». La cifra exacta va en pantalla.
- Tras «:» el locutor hace pausa: usarlos solo donde se quiera.
- Rutas de menú dichas como se habla: «Finanzas e Impuestos», no «Finanzas, Impuestos».
- Nada que suene a cifra junto a cifras («sin registrarte», no «sin cuenta»).
- «Nokfi», al final de una frase corta.
- G1: la voz lleva emoción (grito al principio, calma después).

**Lote.** La sesión principal deja el texto en `salida/lotes-voz/<lote>/texto.txt` y las frases de cada vídeo en
`salida/lotes-voz/_indice/lotes.json`. Mario lo locuta fuera, en ElevenLabs (voz «Martin Osborne – Deep and
Passionate», su plan comercial), y deja el audio **dentro de la carpeta del lote**, con cualquier nombre. Un lote
repartido no se reescribe: el audio se corta contra ese texto exacto.

**Elegir toma** (si hay varias):
1. Transcribir cada toma con Whisper `small` int8 (`video/herramientas/revisa_audio.py` o a mano).
   `faster_whisper` no decodifica algunos mp3: pasarle el audio ya decodificado con ffmpeg.
2. Quedarse con la que dice bien **todas las cifras y «Nokfi»**. Ante la duda, escucharla.

**Partir** (desde la raíz del repo; primero en prueba):

```bash
marketing/redes/video/.asr/bin/python marketing/redes/video/herramientas/partir_audio.py lote-09 <audio> --prueba
marketing/redes/video/.asr/bin/python marketing/redes/video/herramientas/partir_audio.py lote-09 <audio>
```

Deja por vídeo `video/voz/<id>.wav`, `<id>.tiempos.json` (tiempos por palabra), `<id>.externa.json` y
`video/voz/<id>/NN.wav` (cada frase suelta). Una frase con menos del 80 % reconocido marca el vídeo como **DUDOSO**:
no pasa a montaje. Para cambiar una sola frase:

```bash
…/partir_audio.py --retoque <id> <nº de frase> <audio con esa frase> ["texto nuevo"]
```

- **Sale cuando:** ninguna frase dudosa y revisados los avisos «sin pausa antes de la frase N» y «pausa abierta tras :».

### Paso 5 · Grabación de la app

- **Solo en la réplica local** con la cuenta de demo (`backend/scripts/demo-account.js`). Nunca producción, nunca
  datos reales. Tema claro u oscuro según el plan.
- Grabadores: `video/herramientas/grabar-clips-hd.js` (general) y `grabar-agentes.js` (pantalla Agentes). Graban
  fotograma a fotograma con reloj virtual: el resultado es el mismo aunque el portátil vaya lento.
- **`HD_SALIDA`** con ruta absoluta a `marketing/redes/salida/video/_biblio-hd/<biblio>/`. Sin ella, el grabador
  escribe en `salida/video/_biblio-hd/<id del guion>/` (arreglado el 2026-12-08). Nunca desde un worktree.
- Variables útiles: `HD_TEMA` (`dark` | `light`), `HD_FPS` (60 por defecto; las bibliotecas A van a 30), `HD_CODEC`.
  Pasos del guion de grabación: `ir`, `esperar`, `tocar`, `escribir`, `elegir`, `bajar`, `subir`, `leer`, `marca`,
  `adjuntar` (archivos a un `input[type=file]`; añadido el 2026-12-06, **sin revisar**).
- Ambos cargan `demo-account.js` desde una copia en `.claude/worktrees/…`. Si esa copia se borra, cambiar la ruta del
  `require` por la de `backend/scripts/demo-account`.
- Orden de ejemplo (la cabecera del script dice ejecutarlo desde `backend/`):

```bash
cd backend && PLAYWRIGHT_CORE=$(realpath ../../n8n-nodes-nokfi/node_modules/playwright-core) \
  HD_SALIDA=$(realpath ../marketing/redes/salida/video/_biblio-hd)/a1 HD_TEMA=light \
  node ../marketing/redes/video/herramientas/grabar-clips-hd.js ../marketing/redes/video/guiones/a1-hd.json [clip]
```

- Un plano de «resultado» empieza con la cifra ya completa (lección I6). Mirar cada plano en fotograma fijo antes de
  usarlo: sin avisos, sin pantallas vacías, sin nombres reales (lección I5).
- **Sale cuando:** existen `<clip>.mp4` y `<clip>.json` en `_biblio-hd/` y se ha mirado un fotograma de cada uno.

### Paso 6 · Montaje

Desde la raíz del repo:

```bash
export PLAYWRIGHT_CORE=$(realpath ../n8n-nodes-nokfi/node_modules/playwright-core)

# Con voz (M1-M5, S, V): guion JSON con "piezas": "v3"
node marketing/redes/video/herramientas/editor4.mjs marketing/redes/video/guiones/<id>.json --foto 0.5 4 9 15 21
node marketing/redes/video/herramientas/editor4.mjs marketing/redes/video/guiones/<id>.json --solapes
node marketing/redes/video/herramientas/editor4.mjs marketing/redes/video/guiones/<id>.json
node marketing/redes/video/herramientas/editor4.mjs marketing/redes/video/guiones/<id>.json --rehacer-sonido

# Sin voz (A): mismo esquema, sin --solapes
node marketing/redes/video/herramientas/a1.mjs marketing/redes/video/guiones/<id>.json --foto 0.5 3.2 9.6
node marketing/redes/video/herramientas/a1.mjs marketing/redes/video/guiones/<id>.json
```

| Montador | Archivos | Qué tiene |
|---|---|---|
| `editor4.mjs` | `editor4-pagina.html` + `editor4-piezas.js` (v3, M1-M5), `-piezas2.js` (lote 7), `-piezas3.js` (V1, V2), `-piezas4.js` (lotes 09-10: `opciones`, `linea`, `plano`, `objeto`, `apunte`, `tacha` con `rect`, complementos del `palito`), `-piezas5.js` (lote 11: `opciones` con `activa`, `hojaCalculo`, `mesa` de papeles, `movil` con pantallas), `-piezas6.js` (G1-G3: poses y efectos de tensión, [`piezas6.md`](equipo/montados/piezas6.md)) | Tiempos por **ancla** de la voz: `"3"` (empieza la frase 3), `"3$"` (acaba), `"4/palabra"`, `"2+0.4"`. La palabra va como la escribió Whisper (cifras en número). Opciones: `--foto t…`, `--solapes`, `--rehacer-sonido`, `--tiempo` |
| `a1.mjs` | `a1-pagina.html` + `a1-piezas.js` (A2-A4, tema claro) + `a1-piezas2.js` (A5-A10) + `a1-piezas3.js` (A11-A14, estilos no futuristas; solo con `"estilo"` en el guion) | Sin voz; tiempos al ritmo de la música (A1: 75 BPM, escenas de 3,2 s). Efectos sintetizados. Saca `video.mp4` y `video-sin-musica.mp4`. Opción: `--foto t…` |

- Las piezas de los lotes 09-10 y sus avisos: [`equipo/montados/piezas4.md`](equipo/montados/piezas4.md). Poses del
  `palito`: neutro, espera, habla, contento, senala, triste, sorpresa, cruza, telefono, relax (`piensa`, `ok` y `duda`
  son de la mascota, no del palito).
- Los guiones v3 de M1-M5 salen de `video/herramientas/generar-v3.py` y `generar-v3b.py`; el lote 7, de
  `generar-lote07.py`. Un guion nuevo puede partir de uno aprobado copiándolo.
- Música: solo pistas de [`musica-licencias.md`](musica-licencias.md), en `video/recursos/musica/`.
- **Regla del montaje caro:** primero `--foto` (segundos), luego `--solapes`, al final el vídeo entero. Los cambios
  se agrupan; nunca una pasada completa por un detalle.
- **No romper lo aprobado:** si se toca el código de una pieza, sacar con `--foto` los mismos instantes de un vídeo ya
  aprobado antes y después, y compararlos.
- **PC nuevo (2026-12-10):** 12 núcleos y 14 GB. Ya no hay límites de rendimiento: ni `taskset`, ni `-threads 2`, ni pausas por temperatura; los montadores, los grabadores y Whisper usan todos los núcleos.

### Paso 7 · Control de calidad

Tres puertas: sonido, fotogramas fijos y vídeo reproducido ([`metodo/09-CONTROL-DE-CALIDAD.md`](../metodo/09-CONTROL-DE-CALIDAD.md)).
Esta lista añade lo que ha fallado de verdad en los montajes del equipo (notas en [`equipo/montados/`](equipo/montados/)).

Medir:

```bash
ffmpeg -hide_banner -nostats -i video.mp4 -af ebur128=peak=true -f null - 2>&1 | tail -12   # LUFS y pico
ffmpeg -hide_banner -i video.mp4 -vf "fps=1,scale=270:-1,tile=6x5" -frames:v 1 hoja.png   # hoja de fotogramas
ffmpeg -hide_banner -i video.mp4 -vf blackdetect=d=0.1 -an -f null - 2>&1 | grep black      # negros
```

**Contenido**
- [ ] Resuelve un problema; la regla se entiende sin ver Nokfi.
- [ ] Nokfi entra entre el 70 y el 85 % y la grabación dura 2-3 s (los A, como diga su plan).
- [ ] Cada cifra cuadra en pantalla (escribir la cuenta en la nota: «826,45 + 173,55 = 1.000»).
- [ ] Rótulo fijo con el alcance («Datos de ejemplo», «Ejemplo inventado · consejo, no norma»).
- [ ] Si se enseña una respuesta de la API recortada, se dice («…») y la real se ha pedido ese mismo día (r026:
      `spendable_now` cambia con la fecha).
- [ ] Ninguna clave, IBAN ni dato personal en pantalla (IBAN siempre enmascarado `····1234`).
- [ ] Las pantallas de la app enseñan de verdad lo que dice el plan (r022: el detalle de la factura **no** muestra
      «Fecha de la operación»; la lupa se fue al número).

**Imagen** (hoja de fotogramas del vídeo final + fotos `--foto` en entradas y vuelos de cámara)
- [ ] Primer fotograma: gancho legible y compone como portada.
- [ ] Subtítulos en 290-420 px, contrastados; nada los tapa.
- [ ] `--solapes` limpio, o solo avisos «FUERA» pasajeros explicados en la nota (V1, V2).
- [ ] Ningún texto cortado en un borde (r022: «Fecha de la operación» cortada; se agrandó la factura).
- [ ] Ningún icono tapa texto (r023: el ✓ tapaba «que»; se le reservó sitio).
- [ ] Los objetos que caen no cruzan el título ni bajan bajo las etiquetas (V2 a 10,5 s; `anim: "cae"`).
- [ ] Lo que se mueve no roza marcos (V1: el paquete roza la puerta a 27,8 y 32,0 s).
- [ ] El rótulo fijo de abajo no pasa de y ≈ 1530 (el revisor avisa a partir de 1560).
- [ ] Texto que se descifra (A): legible entero al menos 1 s antes de cambiar; usar `revela` (r028: la regla seguía
      revuelta en el 19,6).
- [ ] Letra de código y tarjetas: ≥ 27 px; menos se lee «justo» en el móvil (r026, r028). Rótulos ≥ 30 px (r029 a 22 px).
- [ ] Ninguna vista final demasiado pequeña (V1).
- [ ] Colores Nokfi; sellos azules, nunca verdes; nada en rojo de fondo.
- [ ] En bucle (A3, A7): el último fotograma es igual que el primero.

**Sonido**
- [ ] Mezcla final entre −14 y −16 LUFS integrados, pico ≤ −1 dB. Si sale más alta, bajar solo el audio
      (A4: de −14,4 a −16,0) y copiar el vídeo tal cual.
- [ ] Subtítulos contra la voz: comprobar con Whisper 2-3 palabras clave y su segundo (V1: «210.» en 25,5 s).
- [ ] La música no tapa la voz; los efectos no caen sobre una sílaba.
- [ ] Sin negros (`blackdetect`).

**Puerta final:** una persona lo ve entero con sonido y sin él. Sin sonido se entiende en 3 s.

### Paso 8 · Entrega

- Carpeta `salida/PILOTOS/<id>/` con `video.mp4`, `portada.png`, `texto.txt` (y `titulo.txt`, `portada-ms.txt` de
  `editor4.mjs`; `video-sin-musica.mp4` de `a1.mjs`).
- Nota del montador en `salida/_equipo/3-montados/<id>.md`: ruta, duración, LUFS (con y sin música), comprobaciones,
  cambios respecto al plan y **defectos pendientes numerados**. Modelo: [`r028-antes-de-pagar.md`](equipo/montados/r028-antes-de-pagar.md).
- La sesión principal copia los `.md` a `docs/nokfi/equipo/`, actualiza [`ESTADO.md`](ESTADO.md) (se escribe a mano) y le
  enseña el vídeo a Mario. `video/herramientas/estado.py` genera aparte un tablero automático en `docs/nokfi/TABLERO.md`
  con datos de la etapa 2; no sustituye a `ESTADO.md`.
- `salida/VIDEOS-TOP/`: copias de los que **más le gustan a Mario** (lo decide él).
- `salida/PARA-SUBIR/NNN-tema/`: **solo con el visto bueno de Mario y lo mueve él o lo pide él.** Ni subagentes ni
  sesiones lo tocan por iniciativa propia.

### Paso 9 · Publicación (la hace Mario)

Detalle en [`metodo/08-PUBLICACION.md`](../metodo/08-PUBLICACION.md) y [`APLICACION.md`](APLICACION.md) §8.

- A mano desde `PARA-SUBIR/`; lo subido pasa a `SUBIDOS/`.
- **Uno al día** (dos como mucho), **4-5 h entre vídeos**, nunca en ráfaga: la cuenta ya fue penalizada en octubre.
- Portada: el fotograma de los primeros 0,9 s (`portada-ms.txt`).
- Texto: qué se ve · aviso «ejemplo» u «orientativo» si procede · la llamada del cierre · 3-5 etiquetas.
- Etiqueta de contenido con IA (la voz es sintética).
- Si la cuenta es de empresa: solo música de la biblioteca comercial o la nuestra con licencia. Para eso se entrega
  `video-sin-musica.mp4` en los A.
- Buffer («modo viaje») solo si Mario lo pide.
- Antes de publicar x024 o x030: comprobar si el RDL 43/2026 se ha convalidado.
- Cifras a los 3 y 7 días en [`REGISTRO-VARIANTES.md`](REGISTRO-VARIANTES.md) ([`metodo/10-APRENDIZAJE.md`](../metodo/10-APRENDIZAJE.md)).

---

## 4. Errores aprendidos: qué no hacer y por qué

De los motivos de descarte ([`equipo/descartados/`](equipo/descartados/)), las notas de montaje y
[`metodo/11-LECCIONES.md`](../metodo/11-LECCIONES.md).

**Al elegir la idea**

| No hagas | Por qué | Caso |
|---|---|---|
| Un vídeo que enseña o anuncia la app | No resuelve nada; los de sintaxio que solo anuncian se quedan en ~1.000 visitas | regla 2026-12-05 |
| Repetir el truco o el mensaje de un aprobado | Mario pide variedad real; el revisor lo descarta | r020, r024, r027, r030, r032, r033, r035, r036 |
| Una idea que es estética pura (sonido, dibujo con código) | Es bonita pero no deja regla | r009, r015 |
| Una chuleta o calendario sin escena | No hay problema concreto ni truco | r010 |
| Un tema que no cabe en una línea | Pierde la regla; si necesita requisitos y plazos, no vale | r014, r025 |
| Presentar el IVA como dinero que «te quitan» | Engañoso: el IVA no es del autónomo | r011 |
| Inventar tiempos, porcentajes o comparativas | Sin cifra comprobable no se publica | r001, «elige A o B» |
| Prometer una función que no existe tal cual | Solo se nombra de palabra, o no se usa | r001; «porcentaje deducible» |
| Basarse en un falso efecto o un acertijo sin trampa limpia | No se puede comprobar | r014 («Cambridge»), r016 |
| Volver a M1-M5 con otra piel | Se ve igual (lección I1) | r007 |
| Tres vídeos seguidos del mismo tema | Cansa; alternar IVA, cobros, gastos, facturas, API/MCP/agentes | cobros: x025, x031, x035, x037 |
| Tema que otra sesión está cambiando en la app | La grabación caduca | r025 (gastos metidos tarde) |

**Al montar**

| No hagas | Por qué | Caso |
|---|---|---|
| La app a pantalla completa con voz de principio a fin | «Aburridos e iguales» | lección I9, x023-x032 |
| Subtítulos abajo o del color del fondo | Regla de Mario; se pierden | M1-M5 v2 → v3 |
| Fondos amarillos, rojos, verdes o morados; sellos verdes | Fuera de los colores Nokfi | v2 → v3; A3 |
| Dejar texto descifrándose cuando hay que leerlo | No da tiempo a leer la regla | r028 |
| Letra pequeña en código o rótulos | No se lee en el móvil | r026, r028, r029 |
| Fiarse de `--solapes` en `a1.mjs` | No existe: revisar a ojo | A4 |
| Usar `piensa`, `ok` o `duda` en el `palito` | No son poses suyas | piezas4 |
| Grabar sin `HD_SALIDA` o en un worktree | Se pierde o se borra (pasó el 2026-12-05 con 8 fichas) | EQUIPO |
| Normalización dinámica del volumen | El volumen sube y baja (lección V3) | `editor.mjs` |
| Una pasada completa por cada cambio | 30 min perdidos cada vez (lección R2) | — |

**Al publicar**

| No hagas | Por qué |
|---|---|
| Publicar varios seguidos | TikTok hundió la cuenta el 11-12 de octubre (lección P1) |
| Bucles automáticos contra Buffer | Agotaron el cupo de su API (lección P2) |
| Fabricar un lote sin aprobar el anterior | Decenas de vídeos tirados (lección R1) |
| Prometer ahorro («ahorra X €») o dar consejo personalizado | [`guia-estilo.md`](guia-estilo.md) §4 |

---

## 5. Reglas fijas de Mario

| Regla | Desde | Fuente |
|---|---|---|
| El vídeo resuelve un problema; la app, prueba breve o mención al final | 2026-12-05 | [`MODELOS.md`](MODELOS.md) |
| Sin caras, manos ni personas reales; sin imágenes generadas | 2026-12-03 | [`SUBAGENTES.md`](SUBAGENTES.md) |
| Subtítulos contrastados en la mitad superior | 2026-12-02 | [`MODELOS.md`](MODELOS.md), reglas comunes 6 |
| Nada superpuesto; texto legible y con contraste | 2026-12-02 | idem 1-2 |
| Colores Nokfi: blanco, azules, gris y negro | 2026-12-02 | idem 3 |
| Texturas realistas, animación cuidada, muchos cambios en pantalla | 2026-12-02 | idem 4-5 |
| Voz siempre (ElevenLabs, la locuta Mario), salvo los modelos A | 2026-12-03 | [`MODELOS.md`](MODELOS.md) § A1 |
| Nada de vídeos solo con música, salvo los A; audio revisado con Whisper | 2026-10 | [`ESTADO.md`](ESTADO.md) §2 |
| Temas variados: también API, MCP, agentes, n8n, webhooks | 2026-12-03 | [`MODELOS.md`](MODELOS.md) |
| Estilos variados en los sin voz (no todos futurista/hacker) | 2026-12-07 | idem |
| M3, el que menos gusta: usarlo poco | 2026-12-03 | idem |
| Música solo con licencia comercial, fuera de Content ID; se descarga solo con su aprobación | 2026-12-06 | [`musica-licencias.md`](musica-licencias.md) |
| Lotes pequeños (≈ 8) con visto bueno antes del siguiente | 2026-10 | [`metodo/01-FLUJO.md`](../metodo/01-FLUJO.md) |
| `PARA-SUBIR/` y Buffer no se tocan; sube él, a mano | 2026-10 | [`APLICACION.md`](APLICACION.md) §1 |
| Nunca en ráfaga: 4-5 h entre vídeos | 2026-10-12 | idem |
| Todo gratis; la voz es la única herramienta de pago | siempre | idem |
| Sin límites de rendimiento en el PC nuevo (12 núcleos, 14 GB) | 2026-12-10 | [`SUBAGENTES.md`](SUBAGENTES.md) |
| No iniciar sesión en redes, no resolver CAPTCHA, no descargar vídeos ni audios sin su visto bueno | 2026-12-05 | idem |
| Subagentes sin worktree y sin commits | 2026-12-05 | idem |
| Solo funciones que existen; la app solo en la réplica local con la cuenta demo | siempre | idem |
| Mario tiene la última palabra: el revisor aprueba ideas, no vídeos para publicar | 2026-12-05 | [`EQUIPO.md`](EQUIPO.md) |

---

## 6. Glosario

| Término | Qué es |
|---|---|
| **Modelo** | Receta aprobada de cómo se ve y se mueve un vídeo (M1-M5, S, V, A, G1). Ver [`MODELOS.md`](MODELOS.md) |
| **Formato** (F1-F10) | Estructura del guion (recorrido, la cifra, el mito…). Sigue valiendo dentro de un modelo. [`metodo/12-FORMATOS.md`](../metodo/12-FORMATOS.md) |
| **Ficha** (`rNNN`) | Lo que entrega el investigador: un vídeo viral analizado y cómo aplicarlo |
| **Plan** (`rNNN-plan`, `bNN-plan`) | Guion segundo a segundo del revisor; `b` = sale del banco de problemas |
| **Lote** | Grupo de vídeos con voz que Mario locuta de una vez (`salida/lotes-voz/lote-NN/`) |
| **Toma** | Cada versión de un mismo audio que pasa Mario |
| **Ancla** | Tiempo atado a la voz en el guion de `editor4.mjs` (`"3/palabra"`) |
| **Piezas** | Elementos de dibujo de cada montador (`editor4-piezas*.js`, `a1-piezas*.js`) |
| **`--foto`** | Fotogramas sueltos en segundos, sin montar el vídeo |
| **`--solapes`** | Revisor automático de `editor4.mjs`: texto que pisa, se sale o contrasta poco |
| **Biblioteca HD** | Grabaciones de la app en `salida/video/_biblio-hd/<biblio>/` |
| **Réplica local** | La app en el portátil con la cuenta de demo; nunca producción |
| **`PILOTOS/`** | Todo lo montado, aprobado o no |
| **`VIDEOS-TOP/`** | Copias de los favoritos de Mario |
| **`PARA-SUBIR/`** | Cola de publicación; solo Mario |
| **Bandeja** | `salida/_equipo/`, fuera de git, donde escriben los subagentes |
| **LUFS** | Volumen percibido; el objetivo es −14 a −16 integrado |
| **Regla de una línea** | El truco que el espectador se lleva aunque no use Nokfi |
| **Llamada social** | Cierre que pide compartir o comentar, no descargar |
| **Modo prueba / `nk_test_`** | Claves de prueba de la API con datos inventados; valen en todos los planes |
