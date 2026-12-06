**DESCARTADO (revisor, 2026-12-06):** se pisa con A3 (leer la factura y comprobar base + IVA − retención = total, con «campos por revisar») y con r041, aprobado, que trata la lectura de facturas desde otro ángulo (qué formato pedir).

# r032 · «No copies los datos de la factura así»: lo mal y el truco, con voz

## Referencias
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/na3RjJShH6A` «Don't Copy PDF Data in Excel‼️ Instead Use Amazing Trick» | Short and Clear Excel | 1.183.395 | 2025-02-08 | 61 s |
| `youtube.com/shorts/NoBHjzrpsek` «Cómo traer datos de un PDF a Excel en segundos» (misma idea, en español) | El Inge Francisco | ≈ 989 K (buscador) | 2023-08-30 | 58 s |

Visto en la hoja de fotogramas de YouTube (1 por segundo), sin sonido. El primero lleva presentador abajo a la derecha:
de él solo se toma la mecánica.

## Mecánica segundo a segundo (na3RjJShH6A)
| Tiempo | Qué pasa |
|---|---|
| 0-2 s | Excel vacío y el rótulo enorme «DON'T COPY PDF DATA LIKE THIS IN EXCEL!!» |
| 3-6 s | **Lo mal:** selecciona la tabla del PDF, la pega y todo cae en una sola columna, ilegible |
| 7-10 s | «INSTEAD USE ONE AMAZING TRICK» sobre la tabla rota |
| 10-35 s | El truco paso a paso: Datos → Obtener datos → Desde PDF → elegir tabla → cargar. Flechas y menús ampliados |
| 36-50 s | **Lo bien:** la tabla limpia, con columnas, en verde |
| 50-61 s | Llamada a su canal |

## Por qué engancha
- El gancho es una **prohibición** sobre algo que el espectador hace a diario («no lo hagas así»).
- Se ve el fallo antes que la solución: el espectador reconoce su propio desastre.
- Un solo truco, aplicable hoy.

## Problema que resuelve
Pasar facturas en PDF o foto a tus cuentas copiando a mano: lento y con erratas (un 7 que se vuelve 1, una base que no
cuadra con el total).

## Aplicación a Nokfi CON VOZ: «No copies tus facturas a mano. Y si usas IA, haz esto»
Función de IA: **lectura de facturas** (foto/PDF → datos) + **marcado de campos dudosos** sin IA.
Código: `frontend/src/components/finance/InvoiceImport.jsx`, `backend/services/ai/analyze.js` (tarea `invoices`),
`frontend/src/utils/invoiceDoubts.js`. Coste: 1 crédito por lectura (hasta 60 facturas).

| Tiempo | Imagen (sin caras ni manos) | Voz (borrador) |
|---|---|---|
| 0-2,5 s | Rótulo «NO COPIES TUS FACTURAS ASÍ» sobre un tique dibujado y una hoja con casillas | «No copies tus facturas así.» |
| 2,5-7 s | **Lo mal:** cursor que teclea cifra a cifra; un «7» se convierte en «1»; un reloj que avanza | «Copiar a mano es lento… y una sola cifra mal descuadra el trimestre entero.» |
| 7-10 s | Corte seco: «EL TRUCO» | «El truco no es solo que la IA lo lea.» |
| 10-16 s | Factura dibujada → los campos salen volando a una ficha (emisor, NIF, base, IVA, total) | «Es que, después de leerla, alguien compruebe que base más IVA menos retención da el total. Y que el NIF existe.» |
| 16-19 s | Regla en una línea, grande: «Base + IVA − retención = TOTAL» | «Si no da el total, esa factura no se guarda sin mirarla.» |
| 19-23 s | Grabación breve (2-2,5 s) en marco: revisión con «1 campo por revisar» en naranja y el resto «Todo cuadra» | «En Nokfi lo lees de una foto y solo te marca lo que no cuadra.» |
| 23-26 s | Vuelve el rótulo del principio, tachado | «Guárdalo para cuando te toque cerrar el trimestre.» |

Cifras de ejemplo con rótulo «ejemplo»: base 100,00 + IVA 21,00 − retención 15,00 = 106,00.

## Riesgos
- Cercano a A3 (la IA lee, Nokfi comprueba); aquí el protagonista es el **problema de copiar a mano** y la regla de la
  suma, no la comprobación como lema. Que el revisor decida si se separa lo bastante.
- Grabar en la réplica local con una factura de prueba en la que de verdad salga «1 campo por revisar».
