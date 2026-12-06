# Pausa el vídeo y monta tu agente (reto de pausar)

- **Enlaces:** `youtube.com/shorts/XFjP6QdOUq0`, «✨ my first PAUSE OC CHALLENGE✨», Delulu. **8.352.008 visualizaciones**, **2025-07-21**, 28 s. Mismo reto en otros canales: `yoK3YwBOPLw` (1,4 M), `QDIu5M_1FB8` (1,1 M); el «pausa en el momento justo» llega a 52 M (`wAsmxaRc6Lk`, con personas, solo como prueba del interés del reto).
- **Plataforma:** YouTube Shorts (el reto nació en TikTok, no verificado allí). **Canal:** **24,9 k suscriptores** (2026-12-05).
- **Visto:** miniatura y tres fotogramas, sin sonido.
- **Mecánica:**
  - Fondo blanco liso. Arriba, la categoría en letra gruesa negra («Hair», «Clothes»…).
  - Debajo, un dibujo base (una cabeza de líneas) y las opciones de esa categoría **cambian muy rápido** (varias por segundo: trenzas, gafas, chaqueta roja…). Quien mira pausa el vídeo y se queda con la que le ha tocado.
  - Pasa a la categoría siguiente y se repite (pelo, ropa, accesorios…), y cada una se suma al dibujo.
  - Al final se ve el personaje completo de la autora y se pide «comenta el tuyo».
- **Por qué engancha:** obliga a tocar la pantalla (pausar), a repetir el vídeo para «hacer trampa» o probar otra vez y a comentar el resultado. Retención y repeticiones altísimas para un vídeo de 28 s.
- **Aplicación a Nokfi (sin voz o con una frase al principio):** «Pausa y monta tu agente de IA» (funciones reales de `docs/api.md`, sección 13 bis):
  1. **ÁREA:** cambian rápido «Cobros», «Gastos», «Facturas», «Impuestos».
  2. **NIVEL:** «Solo leer», «Preparar y preguntar», «Actuar hasta un importe».
  3. **MÁXIMO POR ACCIÓN:** 50 €, 200 €, 1.000 €, «sin máximo» (con «sin máximo», el nivel 3 siempre pregunta).
  4. **HERRAMIENTA:** nombres de algunas de las 31 herramientas del MCP.
  - Cada elección cae en una ficha que se va rellenando (la tarjeta del agente). Al final, la pantalla real de Desarrolladores → Agentes con esos campos y «¿Le darías eso a tu agente? Cuéntalo en comentarios».
  - Variante para autónomos: «Pausa y descubre tu trimestre»: cliente (paga puntual / «esta semana» / no contesta), gasto del mes, día en que lo apuntas.
  - Tarjeta blanca sobre fondo azul marino, opciones en blanco y azul; todo por código.
- **Riesgos:** las opciones tienen que leerse aunque cambien rápido (≥0,15 s cada una) y no parpadear de forma molesta (cuidado con la fotosensibilidad: nada de destellos de pantalla completa); que todas las combinaciones sean verdad o se marquen como «no recomendado»; comprobar en producción los nombres de los niveles. Distinto de J1 y D3: aquí no hay nada que encontrar, se elige con el dedo.
