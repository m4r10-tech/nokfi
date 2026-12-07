# Grabaciones del lote 11 (IA de Nokfi) · montador, 2026-12-08

Réplica local con la cuenta de ejemplo (`demo-account.js` de la copia de trabajo que usa `grabar-clips-hd.js`), lanzada
desde su `backend/`, que **no tiene `.env`**: sin claves de IA ni nada real. Ninguna grabación llama a la IA. Tema claro,
360×640 a escala 3 (1080×1920), 30 fps, `SHOTS_DATE=2026-12-08`. Guion de grabación: `video/guiones/ia-hd.json`.
Salida: `salida/video/_biblio-hd/ia/` (`<clip>.mp4` + `<clip>.json` con las marcas). Réplica parada al acabar; sin
procesos ni puertos colgados.

| Clip | Plan | Dura | Marcas (s) | Qué se ve |
|---|---|---|---|---|
| `import-xml` | r041 | 18,2 | aviso 3,0 · leida 8,0 · fila 9,2 · **sinIA 11,9** · fila2 15,8 | Libro → «Leer facturas con IA» → avisos «PDF, JPG… los archivos no se guardan» y «Las facturas electrónicas… sin gastar créditos» (aviso); se sube la Facturae de ejemplo y «Leer facturas»; fila de revisión con la etiqueta «Facturae» (fila); «Ver documento» muestra «Factura electrónica: los datos vienen del propio archivo, sin IA.» (sinIA); campos 200 / 42 / 30 / 212 € (fila2). No se pulsa «Guardar». |
| `import-aviso` | r040 | 6,0 | aviso 3,0 | El mismo panel con los dos avisos (archivos que no se guardan; XML sin créditos). |
| `chat-privacidad` | r040 | 5,0 | nota 1,8 | Asistente abierto, sin mensajes; abajo la nota «Asistente con IA · tus mensajes no se usan para entrenar modelos ni se guardan · no incluyas datos personales de terceros» (letra pequeña: hace falta zoom, `foco` ≈ [0.5, 0.96]). |
| `diagnostico` | r038 | 13,0 | informe 2,1 · prioridades 6,4 · marcada 10,8 | Historial → «Diagnóstico de negocio» (el informe escrito a mano en `demo-account.js`, por eso el rótulo «de ejemplo»); bloque «Prioridades» («Aparta lo que falta para el 1 de febrero · Te faltan 1.553 € de los 4.653 €…», «Reclama a Transportes López · 2.287 € vencidos…»); se marca la primera casilla del plan de acción (0 → 1 de 3 hechas). |
| `carpeta-frase` | r037 | 15,4 | carpeta 1,9 · frase 11,0 · aviso 12,6 | Excel → Carpeta: se abre la carpeta de ejemplo (16 archivos leídos), se escribe «Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar» y se ve «Se van a analizar 16 archivos. Gastará 1 crédito aunque se procese por partes.» No se pulsa «Analizar carpeta». |

Archivos de entrada inventados (`salida/video/_biblio-hd/ia/entrada/`):
- `facturae-ejemplo.xml`: copia de `frontend/test/fixtures/einvoice/facturae.xml` con emisor «Proveedor de Ejemplo S.L.»
  (NIF de prueba B12345674, que pasa el dígito de control; con el B12345678 del original salía «El NIF no es válido» en
  ámbar), cliente «Cliente Ejemplo» y concepto «Material de oficina». El original traía «Asesoría Pérez S.L.» y un
  cliente «Mario García»: no se usó.
- `carpeta-facturas-ejemplo/`: 16 facturas de texto, «Proveedor A-D (datos de ejemplo)», cuyos totales suman lo del plan
  (A 1.240,00 · B 860,50 · C 615,20 · D 410,00 €); 5 «Pendiente de pago».

Cambio en la herramienta: `grabar-clips-hd.js` tiene un paso nuevo `{ "adjuntar": { "en": selector, "archivos": [rutas
relativas al guion], "n" }, "ms" }` que entrega archivos (o una carpeta a un input `webkitdirectory`) sin abrir el
diálogo. El resto de pasos no cambia.

## No hecho

- **r034 `excel-cifras`: no se grabó.** La réplica no tiene proveedor de IA (sin `.env`), así que no hay informe real
  que enseñar y no se inventa. Queda pendiente de decidir: o grabarlo con IA en un entorno que la tenga, o la
  alternativa del plan (solo el módulo con el Excel cargado, «n filas»), que no se ha hecho porque el encargo pedía
  saltarlo.

## Visto de paso (no tocado)

- En el diagnóstico de la cuenta de ejemplo, «Cifras clave» muestra «Vencido por cobrar **3,45 €**», «Impuestos del 4T
  **4,65 €**» y «Caja a 90 días **2,91 €**»: parecen miles mal formateados en `sampleReport` de `demo-account.js` (o en
  cómo se pinta). No sale en el clip si se usa desde la marca `prioridades`; no recortar más arriba.
