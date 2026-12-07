# r050 · Maqueta 3D del móvil sobre fondo claro: la app gira, se divide en pantallas y cada una trae su etiqueta · encargo B

## Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/P4g1_g0ESOk` «Project 15 : App UI Promo Video In Adobe After Effects ~ Motion Graphics» | Muhammad Shahin (402 suscriptores) | 240.181 | 2023-01-25 | 23 s |

Pieza de portafolio de un motion designer (app inventada «FireFit»). 240 k con 402 suscriptores. Visto en la hoja de
fotogramas (≈1 por segundo), sin sonido. Sin personas.

## Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-2 s | Logo de la app en el centro, fondo gris claro | Minimalista |
| 2-4 s | Un móvil entra **girando en 3D** y se coloca de frente | Maqueta 3D, sombra suave |
| 4-6 s | Móvil a un lado y, al otro, nombre + texto corto | Composición en dos columnas |
| 6-9 s | **Barrido** de bloques de color: «WORKOUT TRACKER» → «WORKOUT TRACKER APP» | Transición de persiana |
| 9-13 s | Pantallas de la app que se separan del móvil en capas; etiqueta «Modular Structure» | **Despiece en capas** |
| 13-16 s | Barrido «Download Now»; el móvil cae de canto y gira | Transición dinámica |
| 16-20 s | Primer plano de una pantalla con su dato grande (75 %) | Zoom a un dato |
| 20-23 s | Dos móviles juntos + botones de tiendas | Cierre |

## Estilo visual
Fondo claro liso, un color de marca, móviles 3D limpios, transiciones de persiana y despiece. Sin rejilla, sin brillo
de neón: «maqueta 3D sencilla» de la lista de Mario.

## Por qué engancha
- Cada 2-3 s pasa algo con el mismo objeto (gira, se parte, cae): el ojo sigue al móvil.
- Muy corto (23 s) y en bucle.

## Cómo se aplicaría a Nokfi (sin voz, estilo «claro 3D»)
Problema: **«¿cómo cerraste el mes?»** El móvil 3D cae en la mesa el día 1 a las 07:00 con una notificación de correo
«Tu resumen de noviembre» → la pantalla se despieza en **cinco capas**, una por dato del resumen mensual (resultado
del mes, impuestos del trimestre, cobros pendientes, gastos recurrentes, caja y próximo plazo;
`backend/services/monthlySummary.js`: «la IA no interviene») → cada capa con su etiqueta en la mitad superior →
«Actívalo en Ajustes: Resumen mensual por email» (`es.js` `monthlySummary`). Regla útil: «Cierra el mes el día 1 con
cinco cifras, siempre las mismas». Usa el `movil` de M4 pero en 3D y fondo claro (distinto de M4, que va de frente).

## Riesgos
- Comprobar en la réplica cómo se ve el correo de resumen real (o no enseñarlo y dibujar la notificación genérica).
- Cifras de la cuenta demo, rotuladas.
