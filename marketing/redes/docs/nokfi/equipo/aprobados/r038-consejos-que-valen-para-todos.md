# r038 · «No me des generalidades»: consejos de IA que valen para todos frente a los que valen para ti, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/SwC6JXA7j-M` «TRUCO CHATGPT - para ahorrar dinero sin excel» | maxmaxdata | 168.657 | 2025-07-20 | 137 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Presentador con pantalla partida: solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | «TRUCO CHATGPT · AHORRA TU DINERO», «superfácil y sin volverte majareta» |
| 6-20 s | Paso uno y dos: descarga el extracto del banco y lo sube |
| 20-40 s | «Dame la evolución mensual de mi economía»: barras de ingresos y gastos y la «rayita negra» del neto |
| 40-60 s | Gastos por categoría: «600 pavos en suscripciones», hostelería, transferencias |
| 60-80 s | Gasto medio por día de la semana; **mapa de calor** («los miércoles de mayo») |
| 80-110 s | «Dame 3 tips… **no des generalidades, sino particularidades**» → «reduce la hostelería un 25 % y ganas más de 400 € al trimestre» |
| 110-137 s | Anuncio de su curso |

## Por qué engancha
- Pasa de tus propios datos a un consejo con cifra concreta.
- La frase «no generalidades, sino particularidades» es la que cualquiera ha echado de menos con una IA.

## Problema que resuelve
Pedirle consejo financiero a una IA y recibir frases que valen para cualquiera («controla tus gastos», «ten un fondo de
emergencia») sin saber por dónde empezar.

## Aplicación a Nokfi CON VOZ: «Si el consejo vale para cualquiera, no vale para ti»
Función: **diagnóstico** (30 preguntas Sí/No) con **nota de salud por reglas fijas** y **informe de IA con prohibición
expresa de frases genéricas**, que debe citar cliente, importe o plazo de tu libro, y **plan de acción de 30 días que
se marca**. Código: `frontend/src/pages/Cuestionario.jsx`, `backend/services/ai/prompts.js` (`buildQuestionnaire`;
línea ~290: «Prohibidas las frases que valdrían para cualquier empresa: "puede llevar a…", "es
fundamental/importante/clave…"… "problemas de liquidez" sin cifra»), `backend/utils/healthScore.js`,
`backend/routes/ai.js` (`/api/actions`). Coste: 1 crédito.

Modelo sugerido: M2 (pizarra con tachones rojos) o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Tres consejos en tarjetas: «Controla tus gastos», «Mejora tu liquidez», «Es fundamental planificar» | «Le pides consejo a la IA para tu negocio… y te dice esto.» |
| 3-7 s | Las tres tarjetas, tachadas una a una en rojo | «Si un consejo vale para cualquier empresa, no vale para la tuya.» |
| 7-14 s | Regla: «Un buen consejo lleva un nombre, una cifra o una fecha» → ejemplo: «Reclama a [cliente] los 1.800 € que vencieron hace 40 días» | «Prueba: un buen consejo tiene un nombre, una cifra o una fecha. Si no tiene ninguna de las tres, es relleno.» |
| 14-18 s | Lista con tres casillas: «¿nombre? ¿cifra? ¿fecha?» | «Pásale esa prueba a cualquier consejo que te den. También a los de las personas.» |
| 18-23 s | Grabación 2 s: informe del diagnóstico con prioridades y una casilla del plan que se marca | «En Nokfi el diagnóstico tiene prohibidas esas frases: te habla de tus clientes, tus importes y tus plazos, y el plan se va tachando.» |
| 23-26 s | Las tarjetas tachadas del principio | «Envíaselo a quien todavía le pide consejos genéricos a la IA.» |

Rótulo: «cliente y cifras de ejemplo».

## Riesgos
- Que el informe siga la regla depende del modelo: grabar un informe real de la cuenta demo que cumpla y no afirmar
  «nunca» de forma absoluta (decir «tiene prohibidas»).
- El ejemplo del cliente es inventado: rótulo fijo.
