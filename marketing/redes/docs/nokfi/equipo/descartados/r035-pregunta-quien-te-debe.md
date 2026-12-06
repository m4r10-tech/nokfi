**DESCARTADO (revisor, 2026-12-06):** misma tesis que r038, aprobado («sin tus datos, la IA solo da consejos de manual»); el chat queda para r039 (en espera de prueba) y su ejemplo de reclamar a un cliente vuelve al tema de cobros de x031/x037.

# r035 · «Haz que la IA conozca tu negocio» en tres pasos: tu asistente ya sabe quién te debe, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/gjoSB9gzw-c` «TRUCO de IA: haz que ChatGPT te conozca y trabaje para ti» | maxmaxdata | 729.365 | 2025-06-02 | 151 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Pantalla partida: grabación arriba con flechas rojas,
presentador abajo. Solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | Rótulo «TRUCO CHAT GPT · LA IA LA TRABAJA PARA TI»; «y para que veas que hasta tú puedes hacerlo» |
| 6-20 s | «Paso número uno», «paso número dos»: menú de ajustes con **flechas rojas** que se mueven |
| 20-60 s | Rellena casillas: cómo te llamas, a qué te dedicas, «para que coja contexto», cualidades: «responde de manera breve», **«si no sabes la respuesta, di que no lo sabes; así no se la inventa»** |
| 60-100 s | «Así ahora cada chat que abras…»; prueba con el móvil: «hola Chat» → le responde sabiendo quién es |
| 100-151 s | «Me conoce y se dirige a mí por mi nombre»; petición de «me gusta» y cierre |

## Por qué engancha
- Promesa de pasar de una IA genérica a una que «te conoce».
- Pasos numerados con flechas: se puede seguir pausando.
- Prueba final: la respuesta personalizada.

## Problema que resuelve
Preguntarle a una IA cualquiera «¿quién me debe dinero?» o «¿cuánto aparto para Hacienda?» y recibir una respuesta
genérica, porque no sabe nada de tus facturas.

## Aplicación a Nokfi CON VOZ: «Tu IA no sabe quién te debe. Esta sí»
Función: **asistente (chat)** con contexto del perfil y del libro, y **sugerencias que cambian con tus datos**.
Código: `backend/routes/chat.js`, `backend/services/ai/chat.js` (`chatSystemPrompt`: «responde con ESTAS cifras,
clientes y fechas, copiadas tal cual, en vez de mandar a mirar una pantalla»), `backend/services/ai/financeContext.js`
(cobros pendientes con cliente, importe y días de retraso), `frontend/src/context/ChatContext.jsx` (sugerencias
`sugDebtor`, `sugTaxes`, `sugDeadline`). No gasta créditos.

Modelo sugerido: M4 (la pantalla del móvil) o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Globo de chat: «¿Quién me debe dinero?» → respuesta genérica «Revisa tus facturas pendientes…» con un bostezo dibujado | «Le preguntas a la IA quién te debe dinero… y te dice que revises tus facturas.» |
| 3-6 s | Rótulo: «No te conoce» | «Normal: no sabe nada de tu negocio.» |
| 6-14 s | Tres pasos numerados con flechas: 1 · tu sector y si eres autónomo o sociedad; 2 · tus facturas apuntadas; 3 · pregunta con nombre y fecha | «Para que una IA te dé respuestas útiles necesita tres cosas: qué tipo de negocio tienes, tus facturas… y una pregunta concreta, con nombre y fecha.» |
| 14-17 s | Regla grande: «Sin tus datos, solo puede darte consejos de manual» | «Sin tus datos, solo puede darte consejos de manual.» |
| 17-22 s | Grabación 2-2,5 s en un móvil dibujado: sugerencia «¿Cómo le reclamo a [cliente demo] los [importe] que me debe?» y la respuesta con la ruta «/app/finanzas/cobros» | «El asistente de Nokfi ya lee tu libro: te dice quién te debe, cuánto y desde cuándo. Y no gasta créditos.» |
| 22-25 s | Vuelve el globo del principio, ahora con la respuesta concreta | «Envíaselo a quien todavía persigue facturas con una libreta.» |

## Riesgos
- No decir que «aprende» ni «recuerda»: el chat no guarda la conversación; lee perfil y libro en cada pregunta.
- Grabar con la cuenta demo (cliente e importe inventados), nunca con datos reales.
- Distinto de V2/A4 (agentes externos con permisos): aquí es el asistente de la propia web.
