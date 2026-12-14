# Encargo del workflow: programar el vídeo {{id}}

Estás en el paso **escena** de la fábrica. Carpeta: `{{carpeta}}`. Mario ha aprobado el brief de `{{carpeta}}/plan.md`.

1. Si no existen, copia `fabrica/montar/plantilla/escena.html` y `fabrica/montar/plantilla/guion.json` a la carpeta.
2. Programa `escena.html` (vídeo a medida): `window.pinta(t)`, función pura de `t`, con las utilidades `NK` de
   `fabrica/montar/medida.js` (muelles, cámara, cursor, palabras, logo, recortes, colores y fuente de Nokfi). Guion en
   `guion.json`: `pagina`, `total`, `bpm`, `pulso0`, `musica`, `musicaDesde`, `sfx`, `volSfx`, `volMusica`,
   `techoSfx`, `ducking`, `limite`, `silencios`, `portada`, `texto` (FABRICA.md, «Vídeo a medida»). La app, si hace falta, sale de
   las grabaciones de `biblioteca/grabaciones/` (`biblio` y `clips`) y SIEMPRE con `NK.recorte` (hueco ≥ 16 px).
   De momento, **sin voz** (la voz local aún no está lista): todo se cuenta con texto en pantalla.
3. **Itera mirando:** `node fabrica/montar/sin-voz.mjs {{carpeta}} --borrador --foto t1 t2 …` y lee las fotos de
   `{{carpeta}}/pruebas/fotos/` con Read. Corrige hasta que se vea de estudio (listón de `CLAUDE.md`).
4. Antes de terminar, **revisión a tamaño real:** una foto a 1080×1920 de CADA recorte de la app y de CADA titular,
   mirada entera: nada cortado (colas de g, y, p, comas, tildes), nada tapado, todo dentro de la zona segura y cada
   recorte con hueco. Luego el borrador entero (`--borrador` sin `--foto`) y
   `node workflow/pasos/control.mjs {{numero}}` para la sonoridad (−14 LUFS, pico ≤ −1 dBTP): ajusta `volMusica`,
   `volSfx`, `techoSfx` y `limite` si hace falta. Con efectos seguidos, sin `ducking`: hace subir y bajar la música.
5. No hagas el render final: lo hace el workflow cuando Mario aprueba el borrador.

Resumen final para Mario: qué hace el vídeo pulso a pulso (breve), qué has comprobado a tamaño real y lo que no te
convence, si hay algo.
