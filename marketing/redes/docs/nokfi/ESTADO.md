# Estado de los vídeos y cómo seguir (actualizado 2026-12-10)

Este documento es para retomar el trabajo de vídeos **sin depender de ninguna sesión de Claude**. Léelo primero; después
[`MODELOS.md`](MODELOS.md) (qué modelos hay y sus reglas), [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md) (cómo se hace un vídeo de principio a fin), [`EQUIPO.md`](EQUIPO.md) (el circuito de los subagentes) y
[`APLICACION.md`](APLICACION.md) (carpetas, órdenes y el portátil).

## 1. Qué está aprobado

| Vídeo | Modelo | Dónde | Voz |
|---|---|---|---|
| M1-M5 v3 (x023, x024, x026, x028…) | M1-M5 | `salida/PILOTOS/x0NN-…-v3/` | sí |
| a1-mcp-agente | A1 futurista | `salida/VIDEOS-TOP/` | no |
| a2-mapa-agente | A2 mapa | `salida/VIDEOS-TOP/` | no |
| a3-ia-lee-nokfi-comprueba | A3 bucle | `salida/VIDEOS-TOP/` | no |
| v1-viaje-del-dato | V1 (lote 08, toma 3) | `salida/VIDEOS-TOP/` | sí |
| v2-dos-torres | V2 (lote 08, toma 3) | `salida/VIDEOS-TOP/` | sí |
| a4-pausa-y-elige | A4 reto | `salida/VIDEOS-TOP/` | no |

Montados el 2026-12-06, **pendientes del visto bueno de Mario** (en `salida/PILOTOS/`, sin voz, `a1.mjs` + `a1-piezas2.js`):

| Vídeo | Modelo | Dónde | Voz |
|---|---|---|---|
| r026-saldo-no-es-gastable | A7 cuadrícula (12 s, bucle) | `PILOTOS/` | no |
| r028-antes-de-pagar | A8 inspección (25,6 s) | `PILOTOS/` | no |
| r029-coge-tu-calculadora | A9 calculadora (24 s) | `PILOTOS/` | no |
| r023-examen-del-autonomo | A6 examen (28,8 s) | `PILOTOS/` | no |
| r022-factura-mal-bien | A5 mal/bien (28 s) | `PILOTOS/` | no |

Defectos menores: [`equipo/montados/`](equipo/montados/). Falta r031 (A10, serie API 1/3-3/3).

Montados el 2026-12-08, ronda 6, **pendientes del visto bueno de Mario** (en `salida/PILOTOS/`, sin voz, `a1.mjs` +
`a1-piezas3.js`, estilos no futuristas; notas en [`equipo/montados/`](equipo/montados/)):

| Vídeo | Modelo | Dónde | Voz |
|---|---|---|---|
| a11-que-la-haga-el-pedido | A11 tipográfico sobre blanco (14,4 s, bucle) | `PILOTOS/` | no |
| a12-cinco-cifras-el-dia-1 | A12 móvil 3D sobre fondo claro (22 s) | `PILOTOS/` | no |
| a13-el-mismo-cafe-dos-veces | A13 ilustración plana (20 s; tarjeta «Fugas» dibujada con rótulo «Ejemplo») | `PILOTOS/` | no |
| a14-que-te-avise-cuando-pase | A14 mapa de luz sobre marino (18 s) | `PILOTOS/` | no |

`salida/VIDEOS-TOP/` guarda **los que más le gustan a Mario** (copias; los originales siguen en `PILOTOS/`).
Ninguno se ha pasado a `PARA-SUBIR/`: eso lo decide Mario. No tocar `PARA-SUBIR/` ni Buffer.

Defectos menores conocidos (sin arreglar, Mario no los pidió): en V1 el paquete roza la puerta a 27,8 y 32,0 s y la
vista final queda pequeña; en V2 un bloque baja un instante bajo las etiquetas al caer.

## 2. Qué espera la voz de Mario (ElevenLabs)

Mario locuta fuera con ElevenLabs y deja el audio en la carpeta del lote. Los textos que hay que pegar están en
`salida/lotes-voz/<lote>/texto.txt` y las frases de cada vídeo, en `salida/lotes-voz/_indice/lotes.json`.

| Lote | Vídeos | Plan del revisor |
|---|---|---|
| lote-09 | s1-iva-incluido, s2-fecha-de-pago, s1-luz-de-casa, s1-rectificativa | r017, r018, r019, r021 |
| lote-12 (G, el dueño al límite, ronda 6) | g1-ciento-veinte-facturas, g2-dia-uno-otra-vez-el-excel, g3-dos-veces-la-misma-factura | g1-plan, g2-plan, g3-plan (voz con etiquetas de emoción de ElevenLabs v3; dos tomas) |
| lote-11 (IA de Nokfi, ronda 5) | s2-tres-formas-de-meter-una-factura, s1-consejos-para-todos, m4-tres-preguntas-antes-de-subir, m1-no-dejes-que-la-ia-sume, m5-una-carpeta-una-frase | r041, r038, r040, r034, r037 |
| lote-10 | s2-sin-nif-400, s1-particular-sin-retencion, s1-pago-en-efectivo, s1-iva-fuera-de-plazo, s1-iva-negativo, s1-cuanto-guardar-facturas | b10, b06, b03, b04, b12, b16 |

Los planes completos están en [`equipo/aprobados/`](equipo/aprobados/); el texto del lote 11 también en
[`equipo/aprobados/lote-11-texto-elevenlabs.txt`](equipo/aprobados/lote-11-texto-elevenlabs.txt). Ronda 5: inventario de lo que hace la IA de Nokfi en
[`equipo/investigacion/inventario-ia.md`](equipo/investigacion/inventario-ia.md); r039 (cliente que no existe) en espera de probar el chat en la réplica local.

Cuando llegue el audio:
1. Si Mario pasa varias tomas, escucharlas todas con Whisper (`video/herramientas/revisa_audio.py` o Whisper `small`
   int8) y elegir la que dice bien las cifras y «Nokfi». `faster_whisper` no decodifica algunos mp3: pasarle el
   audio ya decodificado con ffmpeg (array numpy).
2. Partir: `marketing/redes/video/.asr/bin/python marketing/redes/video/herramientas/partir_audio.py lote-09 <audio> --prueba`
   y, si sale bien, sin `--prueba`. Deja `video/voz/<id>.wav` y sus tiempos.
3. El montador monta cada vídeo con `editor4.mjs` (`"piezas":"v3"`) siguiendo su plan; salida en `salida/PILOTOS/<id>/`.
4. Revisar fotogramas y volumen (unos −14/−16 LUFS) y enseñárselos a Mario.

## 3. El equipo de subagentes

Investigador de vídeos y de música → revisor → montador; ficha de cada uno en [`SUBAGENTES.md`](SUBAGENTES.md) y circuito en [`EQUIPO.md`](EQUIPO.md). Las fichas y planes en Markdown se guardan en
[`equipo/`](equipo/) (en git). La bandeja de trabajo `salida/_equipo/` sigue siendo el sitio donde escriben los
subagentes mientras trabajan; al acabar cada ronda se copian sus `.md` a `docs/nokfi/equipo/`.

Rondas hechas:
- **Ronda 1-2 (2026-12-05):** fichas r001-r021; aprobadas r002 (→A2), r003 (→V1), r005 (→A3), r006 (→V2), r013 (→A4),
  r017, r018, r019, r021; el resto, descartadas con su motivo.
- **Ronda 3 (2026-12-05):** estudio de sintaxio.es ([`equipo/investigacion/sintaxio-analisis.md`](equipo/investigacion/sintaxio-analisis.md))
  y banco de problemas b01-b20 ([`equipo/investigacion/banco-problemas.md`](equipo/investigacion/banco-problemas.md));
  aprobados b03, b04, b06, b10, b12, b16 (lote 10).
- **Ronda 5 (2026-12-06):** vídeos CON VOZ sobre la IA de Nokfi: fichas r032-r041 e inventario de la IA; aprobadas r034, r037,
  r038, r040 y r041 (lote 11); r039 en espera de probar el chat en la réplica local; el resto, descartadas.
- **Ronda 4 (2026-12-06):** 10 fichas nuevas r022-r031 (6 sin voz: r022, r023, r026, r027, r028, r029), en [`equipo/investigacion/`](equipo/investigacion/); referencias de YouTube Shorts (TikTok no deja buscar sin sesión). Revisor: aprobadas 6, todas sin voz con `a1.mjs`:
  - r022 → A5 mal/bien;
  - r023 → A6 examen con barra;
  - r026 → A7 cuadrícula «el saldo no es lo que puedes gastar»;
  - r028 → A8 inspección antes de pagar a un proveedor;
  - r029 → A9 coge tu calculadora (× 1,06);
  - r031 → A10, serie cerrada «API en 30 s», 1/3-3/3.

  Descartadas: r024, r025, r027 y r030. Los planes están en [`equipo/aprobados/`](equipo/aprobados/).

  Orden de montaje: r026, r028 (sin grabación), r029 y r023 (grabar `calc-ret-15` y `calc-ret-7`), r022 (`factura-emitida`) y r031 (`webhooks`, `idem`).

  En r026 hay que volver a pedir la respuesta real de `spendable_now` el día de montar, porque los impuestos cambian con la fecha. El montador
  ya hizo las piezas de los lotes 09 y 10 en `editor4-piezas4.js`: `opciones`, `linea`, `plano`, `objeto` (caja,
  papelera, cajón, calendario, tique, sobre, factura…), `apunte`, `tacha` con `rect` y complementos del `palito`
  (`casco`, `lleva`). Qué pieza usa cada plan y avisos para montarlos: [`equipo/montados/piezas4.md`](equipo/montados/piezas4.md).
  Avisos: `piensa`, `ok` y `duda` no son poses del palito (usar `espera` o `contento`); el «marco con la grabación» de los
  planes es un `app` con `caja:{…, marco:"#FFFFFF", giro:2}`; pasar `--solapes` antes del montaje final.

## 4. Herramientas

Todas en `marketing/redes/video/herramientas/` (lo de marketing se queda en marketing; nada en `backend/`):

| Archivo | Para qué |
|---|---|
| `editor4.mjs` + `editor4-pagina.html` + `editor4-piezas*.js` | Montador de M1-M5, V1, V2 y los S (con voz). Piezas: `editor4-piezas.js` (v3), `-piezas2` (lote 7), `-piezas3` (V1, V2), `-piezas4` (lotes 09-10), `-piezas5` (lote 11) y `-piezas6` (G1-G3: poses `grita`, `cortocircuito`, `respira`, `duerme` y efectos de tensión; [`piezas6.md`](equipo/montados/piezas6.md)) |
| `generar-v3.py`, `generar-v3b.py`, `generar-lote07.py` | Generan los guiones JSON de M1-M5 v3 y del lote 7 |
| `estado.py` | Genera `docs/nokfi/TABLERO.md` (tablero automático, con datos de la etapa 2). Este `ESTADO.md` se escribe a mano |
| `a1.mjs` + `a1-pagina.html` + `a1-piezas.js` (A2-A4) + `a1-piezas2.js` (A5-A10) + `a1-piezas3.js` (A11-A14; solo si el guion lleva `"estilo"`) | Montador de los modelos A (sin voz, música y efectos sintetizados; sin `--solapes`) |
| `partir_audio.py`, `revisa_audio.py` | Partir y revisar la voz de ElevenLabs |
| `grabar-clips-hd.js`, `grabar-agentes.js` | Grabar escenas de la app en la réplica local (cuenta demo). Usan `demo-account.js` de una copia de trabajo en `.claude/worktrees/`; si se borra, cambiar esa ruta por `backend/scripts/demo-account` |

`HD_SALIDA` elige la carpeta de la grabación; sin ella va a `salida/video/_biblio-hd/<id del guion>/` (ruta por defecto arreglada el 2026-12-08).
Órdenes exactas: [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md) §3.

Grabaciones ya hechas: `salida/video/_biblio-hd/` (`a1/`, `agentes/`, `ia/`, `lote06/`, `piloto/`).

## 5. Reglas que no se olvidan

- **El vídeo resuelve un problema del espectador**; la app, como mucho, una prueba breve o la mención al final.
- Sin caras, manos ni personas reales; sin imágenes generadas. Subtítulos contrastados en la mitad superior; nada
  superpuesto; colores Nokfi. Voz siempre, salvo los modelos A (sin voz). Música solo con licencia
  ([`musica-licencias.md`](musica-licencias.md)).
- **PC nuevo (2026-12-10):** 12 núcleos y 14 GB. Ya no hay límites de rendimiento: ni `taskset`, ni `-threads 2`, ni pausas por temperatura; los montadores, los grabadores y Whisper usan todos los núcleos.
- Subagentes sin worktree y sin commits; los commits los hace la sesión principal, en español y con archivos concretos.
- Todo gratis. No iniciar sesión en TikTok ni descargar vídeos.
- Antes de publicar x024/x030: comprobar si el RDL 43/2026 se ha convalidado.

## 6. Siguiente paso

- **Montador (2026-12-08):**
  - Ya hecho:
    - piezas5: `opciones` con `activa`, `hojaCalculo`, `mesa` de papeles y `movil` con pantallas;
    - grabaciones del lote 11 en `_biblio-hd/ia/` (import-xml, import-aviso, chat-privacidad, diagnostico, carpeta-frase).
  - Falta:
    - r034 (la réplica no tiene IA: decidir si se graba con IA o solo el Excel cargado);
    - r031 (A10, con un estilo no futurista).
  - Fallo visto en la cuenta de demo: las «Cifras clave» del diagnóstico de ejemplo salen como 3,45 €, 4,65 € y 2,91 € (miles mal formateados en `sampleReport` de `demo-account.js`; es código del backend, no se ha tocado).

- **Ronda 6 revisada (2026-12-08):**
  - G1, G2 y G3 aprobados, con voz (lote 12).
  - Sin voz y con estilos nuevos, cada uno hermano de un G: A11 tipográfico (r051), A12 móvil 3D (r050), A13 ilustración plana (r048) y A14 mapa de luz (r054).
  - Al publicar, dejar una semana entre cada G y su hermano.
  - Lo que el montador necesita nuevo (poses `grita`, `cortocircuito`, `respira`; efectos `flash`, `apagon`…) está en los planes `equipo/aprobados/g*-plan.md`.
  - G3 y A13 necesitan cargos duplicados en la réplica local, o se dibujan con el rótulo «Ejemplo».

- **Montador (2026-12-06/08):** `editor4-piezas5.js` y el paso `adjuntar` de `grabar-clips-hd.js` están en git (commit
  `ae3007b`); las piezas de la ronda 6 (`editor4-piezas6.js`, `a1-piezas3.js`, guiones A11-A14), en `98c3c2e`.
- **PC nuevo (2026-12-10), listo:** se copió el Escritorio entero; se instalaron Node 24 y el Chromium de Playwright
  (`~/.cache/ms-playwright`, con `playwright-core` 1.63 de `n8n-nodes-nokfi`) y se rehízo Whisper en `video/.asr`
  (Python 3.14, `faster-whisper` 1.2.1 con `av` < 16). Probado: V1 (45 s) se monta entero en 1,7 min y A3 en 0,4 min,
  con los mismos fotogramas y el mismo volumen que los aprobados. `grabar-clips-hd.js` sigue cargando `demo-account.js` del worktree
  `agent-ae24e263f5a0b5f13`, que lleva `SHOTS_DATE` (la cuenta de ejemplo vive en el día de la grabación); eso se
  queda en local, sin pasar a `main`.
- **Los sin voz cambian de estilo** (Mario, 2026-12-07): no todos futurista/hacker; ver `MODELOS.md`.

- **Música (pedido de Mario, 2026-12-06):** hay 6 pistas (`musica-licencias.md`). De las 6 recomendadas en
  [`equipo/investigacion/musica-01.md`](equipo/investigacion/musica-01.md) (19 pistas) se descargaron 3; quedan Business
  Technology, Pizzicato Flow y Time is Ticking, que serán la 7, la 8 y la 9. Al descargar: mirar ese día que la página NO
  diga «Content ID Registered» y apuntar enlace y fecha de comprobación en `musica-licencias.md`.
- **Pregunta para Mario: ¿cuál es la cuenta de TikTok?** `APLICACION.md` y `marketing/redes/README.md` dicen @nokfi4;
  `guia-estilo.md` dice @nokfiapp desde el 2026-10-18 («@nokfi4 quedó marcada como bot»). No se ha cambiado ninguna.

1. Visto bueno de Mario a r022-r029 y A11-A14 (en `PILOTOS/`) y montaje de r031 (A10; falta grabar `webhooks` e `idem`).
2. Cuando lleguen los audios de los lotes 09 y 10 → partir → montar con las piezas nuevas.
3. Actualizar este documento y [`MODELOS.md`](MODELOS.md) al acabar cada paso.
