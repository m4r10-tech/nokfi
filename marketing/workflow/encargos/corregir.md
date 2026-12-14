# Encargo del workflow: correcciones de Mario en el vídeo {{id}}

Carpeta: `{{carpeta}}` (etapa `{{etapa}}`). Mario lo ha revisado y pide esto:

> {{nota}}

- Si el vídeo está en `1-ideas`, lo que se corrige es el **brief** (`plan.md`): cámbialo según la nota y no programes
  la escena todavía.
- Si está en `2-preparados` o en `3-montados`, corrige la **escena** (`escena.html`, `guion.json`) según la nota.
  Itera mirando (`node fabrica/montar/sin-voz.mjs {{carpeta}} --borrador --foto …`) y, antes de terminar, repite la
  revisión a tamaño real de cada recorte y cada titular que hayas tocado (y de los de alrededor), el borrador entero
  y `node workflow/pasos/control.mjs {{numero}}`. No hagas el render final.
- Aplica exactamente lo que pide Mario; si algo de la nota choca con una regla de `CLAUDE.md`, aplica la regla y
  dilo en el resumen.

Resumen final para Mario: qué has cambiado, punto por punto, en pocas líneas.
