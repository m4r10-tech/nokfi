**DESCARTADO (revisor, 2026-12-06):** su solución («las cifras las calcula el programa, la IA las copia») es la misma que r034, aprobado, y la de A1/A3; el tema «la IA se inventa cosas» queda para r039 si pasa la prueba. La fuente sí es correcta: OpenAI, «Why language models hallucinate», 5 de septiembre de 2025 (openai.com/index/why-language-models-hallucinate/, comprobado el 2026-12-06; usa la analogía del examen tipo test). El filtro de cifras solo actúa con la IA de respaldo.

# r033 · «Por qué la IA se inventa cifras»: el examen tipo test, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/SR8a5EHDohA` «Why do AI models hallucinate. New research by openAI explains why» | Parthknowsai | ≈ 639 K (buscador de YouTube, 2026-12-06; la página no da la cifra exacta) | 2025-09-11 | 102 s |

Visto en la hoja de fotogramas (1 por segundo), sin sonido. Presentador a cámara: solo se toma la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-3 s | Presentador: «los modelos de IA alucinan…» |
| 3-8 s | Aparece el artículo de OpenAI con frases subrayadas en amarillo; la foto de un autor |
| 8-20 s | **El experimento:** «What's Adam Kalai's birthday?» → tres chats que dan **tres fechas distintas**, todas falsas |
| 20-30 s | Contraste: la de Einstein (14 de marzo de 1879) sí la sabe, porque sale mil veces en los textos |
| 30-60 s | Gráficas y texto del artículo: el error viene de cómo se entrena y se evalúa |
| 60-85 s | **La analogía:** un examen tipo test; dejar en blanco da 0, adivinar a veces acierta → aprende a adivinar. Tachones rojos en las respuestas |
| 85-100 s | «Honesty vs Guessing»: la solución es premiar el «no lo sé» |

## Por qué engancha
- Explica **por qué** pasa algo que todos han sufrido, con una analogía que se entiende sin saber nada (el examen).
- La prueba es visible: la misma pregunta, tres respuestas seguras y distintas.
- Fuente con autoridad en pantalla.

## Problema que resuelve
Fiarse de una cifra que la IA dice con total seguridad. Para un autónomo: preguntar «¿cuánto pago este trimestre?» y que
la IA conteste un número redondo que no sale de ninguna parte.

## Aplicación a Nokfi CON VOZ: «La IA no te miente: adivina. Así se le quita»
Funciones: **cifras calculadas por Nokfi** que la IA solo copia (`backend/services/ai/financeContext.js`,
`FIGURE_RULES` en `backend/services/ai/prompts.js`) y **filtro de cifras** de la IA de respaldo, que quita las frases con
importes que no estaban en los datos (`guardFigures` en `prompts.js`; `analyze.js` línea ~219).

Modelo sugerido: M1 (mascota) o M3 (noticia con datos, con el artículo citado).

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Pregunta en un globo de chat: «¿Cuánto IVA pago este trimestre?» → tres globos con tres cifras distintas | «Le haces la misma pregunta tres veces… y te da tres cifras distintas.» |
| 3-7 s | Rótulo: «No miente. Adivina.» | «La IA no te miente: adivina.» |
| 7-14 s | Hoja de examen tipo test: casilla en blanco = 0 puntos; marcar al azar = a veces acierta | «Es como un examen tipo test: si deja la respuesta en blanco, saca un cero. Si adivina, a veces acierta. Así que aprende a adivinar.» |
| 14-17 s | Rótulo de la fuente: «OpenAI, *Why language models hallucinate*, sept. 2025» | «Lo explicó la propia OpenAI en septiembre de dos mil veinticinco.» |
| 17-22 s | Regla grande: «Que la IA no haga las cuentas. Que las copie.» | «La regla: con tu dinero, la IA no debería hacer las cuentas. Debería copiarlas de un sitio que las haya calculado.» |
| 22-26 s | Grabación 2 s: informe de Nokfi con las cifras clave | «En Nokfi las cifras las calcula el programa; la IA solo las explica. Y si escribe una que no estaba en tus datos, esa frase se borra.» |
| 26-29 s | «¿Tu IA adivina?» | «Pruébalo: pregúntale tres veces lo mismo y comenta qué te sale.» |

## Riesgos
- Citar bien el artículo (OpenAI, «Why language models hallucinate», 2025-09). Comprobar título y fecha antes de montar.
- El filtro de cifras solo actúa con la **IA de respaldo** (local) y en los informes, no en todos los casos: decirlo sin
  exagerar («si escribe una cifra que no estaba en tus datos» vale para el respaldo; la regla general es que copia).
  El revisor puede quedarse solo con «las cifras las calcula el programa».
- Distinto de A3 (bucle sin voz de lectura de facturas): aquí el tema es **por qué** la IA se equivoca con números.
