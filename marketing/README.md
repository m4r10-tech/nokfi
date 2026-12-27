# Marketing de Nokfi: la fábrica de vídeos

Vídeos cortos (TikTok e Instagram) **de edición experta, pocos y buenos**. Todo lo de marketing vive en esta carpeta:
herramientas, vídeos, voz, documentos y publicación. Nada de herramientas de vídeo fuera de aquí.

## El flujo

Los vídeos se hacen con el **workflow** (n8n en local): un formulario para empezar, Claude Code programando cada paso y
Mario aprobando en cada parada. Cómo se usa: [`workflow/COMO-SE-USA.md`](workflow/COMO-SE-USA.md).

```
entrada ─► brief ─► (Mario) ─► escena ─► voz ─► borrador ─► (Mario) ─► final ─► control ─► (Mario) ─► guardar
videos/1-ideas       videos/2-preparados                              videos/3-montados    videos/4-aprobados
```

Tres maneras de empezar un vídeo (el método se elige en el formulario; los pasos son los mismos):

| Mario pasa… | Se hace |
|---|---|
| **un prompt** | se convierte en brief en el `plan.md` y se programa a medida (`"pagina"`, [`FABRICA.md`](docs/FABRICA.md) §7) |
| **un vídeo** | se replica: se desmonta en [`biblioteca/referencias/videos/`](biblioteca/referencias/videos/README.md) y se monta a medida |
| **una idea** | se busca el prompt que mejor encaja en [awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) ([estudio](docs/investigacion/REFERENCIAS.md)), se adapta a Nokfi y se programa a medida |

Cada vídeo es **una carpeta** `videos/<paso>/<número>-<descripción>/` (p. ej. `056-del-caos-a-nokfi`) que avanza de paso
entera. El número es único en toda la fábrica (lo comparte `publicar/para-subir/`). Dentro, siempre lo mismo:
`entrada.md` (lo que pasó Mario), `plan.md` (brief), `guion.json` (lo que lee el montador), `escena.html` (vídeo a
medida), `registro.md` (bitácora del workflow) y, fuera de git, `referencia/`, `voz/`, `pruebas/` y `entrega/`.

## Dónde está cada cosa

| Carpeta | Qué hay |
|---|---|
| [`workflow/`](workflow/) | el workflow: [`COMO-SE-USA.md`](workflow/COMO-SE-USA.md) · `n8n.sh` (arranca n8n; importa y exporta los flujos) · `flujos/` (los flujos de n8n: fábrica, investigar, registrar) · `pasos/` (un script por paso) · `encargos/` (lo que se le pide a Claude en cada paso) |
| [`fabrica/`](fabrica/) | el motor: `montar/` (`sin-voz.mjs`, `con-voz.mjs`, `acabado.mjs`, `medida.js`, `piezas/`, `plantilla/`) · `cine/` (escenas 3D con Blender para los vídeos cinematográficos) · `grabar/` (clips de la app y demos reales en el navegador) · `voz/` (cortar y revisar la voz) |
| [`biblioteca/`](biblioteca/) | todo lo recopilado, con su índice: `musica/` (`pistas/` + `indice.json`) · `sfx/` (`propios/`, `banco/` + `indice.json`) · `referencias/` (`videos/` con una ficha por vídeo y `prompts/`, el repositorio de prompts) · `grabaciones/` (de la app) · `fuentes/` · `texturas/` |
| [`videos/`](videos/) | un vídeo por carpeta, en el paso del flujo en que está |
| [`docs/`](docs/) | [`FABRICA.md`](docs/FABRICA.md) cómo funciona el motor · [`OFICIO.md`](docs/OFICIO.md) ganchos, guion, edición, sonido, control y lecciones · [`MODELOS.md`](docs/MODELOS.md) recetas aprobadas · [`ESTADO.md`](docs/ESTADO.md) en qué punto está cada vídeo · [`PUBLICAR.md`](docs/PUBLICAR.md) perfil, tono, cuándo publicar y cómo leer las cifras · [`licencias.md`](docs/licencias.md) música y efectos |
| [`docs/investigacion/`](docs/investigacion/) | un archivo por tema que usa el workflow: [`MUSICA.md`](docs/investigacion/MUSICA.md) (pistas, BPM, golpe, licencia), [`EFECTOS.md`](docs/investigacion/EFECTOS.md) (efectos por evento y el banco), [`EDICION.md`](docs/investigacion/EDICION.md) (listón y catálogo de métodos), [`REFERENCIAS.md`](docs/investigacion/REFERENCIAS.md) (vídeos y prompts que funcionan), [`TEMAS.md`](docs/investigacion/TEMAS.md) (qué contar: problemas, qué hace Nokfi, descartados) y [`VOZ.md`](docs/investigacion/VOZ.md) (el motor de la voz local) |
| [`publicar/`](publicar/) | `REGISTRO.md` (cómo le ha ido a cada vídeo publicado, lo rehace el flujo «Registrar») · `viaje.mjs` (modo viaje con Buffer, solo si Mario lo pide) · `historial/` y, fuera de git, `para-subir/` y `subidos/` |
| [`textos-voz/`](textos-voz/) | una carpeta por vídeo con el texto de la voz (`<id>/<id>.txt`, una frase por línea) y, fuera de git, su audio y las otras tomas |

## Órdenes a mano (desde `marketing/`; el workflow las lanza solo)

```bash
workflow/n8n.sh                                                       # arranca n8n: http://localhost:5678/form/fabrica
node fabrica/montar/sin-voz.mjs videos/<paso>/<id> --borrador         # sin voz y a medida: rápido, sin acabado
node fabrica/montar/sin-voz.mjs videos/<paso>/<id> [--foto t…]        # versión final (acabado «pro») o fotos sueltas
node fabrica/montar/con-voz.mjs videos/<paso>/<id> [--foto t…] [--solapes] [--borrador]   # con voz
node workflow/pasos/control.mjs <número>                              # control de calidad del vídeo montado
fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py <número> [audio] [--prueba]      # cortar la voz de un vídeo
HD_TEMA=light node fabrica/grabar/grabar-clips-hd.js biblioteca/grabaciones/<biblioteca>/grabacion.json [clip]
```

Puesta en marcha en un PC nuevo: [`FABRICA.md`](docs/FABRICA.md) §10 y [`workflow/COMO-SE-USA.md`](workflow/COMO-SE-USA.md).

## Reglas que no se olvidan

- El vídeo resuelve un problema; la app, prueba breve (salvo una réplica de anuncio que pida Mario).
- Solo funciones que existen y cifras con fuente oficial; la app, solo en la réplica local con la cuenta de demo.
- Sin caras, manos ni imágenes generadas; subtítulos en la mitad superior; colores Nokfi; −14 a −16 LUFS.
- Mario aprueba y publica, a mano, uno al día. `publicar/para-subir/` y Buffer no se tocan sin él.
- Todo gratis; nunca claves ni el contenido de un `.env`.
