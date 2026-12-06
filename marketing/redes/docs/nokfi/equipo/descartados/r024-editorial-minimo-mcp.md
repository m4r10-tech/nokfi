> **Descartada (revisor, 2026-12-06):** repite el mensaje de A1, A3 y V1 («La IA pregunta. Nokfi calcula», reglas fijas sin IA), lleva voz y el estilo editorial se acerca a M3, el que menos gusta.

# r024 · Explicador editorial mínimo: titular con serifa, tarjeta de interfaz y diagrama (MCP), con voz

## Referencia
- **Enlace:** https://www.youtube.com/shorts/HMa86lQfQvc
- **Cuenta:** BuildArc AI (YouTube)
- **Título:** «MCP Is Dying. Here's What's Replacing It 🤯»
- **Visualizaciones:** 1 M (buscador de YouTube, 2026-12-06). **Fecha:** 2026-10-25. **Duración:** 107 s.
- **Cómo se vio:** hoja de imágenes pública (1 fotograma por segundo, unos 100), sin sonido. Lleva **voz** (los subtítulos
  palabra a palabra abajo lo delatan) y nadie sale en pantalla.

## Mecánica segundo a segundo (lo visto en los primeros 40 s)
| s | Qué pasa |
|---|---|
| 0-2 | Fondo crema liso. Etiqueta roja pequeña arriba. Titular en **serifa grande**: «MCP is *dying.*» («dying» en cursiva roja). Debajo, una **tarjeta oscura tipo app** con un electrocardiograma rojo que se apaga y un contador que baja (136 → 85 → 0). |
| 3-6 | Un cursor azul dibujado entra en la tarjeta. Etiqueta «replacing it». Titular nuevo: «A massive *shift.*» |
| 6-10 | «The standard *protocol*»: un nodo central con líneas a 5 nodos; aparecen los logotipos de las empresas que lo usan. |
| 10-16 | «Sounds great, *right?*» → «Here's the *problem.*» Pantalla casi vacía; solo el cursor. |
| 16-24 | «Back to the model. *Again.*»: diagrama de 3 cajas (modelo, herramienta, resultado) con una flecha que va y vuelve; un contador rojo «round trips: 12» que sube. |
| 24-30 | «Every trip *burns tokens.*»: tarjeta con una barra roja que se llena. |
| 30-40 | «One sandbox. *One request.*»: tarjeta de código que se escribe sola (3 líneas). «Same job. *1,000× cheaper.*»: dos barras, la vieja llena y la nueva casi vacía. |

Patrón fijo: **titular de 2-4 palabras arriba, con la palabra clave en cursiva de color**, una sola pieza en el centro
(tarjeta, diagrama o código) y subtítulo pequeño abajo. Cambia de pieza cada 2-4 s. Paleta de tres colores (crema, negro,
azul y rojo de acento).

## Por qué engancha
- **Gancho de contradicción** («X se está muriendo») sobre algo que el público de IA usa.
- Se lee como un artículo de revista: elegante, poco ruido, una idea por pantalla. Da autoridad sin enseñar una cara.
- El contador rojo que sube («cada viaje gasta») convierte un concepto abstracto en un dato que se ve crecer.

## Voz
**Con voz.** Sin ella, los titulares solos también cuentan la historia (son frases completas), así que se puede montar
una versión sin voz para la cuenta del A1.

## Cómo se aplicaría a Nokfi
**Problema (para quien monta agentes):** el agente hace las cuentas «de cabeza» y a veces se equivoca. El que lo usa no
sabe de dónde sale la cifra.

**Regla de una línea:** «No le pidas a la IA que sume: dale una herramienta que sume.»

Guion en 7 pantallas (≈25 s), mismo estilo pero en colores Nokfi (blanco, azul, gris y negro; el acento rojo solo para
el error):
1. «Tu agente *sabe* de todo.» Tarjeta de chat con la pregunta «¿cuánto IVA pago este trimestre?».
2. «Pero no *suma.*» La tarjeta responde con una cifra, y un sello «¿de dónde sale?» (ejemplo inventado y rotulado).
3. «Dale una *herramienta.*» Diagrama: agente → herramienta → cifra, una sola flecha de ida y vuelta.
4. «Reglas fijas. *Sin IA.*» Tarjeta con `value`, `source`, `as_of`, `method` (los campos reales; `docs/api.md` §13 bis:
   «Las cifras principales llevan `value`, `source`, `as_of` (fecha) y `method`»).
5. «La IA *pregunta.* Nokfi *calcula.*» (frase ya aprobada en el A1: aquí como cierre de idea, no como tema).
6. Al 80 %: 2 s de la respuesta real en el Playground con clave de prueba (31 herramientas del MCP, sin créditos).
7. «Guárdalo para cuando montes tu agente.»

## Riesgos
- Que se parezca a M3 (noticia con datos): se diferencia en el fondo crema/blanco, la serifa en cursiva para una palabra,
  el cursor dibujado y la tarjeta de interfaz en el centro; nada de gráficos de periódico ni cifras públicas.
- No afirmar que «la IA siempre se equivoca»: la tarjeta 2 es un ejemplo rotulado.
- No prometer que cualquier agente se conecta: `docs/api.md` dice que aún no se ha probado en clientes reales de Claude o
  ChatGPT.
