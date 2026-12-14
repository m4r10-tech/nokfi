# Encargo del workflow: arreglar lo que ha fallado en el vídeo {{id}}

Carpeta: `{{carpeta}}` (etapa `{{etapa}}`). Un paso automático ha fallado y esto es lo que ha dicho:

```
{{nota}}
```

1. Encuentra la **causa** (no tapes el síntoma): lee el guion, la escena y, si es el control de calidad,
   `{{carpeta}}/pruebas/control.json`.
2. Arréglala en el vídeo (`escena.html`, `guion.json`). Si la causa está en la fábrica (`fabrica/montar/`), no la
   toques: descríbela en el resumen para que la vea Claude con Mario.
3. Comprueba que ya no falla: `node fabrica/montar/sin-voz.mjs {{carpeta}} --borrador` (o `--foto` si basta) y
   `node workflow/pasos/control.mjs {{numero}}`. No hagas el render final.

Resumen final para Mario: la causa en una frase y qué has cambiado.
