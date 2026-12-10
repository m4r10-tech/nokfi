# m4-tres-preguntas-antes-de-subir · plan

Código de la investigación: `r040`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r040 · «Cuidado con lo que le cuentas a la IA»: tres preguntas antes de subirle tus facturas, con voz

### Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/O6JX6t5WA7Y` «👉Chat GPT sabe DEMASIADO de TI! (DESACTIVA ESTO AHORA!)» | Manuel Murcia | 27.572 | 2026-11-25 | 76 s |

**Cifras modestas** (27,6 k en 11 días): el tema privacidad + IA no tiene Shorts en español con cientos de miles; los de
«3 cosas que nunca debes pegar en ChatGPT» rondan 1 k. Se toma por la mecánica. Visto en la hoja de fotogramas (1 por
segundo), sin sonido; presentador a cámara: solo la mecánica.

### Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-2 s | Fondo rojo: «⚠ CUIDADO con lo que le cuentas a ChatGPT» |
| 2-9 s | «Porque guarda toda tu información: contratos, clientes, problemas personales…»; botón «activado de serie» |
| 9-16 s | **Contador de días** en la esquina: 11, 25, 39, 52, 66… mientras se acumula «más información» |
| 16-35 s | Paso a paso: perfil → ajustes → controles de datos → «mejorar el modelo para todos» → desactivado |
| 35-45 s | **«LA TRAMPA»** (ojo rojo): «que nadie sabe»: si das al pulgar arriba o abajo, esa conversación entera puede usarse para entrenar |
| 45-65 s | «¿Qué sabe ChatGPT de ti?»: memorias guardadas; chat temporal |
| 65-76 s | Botón «COMPÁRTELO con alguien que use ChatGPT cada día» |

### Por qué engancha
- Miedo concreto: lo que ya le has contado.
- Contador de días que sube: sensación de acumulación.
- «La trampa que nadie sabe»: un detalle escondido que da valor a quedarse.
- Llamada a compartir con alguien concreto.

### Problema que resuelve
Subir facturas con NIF, nombres de clientes e importes a una IA sin saber si guarda el archivo, si entrena con él o si
guarda la conversación.

### Aplicación a Nokfi CON VOZ: «Antes de subirle tus facturas a una IA, hazle estas tres preguntas»
Funciones: **lectura de facturas** (el archivo no se guarda, solo los datos que confirmas), **chat** (no se guarda la
conversación) y **proveedores elegidos porque no entrenan con tus datos**; además, las facturas electrónicas XML se
leen **sin IA**. Código: `frontend/src/components/finance/InvoiceImport.jsx` (cabecera: «el archivo no se guarda»;
`es.js` `finance.import.formats`), `backend/services/ai/chat.js` (cabecera: «no se guarda la conversación»; proveedores
elegidos porque «sus condiciones NO permiten entrenar con los datos»), `frontend/src/i18n/es.js` (`chat.privacyNote` y
textos de privacidad, líneas ~838-839).

Modelo sugerido: M3 (noticia con datos, fondo rojo/negro) o M4 (móvil con avisos).

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2 s | «⚠ CUIDADO» sobre una factura con el NIF y el nombre del cliente resaltados | «Cuidado con subirle tus facturas a cualquier IA.» |
| 2-6 s | Contador: 1 factura, 12, 48, 120… acumulándose en una nube | «Cada factura lleva tu NIF, el de tu cliente y lo que cobras.» |
| 6-10 s | «PREGUNTA 1 · ¿Guarda el archivo?» | «Antes, hazle tres preguntas. Una: ¿guarda el archivo o solo los datos?» |
| 10-14 s | «PREGUNTA 2 · ¿Entrena con él?» | «Dos: ¿lo usa para entrenar sus modelos? Míralo en sus condiciones, no en su anuncio.» |
| 14-18 s | «PREGUNTA 3 · ¿Guarda la conversación?» | «Tres: ¿guarda lo que le preguntas?» |
| 18-21 s | «LA TRAMPA»: un pulgar dibujado (icono, no mano) | «Y ojo: en algunas, valorar una respuesta con el pulgar puede mandar esa conversación a revisión.» |
| 21-25 s | Grabación 2 s: aviso «los archivos no se guardan: solo los datos que confirmes» y el del chat | «En Nokfi, la factura no se guarda, el chat no se guarda, y los servicios de IA están elegidos porque no pueden entrenar con tus datos.» |
| 25-28 s | «Compártelo con quien le pasa sus facturas a la IA» | «Envíaselo a quien le pasa sus facturas a la IA sin mirar.» |

### Riesgos
- **La «trampa» del pulgar** es una afirmación sobre otro servicio: comprobarla en las condiciones públicas de ese
  servicio el día de montar o quitar ese bloque. No nombrar marcas.
- Precisar: el texto de la factura sí pasa por el proveedor de IA para leerla; lo que no se guarda en Nokfi es el archivo.
  No decir «nadie ve tu factura».
- Pocas visualizaciones en la referencia: valorar si compensa.

## 2 · Preparación (plan de edición aprobado)

## r040 · Plan · M4 «La pantalla del móvil» (con voz) · id `m4-tres-preguntas-antes-de-subir`

- **Modelo:** M4 · La pantalla del móvil (referencia aprobada `videos/4-aprobados/x028-uno-de-febrero/entrega/`), montador
  `editor4.mjs` con `"piezas":"v3"` (tipo `movil`: `estados`, `notis`, `vibra`).
- **Tema:** IA de Nokfi · privacidad. **Problema:** subir facturas (con NIF, nombres e importes) a cualquier IA sin
  saber qué hace con ellas. **Regla de una línea:** «Antes de subirle tus facturas a una IA, hazle tres preguntas.»
  Vale con cualquier servicio, sin Nokfi.
- **Mecánica tomada de la referencia** (`youtube.com/shorts/O6JX6t5WA7Y`, 27,6 k; solo la mecánica, sin presentador):
  aviso de «cuidado», contador que acumula, preguntas numeradas y llamada a compartir.
- **Cambio sobre la ficha:** **se quita «la trampa del pulgar»**. Es una afirmación sobre las condiciones de otro
  servicio concreto; no se nombra ni se critica a ninguna marca. En su lugar, la pregunta 2 dice «míralo en sus
  condiciones, no en su anuncio».
- **Duración:** ≈ 26 s. **Nokfi:** 19-23 s (≈ 73-88 %), dos grabaciones cortas dentro del móvil dibujado (1,8 s + 1,8 s).
- **Rótulo fijo** abajo (y≈1500-1530, 32 px, gris): «Para leerla, el texto de la factura pasa por el proveedor de IA ·
  nokfi.app/privacidad» (así no se dice «nadie ve tu factura»).

### Guion escena a escena (1080×1920)

Fondo azul tinta `#0B1A33` con patrón suave; el móvil dibujado (genérico, sin marca) en el centro (y 640-1480). Zonas:
subtítulos 290-420; título 440-600. Nada se toca (`--solapes`).

| t (s) | Frase | Título (440-600), exacto | Móvil (640-1480) |
|---|---|---|---|
| 0-3 | 1 | «Antes de subirle tus facturas a una IA» | Pantalla de «subir archivo» genérica (dibujada): una factura con NIF y nombre del cliente **difuminados** y un botón «Subir». `vibra` |
| 3-6 | 2 | «NIF · nombres · importes» | Contador en la pantalla: 1 → 12 → 48 → 120 facturas que se apilan en una nube dibujada (azul/gris) |
| 6-9,5 | 3 | «1 · ¿Guarda el archivo?» | `notis`: llega la notificación «Pregunta 1 · ¿Guarda el archivo o solo los datos?» |
| 9,5-14 | 4 | «2 · ¿Entrena con él?» | Segunda notificación apilada: «Pregunta 2 · ¿Lo usa para entrenar? Míralo en sus condiciones» |
| 14-17 | 5 | «3 · ¿Guarda lo que preguntas?» | Tercera notificación: «Pregunta 3 · ¿Guarda la conversación?» |
| 17-19 | — | «Y en Nokfi…» | `estados`: el móvil «se desbloquea» (transición) |
| 19-20,8 | 6 | «El archivo no se guarda» | Grabación `import-aviso` dentro del móvil |
| 20,8-22,6 | 6 | «El chat tampoco» | Grabación `chat-privacidad` dentro del móvil |
| 22,6-24 | 7 | «Proveedores que no entrenan con tus datos» | Vuelven las tres notificaciones, cada una con ✓ azul |
| 24-26 | 8 | «Envíaselo a quien sube facturas sin mirar» | Pantalla de bloqueo con las tres notificaciones |

### Grabaciones de la app (nuevas, réplica local, cuenta demo, tema claro, formato vertical para el móvil)

- `import-aviso` (1,8 s): `/app/finanzas/libro` → «Leer facturas con IA»; se ve el texto «PDF, JPG, PNG, WebP o XML ·
  hasta 60 facturas por lectura · los archivos no se guardan: solo los datos que confirmes.» No subir nada (no hace
  falta IA).
- `chat-privacidad` (1,8 s): abrir el asistente; zoom a la nota fija «Asistente con IA · tus mensajes no se usan para
  entrenar modelos ni se guardan · no incluyas datos personales de terceros». No enviar mensajes (no hace falta IA).
- Guardar en `fabrica/recursos/grabaciones/ia/`.

### Comprobaciones (solo lo que dicen la política de privacidad y el código)
- Archivo de la factura no se guarda, solo los datos confirmados: `frontend/src/i18n/es.js:823` (política de
  privacidad), `:1284` (`formats`), `:1405` (ayuda).
- El chat no se guarda: `es.js:838` («No guardamos tus conversaciones con el asistente»), `:886` (`privacyNote`);
  `backend/services/ai/chat.js` (cabecera: «no se guarda la conversación»).
- Proveedores que no entrenan: `es.js:838` (Cloudflare Workers AI: «Sus condiciones prohíben usar tus datos para
  entrenar modelos»), `:839` (Groq: «Su contrato le prohíbe usar tus datos para entrenar o ajustar modelos»), `:1410`;
  `chat.js` (elegidos «porque sus condiciones NO permiten entrenar con los datos»). La IA de respaldo corre en el propio
  servidor de Nokfi.
- No se dice «nadie ve tu factura»: el texto pasa por el proveedor para leerla (rótulo fijo). Enlace `/privacidad`
  (`frontend/src/seo/routes.js:42`).
- Sin marcas de otros servicios y sin afirmaciones sobre sus condiciones.

### Música
`4-tokyo-sunset.mp3` (CC0; recomendada para M4 en `musica-licencias.md`) al 11 %.

### Texto de la publicación
«Antes de subirle tus facturas a una IA, pregúntale tres cosas: ¿guarda el archivo?, ¿entrena con él?, ¿guarda lo que
le preguntas? Búscalo en sus condiciones, no en su anuncio. En Nokfi el archivo no se guarda (solo los datos que
confirmas), el chat tampoco, y los proveedores de IA no pueden entrenar con tus datos. Más en nokfi.app/privacidad.
Envíaselo a quien sube facturas sin mirar 📤 #autonomos #privacidad #ia #facturas #nokfi»

### Texto para ElevenLabs

```
Antes de subirle tus facturas a una IA, hazle tres preguntas.
Cada factura lleva NIF, nombres y lo que cobras.
Una: ¿guarda el archivo, o solo los datos?
Dos: ¿lo usa para entrenar sus modelos? Míralo en sus condiciones, no en su anuncio.
Tres: ¿guarda lo que le preguntas?
En Nokfi, el archivo de la factura no se guarda: solo los datos que confirmas. Y el chat tampoco se guarda.
Los proveedores de IA están elegidos porque sus condiciones no les dejan entrenar con tus datos.
Envíaselo a quien le pasa sus facturas a la IA sin mirar.
```
