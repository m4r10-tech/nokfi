# Encargo del workflow: correcciones de Mario en el vídeo {{id}}

Carpeta: `{{carpeta}}` (etapa `{{etapa}}`). Mario lo ha revisado y pide esto:

> {{nota}}

- Si el vídeo está en `1-ideas`, lo que se corrige es el **brief** (`plan.md` y, si lleva voz, su texto en
  `textos-voz/{{id}}/{{id}}.txt`): cámbialo según la nota y no programes la escena todavía.
- Si está en `2-preparados` o en `3-montados`, corrige la **escena** (`escena.html`, `guion.json`) según la nota.
  Itera mirando (`node fabrica/montar/sin-voz.mjs {{carpeta}} --borrador --foto …`) y, antes de terminar, repite la
  revisión a tamaño real de cada recorte y cada titular que hayas tocado (y de los de alrededor), el borrador entero
  y `node workflow/pasos/control.mjs {{numero}}`. No hagas el render final.
<!-- si voz=local -->
- Si la nota cambia lo que dice la voz, cambia `textos-voz/{{id}}/{{id}}.txt` y rehaz la voz con
  `node workflow/pasos/voz.mjs {{numero}}` antes de tocar la escena (los tiempos de `NK.frase` cambian solos).
<!-- fin -->
<!-- si voz=elevenlabs -->
- Si la nota cambia lo que dice la voz, cambia `textos-voz/{{id}}/{{id}}.txt` y dilo en el resumen: Mario tiene que volver a
  locutarla en ElevenLabs (el flujo se la pedirá).
<!-- fin -->
- Aplica exactamente lo que pide Mario; si algo de la nota choca con una regla de `CLAUDE.md`, aplica la regla y
  dilo en el resumen.

Resumen final para Mario: qué has cambiado, punto por punto, en pocas líneas.
