# r040 · Plan · M4 «La pantalla del móvil» (con voz) · id `m4-tres-preguntas-antes-de-subir`

- **Modelo:** M4 · La pantalla del móvil (referencia aprobada `salida/PILOTOS/x028-uno-de-febrero-v3/`), montador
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

## Guion escena a escena (1080×1920)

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

## Grabaciones de la app (nuevas, réplica local, cuenta demo, tema claro, formato vertical para el móvil)

- `import-aviso` (1,8 s): `/app/finanzas/libro` → «Leer facturas con IA»; se ve el texto «PDF, JPG, PNG, WebP o XML ·
  hasta 60 facturas por lectura · los archivos no se guardan: solo los datos que confirmes.» No subir nada (no hace
  falta IA).
- `chat-privacidad` (1,8 s): abrir el asistente; zoom a la nota fija «Asistente con IA · tus mensajes no se usan para
  entrenar modelos ni se guardan · no incluyas datos personales de terceros». No enviar mensajes (no hace falta IA).
- Guardar en `salida/video/_biblio-hd/ia/`.

## Comprobaciones (solo lo que dicen la política de privacidad y el código)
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

## Música
`4-tokyo-sunset.mp3` (CC0; recomendada para M4 en `musica-licencias.md`) al 11 %.

## Texto de la publicación
«Antes de subirle tus facturas a una IA, pregúntale tres cosas: ¿guarda el archivo?, ¿entrena con él?, ¿guarda lo que
le preguntas? Búscalo en sus condiciones, no en su anuncio. En Nokfi el archivo no se guarda (solo los datos que
confirmas), el chat tampoco, y los proveedores de IA no pueden entrenar con tus datos. Más en nokfi.app/privacidad.
Envíaselo a quien sube facturas sin mirar 📤 #autonomos #privacidad #ia #facturas #nokfi»

## Texto para ElevenLabs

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
