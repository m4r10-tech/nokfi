# r034 · «Si quieres que la IA acierte, no la dejes sumar»: la frase que lleva la contraria, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/maXdopJN5vg` «NO SEAS AMABLE con CHATGPT!!!» | Tecnonauta | 2.841.534 | 2025-04-25 | 55 s |

Visto en la hoja de fotogramas (1 por segundo), sin sonido. Presentador a cámara con planos de recurso: solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-2 s | La Tierra que se rompe; subtítulo «Si quieres… deja de ser amable… con la IA» (**afirmación que lleva la contraria**) |
| 3-6 s | Cascada: «puede ser una muy mala decisión» |
| 6-10 s | Dato: «En Estados Unidos, el 67 %… le dice "gracias", "por favor"… incluso por miedo» (viñeta de robots) |
| 10-16 s | Ejército de robots: «ya sea por miedo a una rebelión de máquinas» |
| 16-25 s | Autoridad: «Sam Altman, el CEO de ChatGPT, ha hablado de esto», captura de su mensaje: «decenas de millones de dólares» |
| 25-45 s | La explicación: palabras extra → tokens → servidores → agua y energía («50 ml por conversación», «hasta 10 veces más que una búsqueda») |
| 45-55 s | Cierre con la búsqueda de Google como comparación |

## Por qué engancha
- La primera frase contradice lo que el espectador cree que está bien («ser amable»). Se queda a ver el porqué.
- Cifra concreta + autoridad + explicación física (servidores, agua).

## Problema que resuelve
Usar la IA para hacer las cuentas de un Excel o un extracto y fiarte del total. Los modelos «suman y dividen mal» y, con
tablas largas, solo leen una parte.

## Aplicación a Nokfi CON VOZ: «Si quieres que la IA acierte con tu Excel, no la dejes sumar»
Función: **análisis de Excel** con cifras exactas calculadas por Nokfi sobre todas las filas.
Código: `backend/utils/tableStats.js` (cabecera: «interpretan bien pero suman y dividen mal, y además solo ven una
muestra de filas»), `backend/services/ai/prompts.js` (`MAX_ROWS_PER_FILE = 80` filas de muestra que ve la IA,
`MAX_STATS_ROWS = 5000` filas sobre las que calcula Nokfi, `FIGURE_RULES`). Coste: 1 crédito.

Modelo sugerido: M5 (dinero visualizado: filas como pila de papeles) o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2,5 s | Rótulo: «NO DEJES QUE LA IA SUME» sobre una hoja de cálculo enorme | «Si quieres que la IA acierte con tus números… no la dejes sumar.» |
| 2,5-7 s | Calculadora dibujada con un «?»; total que tiembla y cambia | «Los modelos de lenguaje leen muy bien. Pero sumar, dividir y sacar porcentajes no es lo suyo.» |
| 7-13 s | Pila de 2.000 filas; un foco ilumina solo un trozo arriba | «Y con una tabla larga, a veces solo leen un trozo… y te dan el total de ese trozo.» |
| 13-18 s | Regla: «Las cuentas, con fórmula. La IA, para explicarlas.» | «La regla: las cuentas, con fórmula o con un programa. La IA, para explicarte qué significan.» |
| 18-23 s | Grabación 2 s en marco: informe de un Excel de ventas con «cifras clave» | «En Nokfi es así: el programa suma todas las filas, hasta cinco mil, y la IA solo copia esos totales para explicártelos.» |
| 23-26 s | Vuelve la hoja; total fijo, con un check | «Comenta: ¿tú le pasas tus Excel a la IA?» |

## Riesgos
- No decir «ChatGPT suma mal» ni nombrar marcas: hablar de «los modelos de lenguaje» en general, como el propio código.
- «Solo lee un trozo» depende de la herramienta: formularlo como «a veces». En Nokfi es cierto: la IA ve 80 filas de muestra.
- Grabar el informe en la réplica con un Excel de prueba.
