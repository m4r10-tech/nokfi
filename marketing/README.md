# Marketing de Nokfi: la fábrica de vídeos

Vídeos cortos (TikTok e Instagram) **de edición experta, pocos y buenos**. Todo lo de marketing vive en esta carpeta:
herramientas, vídeos, voz, documentos y publicación. Nada de herramientas de vídeo fuera de aquí.

## El flujo

```
1 idea o réplica ─► 2 investigación ─► 3 preparación ─► 4 montaje ─► control ─► Mario ─► publicar
  videos/1-ideas                        videos/2-preparados  videos/3-montados        videos/4-aprobados  publicar/
```

Tres maneras de empezar un vídeo (las tres acaban en la misma carpeta y el mismo control):

| Mario pasa… | Se hace |
|---|---|
| **un prompt** | se convierte en brief en el `plan.md` y se programa a medida (`"pagina"`, [`FABRICA.md`](docs/FABRICA.md) §7) |
| **un vídeo** | se replica: se desmonta en [`replicas/`](replicas/README.md) y se monta con las piezas o a medida |
| **una idea** | se busca el prompt que mejor encaja en [awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) ([estudio](docs/investigacion/prompts-de-video.md)), se adapta a Nokfi y se programa a medida |

Cada vídeo es **una carpeta** (`videos/<paso>/<id>/`) que avanza de paso entera. Dentro, siempre lo mismo:
`plan.md` (investigación, plan de edición y notas de montaje), `guion.json` (lo que lee el montador) y, fuera de git,
`referencia/`, `voz/`, `pruebas/` y `entrega/`.

## Dónde está cada cosa

| Carpeta | Qué hay |
|---|---|
| [`docs/`](docs/) | [`FABRICA.md`](docs/FABRICA.md) cómo se hace un vídeo, paso a paso y con las órdenes · [`OFICIO.md`](docs/OFICIO.md) ganchos, guion, edición, sonido, control y lecciones · [`MODELOS.md`](docs/MODELOS.md) recetas aprobadas · [`ESTADO.md`](docs/ESTADO.md) en qué punto está cada vídeo · [`PUBLICAR.md`](docs/PUBLICAR.md) perfil, tono, cuándo publicar y cómo leer las cifras · [`musica-licencias.md`](docs/musica-licencias.md) |
| [`docs/investigacion/`](docs/investigacion/) | estudios que se reutilizan, [`edicion-experta.md`](docs/investigacion/edicion-experta.md) (por qué se ven «regular», catálogo de métodos de edición y hoja de ruta), [`prompts-de-video.md`](docs/investigacion/prompts-de-video.md) (vídeos desde una idea: el patrón de los prompts virales), [`efectos-de-sonido.md`](docs/investigacion/efectos-de-sonido.md) (los ~100 efectos del vídeo profesional y el banco) y [`descartados.md`](docs/investigacion/descartados.md) |
| [`videos/`](videos/) | un vídeo por carpeta, en el paso del flujo en que está |
| [`lotes-voz/`](lotes-voz/) | textos para ElevenLabs por lote, `lotes.json` (frases de cada vídeo) y `VOZ.txt` (ajustes de la voz) |
| [`fabrica/`](fabrica/) | `montar/` (montadores y piezas) · `grabar/` (grabadores de la app) · `voz/` (cortar y revisar la voz) · `recursos/` (fuentes, música, efectos, texturas y grabaciones) |
| [`replicas/`](replicas/README.md) | vídeos de otros que merece la pena replicar: una ficha por vídeo y su índice |
| [`publicar/`](publicar/) | `viaje.mjs` (modo viaje con Buffer, solo si Mario lo pide), `historial/` y, fuera de git, `para-subir/` y `subidos/` |
| `archivo/` | todo lo viejo, fuera de git (etapas 1-3, documentos antiguos, versiones descartadas) |

## Órdenes de cada día (desde `marketing/`)

```bash
node fabrica/montar/editor4.mjs videos/<paso>/<id> --foto 0.5 4 9   # con voz: fotos sueltas
node fabrica/montar/editor4.mjs videos/<paso>/<id> --solapes         # con voz: revisor de solapes
node fabrica/montar/editor4.mjs videos/<paso>/<id>                   # con voz: vídeo entero → entrega/
node fabrica/montar/a1.mjs      videos/<paso>/<id> [--foto t…]       # sin voz y anuncios
node fabrica/montar/a1.mjs      videos/<paso>/<id> --borrador        # a medida ("pagina"): rápido, sin acabado «pro»
fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py lote-NN [audio] [--prueba]   # cortar la voz de un lote
HD_TEMA=light node fabrica/grabar/grabar-clips-hd.js fabrica/recursos/grabaciones/<biblioteca>/grabacion.json [clip]
```

Puesta en marcha en un PC nuevo: [`FABRICA.md`](docs/FABRICA.md) §10.

## Reglas que no se olvidan

- El vídeo resuelve un problema; la app, prueba breve (salvo una réplica de anuncio que pida Mario).
- Solo funciones que existen y cifras con fuente oficial; la app, solo en la réplica local con la cuenta de demo.
- Sin caras, manos ni imágenes generadas; subtítulos en la mitad superior; colores Nokfi; −14 a −16 LUFS.
- Mario aprueba y publica, a mano, uno al día. `publicar/para-subir/` y Buffer no se tocan sin él.
- Todo gratis; nunca claves ni el contenido de un `.env`.
