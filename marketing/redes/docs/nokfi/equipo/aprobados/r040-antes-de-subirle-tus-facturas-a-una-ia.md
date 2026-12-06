# r040 · «Cuidado con lo que le cuentas a la IA»: tres preguntas antes de subirle tus facturas, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/O6JX6t5WA7Y` «👉Chat GPT sabe DEMASIADO de TI! (DESACTIVA ESTO AHORA!)» | Manuel Murcia | 27.572 | 2026-11-25 | 76 s |

**Cifras modestas** (27,6 k en 11 días): el tema privacidad + IA no tiene Shorts en español con cientos de miles; los de
«3 cosas que nunca debes pegar en ChatGPT» rondan 1 k. Se toma por la mecánica. Visto en la hoja de fotogramas (1 por
segundo), sin sonido; presentador a cámara: solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-2 s | Fondo rojo: «⚠ CUIDADO con lo que le cuentas a ChatGPT» |
| 2-9 s | «Porque guarda toda tu información: contratos, clientes, problemas personales…»; botón «activado de serie» |
| 9-16 s | **Contador de días** en la esquina: 11, 25, 39, 52, 66… mientras se acumula «más información» |
| 16-35 s | Paso a paso: perfil → ajustes → controles de datos → «mejorar el modelo para todos» → desactivado |
| 35-45 s | **«LA TRAMPA»** (ojo rojo): «que nadie sabe»: si das al pulgar arriba o abajo, esa conversación entera puede usarse para entrenar |
| 45-65 s | «¿Qué sabe ChatGPT de ti?»: memorias guardadas; chat temporal |
| 65-76 s | Botón «COMPÁRTELO con alguien que use ChatGPT cada día» |

## Por qué engancha
- Miedo concreto: lo que ya le has contado.
- Contador de días que sube: sensación de acumulación.
- «La trampa que nadie sabe»: un detalle escondido que da valor a quedarse.
- Llamada a compartir con alguien concreto.

## Problema que resuelve
Subir facturas con NIF, nombres de clientes e importes a una IA sin saber si guarda el archivo, si entrena con él o si
guarda la conversación.

## Aplicación a Nokfi CON VOZ: «Antes de subirle tus facturas a una IA, hazle estas tres preguntas»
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

## Riesgos
- **La «trampa» del pulgar** es una afirmación sobre otro servicio: comprobarla en las condiciones públicas de ese
  servicio el día de montar o quitar ese bloque. No nombrar marcas.
- Precisar: el texto de la factura sí pasa por el proveedor de IA para leerla; lo que no se guarda en Nokfi es el archivo.
  No decir «nadie ve tu factura».
- Pocas visualizaciones en la referencia: valorar si compensa.
