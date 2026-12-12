# Vídeos desde un prompt: el repositorio «awesome-opus5-5-videos» (estudio, 2026-12-12)

> Para cuando Mario no tiene un vídeo que replicar, solo una idea. Fuente:
> [github.com/yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) (el original; los
> demás resultados de búsqueda son forks). Leído en una copia local de solo lectura, sin ejecutar nada.

## Qué es

- 703 prompts reales con los que la gente hizo vídeos virales pidiéndole a Claude Opus 5.5 que **escribiera la
  animación como código** (HTML, Canvas, SVG, Three.js, GSAP). 418 tienen una réplica en vivo en skillry.dev.
- Datos en `data/videos.json` (autor, enlace al post original, categoría, técnica, prompt completo) y un `.md` por
  prompt en `prompts/`. Categorías: motion 369, 3D 117, explicativos 116, interactivos 101. Técnicas: canvas 267,
  svg 183, three.js 131, shaders 92, gsap 86. 207 prompts están incompletos (el autor no publicó el entero).
- Licencia del repositorio: MIT. **Los prompts son de sus autores**: se usan como inspiración y patrón, citando el
  enlace, no se copian tal cual a un vídeo publicado.

## Lo importante: hacen lo mismo que nuestra fábrica, pero con código a medida

Su técnica es la nuestra: página HTML, todo calculado a partir del tiempo (`seek(t)` o `draw(t)`, sin transiciones
CSS ni temporizadores), captura fotograma a fotograma con Playwright y montaje con ffmpeg. **La diferencia:** ellos
escriben el código **de cada vídeo a medida** a partir de un brief muy preciso; nosotros montamos casi todo con piezas
fijas (`a1-piezas*.js`, `editor4-piezas*.js`). Por eso nuestros vídeos se parecen entre sí (ver
[`edicion-experta.md`](edicion-experta.md), diagnóstico 5).

## Cómo están escritos los prompts que funcionan

Los mejores siguen la misma estructura (ejemplos: `verbove-268381`, `twoclipping-402193`, `twoclipping-496100`,
`howdevelop-733090`, `brainextends-606193`):

| Bloque | Qué dice | Ejemplo |
|---|---|---|
| `<inputs>` | qué material real hace falta | 8-12 estados de la interfaz, datos reales de cada uno, colores y fuentes, formato |
| `<direction>` | una idea formal fuerte y una **lista de prohibidos** | «una forma, nunca un corte»; prohibido: fundidos, partículas, brillos, planos de más de 1 s, «nada que parezca plantilla» |
| `<structure>` | guion **por pulsos**, no por escenas | 120 BPM, «algo pasa en cada pulso», segundo a segundo con el texto en pantalla |
| `<motion>` | reglas de movimiento | muelles de forma cerrada con un sobrepaso mínimo; el contenido entra cuando su contenedor ya se mueve y sale antes del siguiente; la cámara hace zoom para que cada estado llene el plano; último fotograma = primero (bucle) |
| `<build>` / `<export>` | cómo se construye y se comprueba | un solo HTML, función pura del tiempo; «construye, renderiza, mira y corrige antes de entregar» |

Más reglas que se repiten: la historia **se entiende sin sonido**; texto breve y legible («nada de código diminuto que
nadie lee»); cada transición **enseña una función** en vez de cambiar un rótulo por otro; datos reales, nada de
paneles inventados.

## Métodos que nos faltan y se pueden añadir

- **Una forma que nunca se corta:** el mismo elemento cambia de tamaño, radio y color y pasa de botón a cargador, a
  tarjeta, a gráfico… Encaja con Nokfi: botón «Nueva factura» → factura → registro VERI*FACTU → cobro → libro.
- **Un cursor que lo dirige todo** con clics, arrastres y tecleo reales, y una **cámara estilo Screen Studio** que se
  acerca a cada clic (resuelve también la letra pequeña de la app en an1).
- **Muelles de forma cerrada** sumando un muelle por cada cambio de destino: movimiento natural y determinista.
- **Guion por pulsos:** «algo pasa en cada pulso» a 110-120 BPM, en vez de escenas de 3-4 s (diagnóstico 1).
- Vidrio líquido, iris de seis láminas, «goo» (desenfoque + umbral), palabras que se comprimen en su punto: efectos
  de nivel de estudio que son SVG y canvas puro.

## Lo que choca con nuestras reglas

- Efectos y música de Mixkit/Pexels, fotos de archivo, imágenes generadas: **no** (reglas de §1 de FABRICA; los
  efectos grabados están pendientes del sí de Mario).
- Muchos son 16:9 o cuadrados: los nuestros son 9:16 con zonas seguras de TikTok.
- Remotion u otras herramientas: no hacen falta, el motor ya existe.

## Propuesta: un tercer camino en la fábrica, «idea → brief → código a medida»

1. Mario da una idea (o un prompt). En el paso 3, el `plan.md` lleva un **brief** con la estructura de arriba
   (inputs con datos reales de la réplica local, dirección + prohibidos, estructura por pulsos, reglas de movimiento).
2. Se escribe **una página a medida** del vídeo (`videos/<paso>/<id>/escena.html`, función pura de `t`), con
   utilidades comunes (muelles, cursor, cámara, logo, colores y fuentes de Nokfi).
3. La renderiza el montador de siempre, con el acabado «pro», los efectos, la mezcla con ganancia fija y el control de
   calidad que ya tenemos.
4. Se mira y se corrige antes de entregar, como pide el propio patrón.

Prompts del repositorio que sirven de punto de partida para Nokfi (abrir el `.md` de `prompts/` en el repositorio):
`verbove-268381` (anuncio de producto con estados de la interfaz y cursor, incluye 9:16), `twoclipping-402193`
(interfaz que se transforma al pulso), `howdevelop-733090` (lanzamiento de 15 s segundo a segundo, «funciona sin
sonido»), `twoclipping-496100` (película de lanzamiento en una toma), `redpersongpt-284430` (anuncio basado en el
producto real, sin inventar funciones), `astrothewizard-618782` (explicativo con cifras reales y honestidad sobre la
incertidumbre).
