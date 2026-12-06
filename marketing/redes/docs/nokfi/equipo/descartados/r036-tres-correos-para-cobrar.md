**DESCARTADO (revisor, 2026-12-06):** repite x031 (cobro): su texto ya cuenta la escalera amable 7 días → firme 30 → formal 60; y los cobros ya tienen x025, x031, x035 y x037.

# r036 · «Paso 1/3, 2/3, 3/3»: los tres correos para cobrar una factura, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/A7ayVzb9cxE` «TRUCO CHATGPT5 + GMAIL» | maxmaxdata | 355.579 | 2025-09-22 | 134 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Pantalla partida con presentador abajo: solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | Rótulo «CHATGPT + GMAIL · AUTOMATIZACIÓN» |
| 6-20 s | Cartel amarillo **«PASO #1/3»**: abre el programa, ajustes, conectores (flechas rojas) |
| 20-40 s | **«PASO #3/3»**: «priorización de emails» → «dime los correos más urgentes» → lista; «mails clientes extraviados en spam» |
| 40-70 s | «Pues permíteme que te **suba el nivel**»: «recopilación de facturas mensual» → «dame las facturas del mes de septiembre» → tabla «ordenadito para mandar a la asesoría» |
| 70-120 s | Nivel extra: «tarea programada» que le manda el resumen cada mañana |
| 120-134 s | Cierre y petición de «me gusta» |

## Por qué engancha
- Contador de pasos en pantalla (1/3, 2/3, 3/3): el espectador sabe cuánto falta.
- «Te subo el nivel»: cada bloque supera al anterior.
- Tarea odiada (el correo) resuelta en segundos.

## Problema que resuelve
El cliente no paga y no sabes cómo escribirle: o te quedas corto y no paga, o te pasas y pierdes al cliente. Y lo vas
dejando.

## Aplicación a Nokfi CON VOZ: «Tres correos para cobrar una factura, del 1 al 3»
Función: **email de reclamación redactado por la IA** con tres tonos: Amable, Firme, Formal; sabe si es el primer
aviso. Código: `backend/routes/finance.js` (`/collection-email`, `TONES`, `previousNotice`),
`frontend/src/pages/finance/Receivables.jsx` (botón «Reclamar», tonos). No gasta créditos. Mención posible: los
recordatorios automáticos a los 7, 30 y 60 días (`backend/services/collections.js`, plantillas sin IA).

Modelo sugerido: M2 (historia dibujada: tú y el cliente que «te la paga esta semana») o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Sobre dibujado con «VENCIDA hace 10 días» | «Tu cliente no paga. ¿Qué le escribes?» |
| 3-8 s | Cartel «PASO 1/3 · AMABLE»: un correo corto | «Primer correo: amable. Das por hecho que es un olvido y pones el número de factura y el importe.» |
| 8-13 s | «PASO 2/3 · FIRME»: el correo pide una fecha | «Segundo: firme. Educado, pero pides una fecha concreta de pago.» |
| 13-18 s | «PASO 3/3 · FORMAL»: «siete días» subrayado | «Tercero: formal. Si en siete días no paga, valorarás otras medidas. Sin amenazas ni palabras de abogado que no vas a cumplir.» |
| 18-20 s | Regla: «Nunca empieces por el tercero» | «Y nunca empieces por el tercero.» |
| 20-24 s | Grabación 2 s en marco: botón «Reclamar» y los tonos Amable · Firme · Formal con el correo escrito | «En Nokfi, junto a cada factura vencida, la IA te escribe los tres. Tú solo eliges el tono y lo mandas.» |
| 24-27 s | El sobre con «COBRADA» | «Guárdalo para la próxima que te den largas.» |

## Riesgos
- Cercano al tema de x031 (M2 «te la pago esta semana»): allí es la escena del moroso; aquí, la **escalera de tres
  correos**. Usar otro modelo si el revisor lo ve parecido.
- No prometer efectos legales; el texto del tono formal es el del código («se valorarán otras medidas»).
- Grabar con cliente y factura de la cuenta demo.
