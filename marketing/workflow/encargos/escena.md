# Encargo del workflow: programar el vídeo {{id}}

Estás en el paso **escena** de la fábrica. Carpeta: `{{carpeta}}`. Mario ha aprobado el brief de `{{carpeta}}/plan.md`.
Opciones del vídeo: {{opciones}}.

<!-- si estilo=motion -->
1. Si no existen, copia `fabrica/montar/plantilla/escena.html` y `fabrica/montar/plantilla/guion.json` a la carpeta.
<!-- fin -->
<!-- si estilo=cine -->
1. **Vídeo cinematográfico (3D con Blender).** Si no existen, copia `fabrica/montar/plantilla/guion.json` y
   `fabrica/cine/plantilla/escena3d.py` y `escena.html` a la carpeta, y pon `"cine": "escena3d.py"` en el guion.
   - `escena3d.py` monta el espacio en 3D con `fabrica/cine/cine.py` (léelo entero: `preparar`, `material`, `brillo`,
     `caja`, `plano`, `tubo`, `crece`, `pulso`, `aristas`, `pantalla`, `luz`, `camara`, `recorrido`, `anima`), con
     `C.TOTAL` como duración y sin renderizar. Es el plano general del brief: el espacio, los objetos, las pantallas con
     las grabaciones reales de la app, la luz y el recorrido de cámara (lento, con inercia; un movimiento por plano).
   - `escena.html` es la capa de encima: `await NK.cine(t)` al principio de `pinta` y, encima, solo lo que se lee
     (titulares, cifras, subtítulos, marca), sin ningún fondo opaco.
   - Sin personas, caras ni manos, ni imágenes generadas; colores de Nokfi (`C.K`).
   - `--foto` solo renderiza en Blender los fotogramas de las fotos (segundos); el borrador entero, todos (a la mitad
     de tamaño). Lo renderizado se guarda en `pruebas/cine/` y no se repite si no cambia `escena3d.py`.
<!-- fin -->
2. Programa `escena.html` (vídeo a medida): `window.pinta(t)`, función pura de `t`, con las utilidades `NK` de
   `fabrica/montar/medida.js` (muelles, cámara, cursor, palabras, logo, recortes, voz, subtítulos, colores y fuente de
   Nokfi). Guion en `guion.json`: `pagina`, `total`, `bpm`, `pulso0`, `musica`, `musicaDesde`, `mezcla`, `bajoMusica`,
   `sfx`, `volSfx`, `techoSfx`, `ducking`, `limite`, `silencios`, `voz`, `vozDesde`, `cola`, `subtitulos`, `portada`, `texto`
   (FABRICA.md, «Vídeo a medida»). Todo el texto en {{lengua}}, y solo Nokfi: ninguna otra app, marca ni logo.
<!-- si app=si -->
   La app sale de las grabaciones de `biblioteca/grabaciones/` (`biblio` y `clips`) y SIEMPRE con `NK.recorte`
   (hueco ≥ 16 px).
<!-- fin -->
<!-- si app=no -->
   Sin grabaciones de la app (lo ha elegido Mario): gráficos, tipografía y colores de Nokfi.
<!-- fin -->
3. **Sonido:** deja `"mezcla": "efectos"` (la de la plantilla): la música queda de fondo, por debajo de efectos y voz.
   Pon un efecto de `biblioteca/sfx/indice.json` en cada evento (`sfx`: instante y nombre); son lo que más se oye.
<!-- si musica=si -->
   Música: la pista del brief en `musica`, con `musicaDesde` en su golpe.
<!-- fin -->
<!-- si musica=no -->
   Sin música (lo ha elegido Mario): `"musica": null` y nada de `musicaDesde`.
<!-- fin -->
<!-- si voz=sin -->
4. **Sin voz:** todo se cuenta con texto en pantalla; `total` según el brief.
<!-- fin -->
<!-- si voz=local|elevenlabs -->
4. **Con voz:** ya está hecha. `{{carpeta}}/voz/tiempos.json` tiene sus frases y cuándo suena cada una. Pon
   `"voz": true` en `guion.json` y quita `total` (se calcula: final de la voz + `cola`, 1,5 s). Lo que se ve llega con
   lo que se dice: usa `NK.frase(n)` (inicio y fin de la frase n, desde 1) para colocar cada plano, nunca segundos
   escritos a mano. Las cifras y palabras clave salen como gráfico en el instante en que la voz las dice.
<!-- fin -->
<!-- si subtitulos=si -->
   Subtítulos: `NK.subtitulo(t, { y })` en la mitad de arriba (`y` = borde de arriba de la caja, 360 por defecto);
   mientras suena la voz son el único texto en pantalla (nada de otro titular a la vez). Elige `y` para que no pisen
   el contenido de cada plano. Si la voz dice una cifra en palabras, pon en `subtitulos` del guion cómo se lee en
   pantalla (`{"3": "1.210 € de IVA"}`).
<!-- fin -->
<!-- si subtitulos=no -->
   Sin subtítulos (lo ha elegido Mario): solo los textos y cifras clave que pida el brief.
<!-- fin -->
<!-- si voz=local -->
   Si tienes que cambiar alguna frase de la voz, cambia `textos-voz/{{id}}/{{id}}.txt` y rehaz la voz con
   `node workflow/pasos/voz.mjs {{numero}}` antes de seguir.
<!-- fin -->
<!-- si voz=elevenlabs -->
   No cambies `textos-voz/{{id}}/{{id}}.txt`: esa voz la ha locutado Mario. Si una frase no funciona, dilo en el resumen.
<!-- fin -->
5. **Itera mirando:** `node fabrica/montar/sin-voz.mjs {{carpeta}} --borrador --foto t1 t2 …` y lee las fotos de
   `{{carpeta}}/pruebas/fotos/` con Read. Corrige hasta que se vea de estudio (listón de `CLAUDE.md`).
6. Antes de terminar, **revisión a tamaño real:** una foto a 1080×1920 de CADA recorte de la app y de CADA titular,
   mirada entera: nada cortado (colas de g, y, p, comas, tildes), nada tapado, todo dentro de la zona segura y cada
   recorte con hueco. Luego el borrador entero (`--borrador` sin `--foto`) y
   `node workflow/pasos/control.mjs {{numero}}` para la sonoridad (−14 LUFS, pico ≤ −1 dBTP): si hace falta, ajusta
   `bajoMusica` (cuántos dB queda la música por debajo: 12 sin voz y 16 con voz), `volSfx`, `techoSfx` y `limite`.
   Con efectos seguidos, sin `ducking`: hace subir y bajar la música.
7. No hagas el render final: lo hace el workflow cuando Mario aprueba el borrador.

Resumen final para Mario: qué hace el vídeo pulso a pulso (breve), qué has comprobado a tamaño real y lo que no te
convence, si hay algo.
