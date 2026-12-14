# Referencias: vídeos y prompts que funcionan

> **Para qué lo usa el workflow:** De dónde sacar el modelo de cada vídeo: el repositorio de prompts (método 3), cuentas y vídeos analizados, catálogos de referencias. Las fichas de réplica están en [`../../biblioteca/referencias/videos/`](../../biblioteca/referencias/videos/README.md).
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean archivos sueltos por ronda o por encargo.

## Índice

- Vídeos desde un prompt: el repositorio «awesome-opus5-5-videos» (estudio, 2026-12-12)
- Ronda 6 · Resumen del investigador (2026-12-08)
- sintaxio.es en TikTok: cómo hacen que el vídeo resuelva un problema

## Vídeos desde un prompt: el repositorio «awesome-opus5-5-videos» (estudio, 2026-12-12)

> Para cuando Mario no tiene un vídeo que replicar, solo una idea. Fuente:
> [github.com/yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) (el original; los
> demás resultados de búsqueda son forks). Leído en una copia local de solo lectura, sin ejecutar nada.

### Qué es

- 703 prompts reales con los que la gente hizo vídeos virales pidiéndole a Claude Opus 5.5 que **escribiera la
  animación como código** (HTML, Canvas, SVG, Three.js, GSAP). 418 tienen una réplica en vivo en skillry.dev.
- Datos en `data/videos.json` (autor, enlace al post original, categoría, técnica, prompt completo) y un `.md` por
  prompt en `prompts/`. Categorías: motion 369, 3D 117, explicativos 116, interactivos 101. Técnicas: canvas 267,
  svg 183, three.js 131, shaders 92, gsap 86. 207 prompts están incompletos (el autor no publicó el entero).
- Licencia del repositorio: MIT. **Los prompts son de sus autores**: se usan como inspiración y patrón, citando el
  enlace, no se copian tal cual a un vídeo publicado.

### Lo importante: hacen lo mismo que nuestra fábrica, pero con código a medida

Su técnica es la nuestra: página HTML, todo calculado a partir del tiempo (`seek(t)` o `draw(t)`, sin transiciones
CSS ni temporizadores), captura fotograma a fotograma con Playwright y montaje con ffmpeg. **La diferencia:** ellos
escriben el código **de cada vídeo a medida** a partir de un brief muy preciso; nosotros montamos casi todo con piezas
fijas (`piezas/sin-voz/v*.js`, `piezas/con-voz/v*.js`). Por eso nuestros vídeos se parecen entre sí (ver
[`EDICION.md`](EDICION.md), diagnóstico 5).

### Cómo están escritos los prompts que funcionan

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

### Métodos que nos faltan y se pueden añadir

- **Una forma que nunca se corta:** el mismo elemento cambia de tamaño, radio y color y pasa de botón a cargador, a
  tarjeta, a gráfico… Encaja con Nokfi: botón «Nueva factura» → factura → registro VERI*FACTU → cobro → libro.
- **Un cursor que lo dirige todo** con clics, arrastres y tecleo reales, y una **cámara estilo Screen Studio** que se
  acerca a cada clic (resuelve también la letra pequeña de la app en 033).
- **Muelles de forma cerrada** sumando un muelle por cada cambio de destino: movimiento natural y determinista.
- **Guion por pulsos:** «algo pasa en cada pulso» a 110-120 BPM, en vez de escenas de 3-4 s (diagnóstico 1).
- Vidrio líquido, iris de seis láminas, «goo» (desenfoque + umbral), palabras que se comprimen en su punto: efectos
  de nivel de estudio que son SVG y canvas puro.

### Lo que choca con nuestras reglas

- Efectos y música de Mixkit/Pexels, fotos de archivo, imágenes generadas: **no** (reglas de §1 de FABRICA; los
  efectos grabados están pendientes del sí de Mario).
- Muchos son 16:9 o cuadrados: los nuestros son 9:16 con zonas seguras de TikTok.
- Remotion u otras herramientas: no hacen falta, el motor ya existe.

### Propuesta: un tercer camino en la fábrica, «idea → brief → código a medida»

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


---

## Ronda 6 · Resumen del investigador (2026-12-08)

Encargo de Mario (2026-12-07): **A)** el dueño de un negocio gritando que pierde tiempo → cómo ahorrarlo con Nokfi,
chocante y con efectos de tensión; **B)** vídeos del nicho hechos con IA o motion aplicados a apps, en estilos que no
sean el futurista/hacker.

Cómo se ha buscado: YouTube (búsqueda y pestañas de Shorts de marcas: Duolingo, Qonto, Xero, QuickBooks, FreshBooks,
Zapier, monday.com, Notion, Wise, Stripe, Shopify, Squarespace, Revolut, Ramp, TaxDown…). Visualizaciones y fechas leídas
el 2026-12-08 en la página de cada vídeo (`yt-dlp` sin descargar el vídeo); cada vídeo se vio en su **hoja de
fotogramas** de YouTube (≈1 imagen por segundo), **sin sonido**. TikTok no deja buscar sin sesión; Instagram público no
enseña reels sin sesión (la página de etiqueta solo da el recuento). Nada descargado, nada iniciado.

Hallazgo: **no hay vídeos virales de apps de facturación con la mecánica «queja a gritos → solución»**: las marcas del
nicho (QuickBooks, Xero, FreshBooks) sacan 1-11 k por Short. Las referencias de A salen de fuera del nicho (rant real,
dibujos animados, formación B2B) y la que une A y B es «¿Todavía a mano?» (fintech: «¿todavía a mano?» → «ahorra tiempo»).

### Tabla

| Mecánica | Idea | Estilo visual | Voz | Referencia (visitas · fecha) |
|---|---|---|---|---|
| Queja que escala a gritos | Rant a cámara que va de menos a más, imita al «otro», corte seco | Cámara en mano, temblor, zoom por acercamiento | con voz | Tesco rant · 215 k · 2019 (persona real: solo mecánica) |
| Lista de cifras que escala | Lista de cifras que se restan hasta una pregunta en el aire | Subtítulo blanco en franja negra, plano fijo | con voz | Autónomo en Bilbao (El Mundo) · 23 k · 2025-12 (no viral en YT; solo estructura) |
| Escalada y cortocircuito | El personaje se adelanta a su rutina y se rompe en garabatos | Dibujo animado; línea que se enreda hasta tapar todo | con voz | Fragmento de serie · 1,7 M · 2017 (solo mecánica) |
| Mascota al límite bajo el foco | Mascota quieta bajo un foco, acercamiento lento, a negro | 3D oscuro con foco cenital → (en Nokfi) se encienden las luces | con voz (susurro → grito) | Duolingo/surreal · 13,1 M · 2019 (violento: solo luz y ritmo) |
| Suspense B2B con desenlace | Tema aburrido contado como thriller; cartelas a negro; título-solución | Cine: cartelas negras, planos cada vez más cortos | sin voz o con voz | Vídeo de seguridad laboral · 265 k · 2019 |
| «¿Todavía a mano?» en motion de interfaz | «¿Todavía a mano?» escrito → flujo de 5 pasos → «ahorra tiempo» | **Motion de interfaz**, oscuro → claro, tarjetas 3D | sin voz | Zelios para iBanFirst (fintech) · 303 k · 2025-09 |
| Metáfora plana con encuesta | Metáfora absurda (toda la compra en un producto) + encuesta Sí/Aún no | **Flat 2D sobre fondo claro** | sin voz | Al-Ameen Funds (app fintech) · 1,6 M · 2026-11 (probable pago) |
| Dibujo a mano contra la IA | Monigote contra la IA; caja de prompt; primer plano gritando | **Monigote a mano en blanco** | sin voz o con voz | Nate Ziller · 5,4 M · 2025-04 (mitad generada: solo mecánica) |
| Maqueta 3D del móvil | El móvil gira, se despieza en capas con etiqueta | **Maqueta 3D sencilla, fondo claro** | sin voz | Portafolio motion · 240 k · 2023 |
| Tipográfico que se apila | Frase que se repite cambiando una palabra, corte a la solución | **Tipográfico grande sin rejilla** | sin voz | Spotify (no oficial) · 464 k · 2020 |
| Pizarra con bocadillos | Bocadillos que se llenan de dudas; diagonal antes/después | **Pizarra blanca, trazo que se dibuja** | sin voz o con voz | Portafolio whiteboard (seguros) · 255 k · 2012 |
| Escríbelo y aparece | La frase escrita en el decorado se materializa alrededor | **Estudio blanco vacío** | sin voz | Squarespace · 18,1 M · 2026-10 (anuncio pagado) |
| Cada venta enciende el mapa | Cada evento = una línea de luz que vuela a un mapa | **Mapa de luz azul/blanco** (no rejilla) | sin voz | Shopify · 1,3 M · 2025-11 |

Referencia extra (solo para el catálogo de tensión): `youtube.com/watch?v=YRy96fBGukw`, laSexta, «Gritos y máxima
tensión contra Chicote…», 407 k, 2020-12-03: cámara al hombro siguiendo por un pasillo, planos tapados por pilas de
cajas, subtítulos de lo que se grita. Personas reales: solo la mecánica.

Funciones de Nokfi usadas (comprobadas): emisión de facturas desde n8n (`integrations/n8n/README.md`: «Invoice every paid
order»; `Invoice › Issue` sin IA ni cuota; `Idempotency-Key` 30 días), Trigger de n8n (`NokfiTrigger.node.ts`:
`invoice.issued/paid/unpaid`, `fiscal.deadline`…), resumen mensual por email del día 1 sin IA
(`backend/services/monthlySummary.js`; `es.js` `monthlySummary`), fugas (`es.js` `leaks.*`: cargos duplicados, subidas
de precio, gastos recurrentes), chat con las cifras del libro (`backend/services/ai/chat.js`). **No usadas a propósito**
porque ya están muy contadas o descartadas: recordatorios de cobro (028, «Tres correos para cobrar»), lectura de facturas (020, «No copies la factura a mano», 068),
avisos de plazos por correo (027).

---

### Guiones del dueño al límite (encargo A)

Personaje: el `palito` de M2 con un rasgo (delantal de tienda en G1, gafas en G2, gorra en G3) o la mascota de M1. Hacen
falta poses nuevas: **grita** (boca enorme, ojos desorbitados, vapor), **cortocircuito** (garabato encima) y **respira**
(hombros abajo). Voz: ElevenLabs con **etiquetas de audio** de Eleven v3 (p. ej. `[shouting]`, `[frustrated]`,
`[sighs]`, `[calm]`; comprobar el día de locutar qué etiquetas reconoce y probar dos tomas). Los números, escritos como se
dicen. Las horas perdidas se rotulan «ejemplo». Estructura: calma falsa 0-1 s → queja que escala (2 picos) → cortocircuito
→ **silencio 0,5 s** → regla con voz tranquila → Nokfi al 72-85 % → llamada social. 28-30 s.

#### G1 · «¡CIENTO VEINTE PEDIDOS… Y CIENTO VEINTE FACTURAS!» (tienda online · n8n) — refs «Queja que escala a gritos», «Escalada y cortocircuito», «Suspense B2B con desenlace», «¿Todavía a mano?», «Tipográfico que se apila»

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-1 s | Palito con delantal, tranquilo, ante su portátil; cae una caja; contador «Pedidos: 1» | `[calm]` «Bueno, otro pedido…» |
| 1-4 s | Llueven cajas; contador a 120 con golpes; **flash blanco + temblor**; zoom brusco a la cara gritando | `[shouting]` «¡CIENTO VEINTE PEDIDOS! ¡Y CIENTO VEINTE FACTURAS! ¡A MANO!» |
| 4-9 s | Bucle con línea discontinua: pedido → factura → PDF → correo → vuelta; cada vuelta más rápida; reloj 21:00 → 01:40 | `[frustrated]` «Copio el nombre. El importe. El IVA. Saco el PDF. Lo mando por correo. ¡Y el siguiente! ¡Y el siguiente!» |
| 9-11 s | La línea tapa la pantalla (cortocircuito) → **negro 0,5 s** con pitido que se corta | `[shouting]` «¡¿CUÁNDO TRABAJO YO?!» |
| 11-13 s | Se encienden las luces (fondo claro); el palito sentado, respira | `[sighs]` «Vale. Respira.» |
| 13-19 s | Rótulo grande: «Si la factura sale de un pedido, que la haga el pedido» | `[calm]` «La regla: si cada factura sale de un pedido, que la haga el pedido. Mira si tu tienda o tu programa la puede emitir sola al cobrar.» |
| 19-22 s | Tres cajas unidas por flechas: «Pedido pagado → Factura emitida → PDF al cliente» | «Un pedido pagado, una factura hecha y enviada. Sin tocar nada.» |
| 22-26 s (73 %) | Tarjeta con la factura de prueba `TEST-` emitida en la cuenta demo (2-3 s); rótulo «n8n + Nokfi · claves reales en Pro y Max» | «En Nokfi se hace con n8n. Y si el pedido llega dos veces, la factura no se duplica.» |
| 26-30 s | El palito duerme sobre las cajas vacías; contador «Facturas a mano: 0» | «¿Cuántas facturas haces tú a mano al mes? Comenta.» |

Comprobado: `Invoice › Issue` no gasta IA ni cuota; `Idempotency-Key` con el id del pedido devuelve la misma factura
30 días (`integrations/n8n/README.md`). Con clave de prueba, numeración `TEST-` que no llega al libro.

#### G2 · «¡DÍA UNO! ¡Y OTRA VEZ DOS HORAS CON EL EXCEL!» (cierre de mes · resumen mensual) — refs «Lista de cifras que escala», «Mascota al límite bajo el foco», «Pizarra con bocadillos», «Maqueta 3D del móvil»

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2 s | Foco cenital, habitación negra, el palito con gafas ante una hoja de cálculo; calendario «1»; tic-tac; acercamiento lento | `[whispers]` «Día uno… otra vez…» |
| 2-5 s | Golpe: **se enciende un flash blanco**, zoom a la cara | `[shouting]` «¡DOS HORAS CON EL EXCEL PARA SABER SI HE GANADO DINERO!» |
| 5-11 s | Cinco bocadillos que se hinchan uno a uno con un golpe cada uno y le aplastan; contador «Horas al mes: 2… 12» (ejemplo) | `[frustrated]` «¿Cuánto he ganado? ¿Cuánto IVA llevo? ¿Quién me debe? ¿Qué pago fijo? ¿Llego a fin de mes?» |
| 11-12 s | Los bocadillos explotan → negro 0,5 s | `[shouting]` «¡¿CUÁNDO TRABAJO YO?!» |
| 12-14 s | Se encienden todas las luces: fondo blanco | `[sighs]` «Vale.» |
| 14-20 s | Rótulo: «Cierra el mes el día 1 con 5 cifras. Siempre las mismas.» Lista de 5 | `[calm]` «La regla: cierra el mes el día uno con cinco cifras, siempre las mismas: lo que ganaste, lo que apartas para Hacienda, lo que te deben, tu caja y el próximo plazo.» |
| 20-25 s (80 %) | Móvil que cae a las 07:00 con un sobre «Tu resumen del mes»; se despieza en las cinco capas («Maqueta 3D del móvil»); tarjeta 2 s de Ajustes «Resumen mensual por email» | «Nokfi te las manda solas el día uno por correo. Sin IA: salen de tus facturas.» |
| 25-29 s | El palito con un café, los cinco bocadillos ahora con un check | «¿Tú cuánto tardas en cerrar el mes? Comenta.» |

Comprobado: `monthlySummary.js` (día 1, «la IA no interviene»: resultado del mes, impuestos del trimestre, cobros
pendientes, gastos recurrentes, caja y próximo plazo); opción en Ajustes (`es.js` `monthlySummary`). Comprobar en qué
planes está y grabar el correo real en la réplica (o dibujar la notificación sin cifras).

#### G3 · «¡¿CUARENTA Y NUEVE NOVENTA… DOS VECES?!» (proveedores · fugas) — refs «Queja que escala a gritos», «Escalada y cortocircuito», «Metáfora plana con encuesta»

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2 s | Palito con gorra repasando con el dedo una pila de facturas de proveedores; lupa | `[calm]` «Repasando facturas de proveedores…» |
| 2-5 s | Dos facturas iguales se juntan con un golpe; **temblor + zoom brusco**; rótulo «49,90 € × 2» (ejemplo) | `[shouting]` «¡¿CUARENTA Y NUEVE NOVENTA… DOS VECES?!» |
| 5-9 s | Otra factura: una flecha sube «+12 %» (ejemplo); el palito la sacude | `[frustrated]` «¡Y el seguro ha subido un doce por ciento sin avisar! ¡Y yo una hora mirando línea a línea!» |
| 9-11 s | Cortocircuito: las facturas giran en remolino → negro 0,5 s | `[shouting]` «¡NO TENGO TIEMPO PARA ESTO!» |
| 11-13 s | Fondo claro, el palito sentado | `[sighs]` «Vale.» |
| 13-19 s | Rótulo: «Una vez al mes: compara cada proveedor con el mes anterior» y dos señales: «mismo importe en menos de 7 días» y «sube sin avisar» | `[calm]` «La regla: una vez al mes, compara cada proveedor con el mes anterior. Mismo importe dos veces en una semana, o una subida sin avisar: pregunta.» |
| 19-24 s (77 %) | Tarjeta 2-3 s con la pantalla de fugas de la cuenta demo («Posibles cargos duplicados», «Posibles subidas de precio») | «Nokfi lo mira solo con tus facturas y te marca los duplicados y las subidas.» |
| 24-28 s | El palito tacha la factura repetida; contador «Recuperado: 49,90 €» (ejemplo) | «Envíaselo a quien paga suscripciones que ya no usa.» |

Comprobado: `es.js` `leaks.duplicates`/`sameAmount` («mismo importe en menos de 7 días»), `increases`/`increaseLine`,
`recurring`. Comprobar que la cuenta demo tiene un duplicado y una subida para grabar; si no, rotular «ejemplo».

---

### Efectos de tensión: catálogo (para el montador)

Colores Nokfi: los «flashes» son **blancos o azul eléctrico**, nunca fondos rojos; el rojo solo como detalle pequeño si el
revisor lo admite. Respetar el volumen (−14/−16 LUFS) y no tapar subtítulos (van en su franja, por encima de todo).

| # | Efecto | Qué hace | Duración | Sonido asociado | Visto en |
|---|---|---|---|---|---|
| T1 | Calma falsa | Plano quieto y voz baja antes del primer grito | 0,8-1,5 s | Ambiente casi en silencio, tic-tac | «Queja que escala a gritos», «Mascota al límite bajo el foco» |
| T2 | Golpe de zoom (punch-in) | Escala 1 → 1,25 en 2-3 fotogramas hacia la cara | 0,1 s + 0,4 s de vuelta suave | Golpe grave (*thud*) o *whoosh* corto | «Queja que escala a gritos», «Dibujo a mano contra la IA» |
| T3 | Temblor de cámara | Desplazamiento aleatorio ±12-20 px y ±1,5° que decae | 0,3-0,6 s | Retumbe grave | «Queja que escala a gritos» |
| T4 | Flash blanco | Capa blanca al 80 % que se apaga | 2 fotogramas + 0,2 s de caída | Chasquido / golpe de platillo | — (catálogo) |
| T5 | Acercamiento lento | Escala +1-2 % por segundo, continuo | 5-15 s | Nota grave sostenida que sube | «Mascota al límite bajo el foco» |
| T6 | Foco cenital | Todo negro salvo un cono de luz sobre el personaje; al resolverse, se encienden todas las luces | toda la parte de queja; cambio en 0,3 s | *Clunk* de interruptor al encender | «Mascota al límite bajo el foco» |
| T7 | Contador que se dispara | Número que sube con golpes (1 → 120) acelerando | 1,5-3 s | *Tick* por número, cada vez más rápido | «Lista de cifras que escala», G1 |
| T8 | Reloj acelerado | Agujas o «21:00 → 01:40» corriendo | 2-4 s | Tic-tac que se acelera | «Suspense B2B con desenlace» |
| T9 | Bucle que acelera | Misma secuencia de iconos repetida 3-4 veces, cada vuelta un 30 % más rápida | 3-5 s | *Whoosh* por vuelta, tono que sube | «Escalada y cortocircuito», «Tipográfico que se apila» |
| T10 | Cortocircuito (garabato) | Línea discontinua que se enreda hasta tapar la pantalla | 1-1,5 s | Garabato de rotulador + pitido agudo creciente | «Escalada y cortocircuito» |
| T11 | Corte a negro / silencio | Negro total y todo el sonido fuera | 0,4-0,6 s | Silencio absoluto (el contraste es el efecto) | «Queja que escala a gritos», «Escalada y cortocircuito», «Suspense B2B con desenlace» |
| T12 | Cartela a negro | Texto blanco sobre negro con una cifra («Factura 37 de 120») | 0,8-1,2 s | Golpe seco | «Suspense B2B con desenlace» |
| T13 | Planos que se acortan | Cortes cada 1 s → 0,5 s → 0,25 s | 3-4 s | Pulso de música que acelera | «Suspense B2B con desenlace» |
| T14 | Ojos que crecen / vapor | Pose del palito: ojos ×1,6, boca enorme, vapor saliendo | 0,5-1 s | Silbido de olla | «Escalada y cortocircuito», «Dibujo a mano contra la IA» |
| T15 | Bocadillos que aplastan | Bocadillos de pensamiento que se hinchan y empujan al personaje hacia abajo | 0,5 s cada uno | *Boing* grave por bocadillo | «Pizarra con bocadillos» |
| T16 | Objetos que llueven | Cajas, facturas o papeles que caen con rebote y se apilan | 1-3 s | Golpes de papel/cartón | G1, G3 |
| T17 | Grano / ruido de imagen | Grano fino sobre el negro (evita bandas al comprimir) | toda la parte oscura | Zumbido leve | «Mascota al límite bajo el foco» |
| T18 | Respiro y luz | Tras el negro: fondo claro, el personaje respira (hombros bajan) | 1-2 s | Suspiro (`[sighs]`) + acorde suave | G1-G3 |
| T19 | Pantalla partida en diagonal | Antes (agobio) / después (calma) separados por una línea que se dibuja | 2-4 s | Trazo de rotulador | «Pizarra con bocadillos» |
| T20 | Checks que se encienden | Lista de pasos que se marcan uno a uno al resolver | 0,3 s por check | *Ding* suave ascendente | «¿Todavía a mano?» |

Reglas de uso: como mucho **dos picos** de grito por vídeo; cada pico combina T2 + T3 (+ T4 como mucho una vez); el giro
siempre es T10 → T11 → T18. En la parte de la solución no hay efectos de tensión: solo T20 y transiciones suaves.


---

## sintaxio.es en TikTok: cómo hacen que el vídeo resuelva un problema

Investigador (2026-12-05). Encargo de Mario: entender cómo consigue sintaxio.es que cada vídeo resuelva un
problema del espectador en vez de anunciar la web.

### 1. Cuenta confirmada

| Red | Cuenta | Comprobación | Cifras (2026-12-05) |
|---|---|---|---|
| **TikTok** | **`@sintaxio.es`** (tiktok.com/@sintaxio.es) | La bio dice «Mejor web de sintaxis · Analizador online · soporte@sintaxio.es · sintaxio.es» y enlaza a `sintaxio.es/ir/tiktok`, que redirige a sintaxio.es con `?ref=tiktok` | **3.818 seguidores, 131,1 k «me gusta», 75 vídeos** |
| YouTube | `@sintaxioes` («Sintaxio Analizador») | Mismo nombre; la web no la enlaza. Parece casi vacía (un solo vídeo de presentación) | 11-13 suscriptores |
| Instagram | No encontrada | `sintaxio.es/ir/instagram` da 404; no hay enlaces a otras redes en la web | — |

- Ojo: `@sintaxio` en TikTok es otra empresa (software a medida, 0 vídeos). No confundirlas.
- **Qué es sintaxio.es:** analizador sintáctico gratuito para estudiantes de ESO y Bachillerato, de **Arsice** (el
  contacto de la web es de arsice.com).
- **Cómo hacen los vídeos:** el vídeo del 2 de diciembre termina con un anuncio de **motiful.net**, que también es de
  Arsice. Motiful vende «skills» para que **Claude Code** monte vídeos verticales 1080×1920 con **Remotion**, muñecos 3D y
  voz de **ElevenLabs**. Es la misma tecnología que usamos nosotros, así que el estilo de sintaxio se puede replicar con
  nuestras herramientas. Motiful es de pago (59 € la colección), así que no se recomienda: la regla es todo gratis.

### 2. Cómo se han visto los vídeos (límites)

- La extensión del navegador (Claude in Chrome) **no estaba conectada**: se intentó 3 veces. Seguí sin ella.
- Sin iniciar sesión, la cuadrícula del perfil de TikTok da «Hubo un problema». Por eso no se han podido ordenar los 75
  vídeos por «Popular».
- Lo que sí se vio, todo público y sin iniciar sesión:
  - el **widget oficial de TikTok** (`tiktok.com/embed/@sintaxio.es`), con los **10 vídeos más recientes** (24-11 a
    05-12-2026);
  - la página pública de cada uno de esos vídeos: visualizaciones, «me gusta», compartidos, guardados, duración y
    fecha;
  - los **subtítulos automáticos con tiempos** que publica TikTok;
  - la portada y la portada animada (unos 9 fotogramas del primer segundo).
- No se descargó ningún vídeo ni se vio ninguno entero con sonido. Lo visual pasado el primer segundo se deduce del
  guion con tiempos y es **supuesto**.
- **Sesgo:** son solo los 10 últimos, de un estilo que estrenaron hace unas dos semanas. Pero incluyen su **gran
  éxito**: 316,6 k visualizaciones y 45,8 k «me gusta», más de un tercio de todos los «me gusta» de la cuenta.
- Las cifras de los 3 vídeos más nuevos aún suben (el de 316 k tiene 2 días).

### 3. Los 10 vídeos analizados

Enlace: `tiktok.com/@sintaxio.es/video/<id>`. «Vis.» = visualizaciones; «Guard.» = guardados.

| id (fecha) | Dur. | Vis. | «Me gusta» / Compart. / Guard. | Gancho (0-2 s) | Problema del espectador | Solución que da | Cuándo y cómo sale el producto |
|---|---|---|---|---|---|---|---|
| `7715117810531175702` (03-12) | 21 s | **316.600** | 45.800 / **14.300** / 4.792 | Muñeco 3D con un despertador «8:00» y el texto «¡SON LAS 8!»: «son las 8 de la mañana y la parejita de delante ya está…» | No sabes si algo es complemento directo | **Truco**: «cámbialo por *lo*» (si se puede sustituir, es CD) | Solo con la voz, a los 17,8 s (85 %): «prueba con tu frase en sintaxio.es» |
| `7712484709451812118` (26-11) | 25 s | 13.500 | 437 / 84 / 192 | «Este es Nico y media clase le copia el examen de sintaxis»; la cadena de copiones, con el rótulo «LA CADENA» | Copiar no sirve; el que sabe es el que comprueba | Ninguna regla: humor (el profe pilla a todos) | A los 11 s (45 %, dentro de la historia: «Nico mete la frase en sintaxio.es») y al final: «pásame el enlace» |
| `7712863091607735574` (27-11) | 27 s | 7.920 | 288 / 52 / **115** | «Esta es Vera y ayer analizaba así…» (antes y después) | Fallo típico: en «Se me olvidaron las llaves» toda la clase dice que el sujeto es «yo» | **Regla**: el sujeto es «las llaves» (concuerda con el verbo); después propone un **reto**: «Me sobran dos entradas» | A los 19,6 s (73 %): «lo había comprobado en sintaxio.es» + «compruébalo y comenta» |
| `7711756038696897814` (24-11) | 22 s | 7.526 | 260 / 57 / 69 | «¿Por qué el rarito de tu clase nunca suspende lengua?» (efecto sonoro repetido) | Suspendes sintaxis | Descarta las explicaciones absurdas (chip, estudiar a todas horas, moscas) y revela «el secreto» | A los 15 s (68 %): «lo que hace es meterse en sintaxio.es» |
| `7714758248993246467` (02-12) | 30 s | 6.618 | 185 / 25 / 34 | «Todos tenemos esa amiga que subraya todo el libro» (el libro lleno de amarillo) | Estudiar subrayando todo no sirve | **Truco**: en «Me encantan las vacaciones», cambia «vacaciones» por «el verano» → «me encanta» → el sujeto es «las vacaciones» (concordancia) | A los 20,8 s: «pon tu frase en sintaxio.es» + 4 s de anuncio de Motiful |
| `7713156502248279318` (28-11) | 25 s | 6.573 | 252 / 37 / 59 | Cartel de falso documental: «Un documental sobre AXEL, el genio que no estudia»; música de ABBA | El que no estudia y saca dieces | El examen resuelto «en 3 golpes»; sin regla | A los 19,8 s: «su secreto: entrena a escondidas en sintaxio.es» |
| `7712869883704347906` (27-11) | 22 s | 5.425 | 207 / **100** / 33 | «Todos tenemos ese colega que va de gitano y hoy le toca explicar sintaxis» | Sujeto, predicado y CD | Mini lección con personaje: «¿quién canta? mi primo → sujeto…» | Al final: «lo practico en sintaxio.es» + «etiquétalo» |
| `7713996547368766742` (30-11) | 22 s | 1.342 | 55 / 22 / 16 | El mismo guion que el anterior, publicado otra vez | Igual | Igual | Igual |
| `7715446191915404566` (04-12) | 15 s | 1.245 | 111 / 26 / 19 | «Analiza la frase… pero hazla bien… en cajas» | Hacer el análisis en cajas | Ninguna: la web en un monitor 3D con el rótulo «sintaxio.es · análisis sin límite» | Toda la segunda mitad es la web: es un **anuncio** |
| `7715786171762134294` (05-12) | 14 s | 920 | 58 / 5 / 7 | «Tío, me van a caer 3» con el despertador «8:00» | No entiendes la sintaxis | Ninguna: «métete en sintaxio.es, te la analiza enterita» | A los 5 s: es un **anuncio** |

Formato visual común:

- Muñecos 3D sencillos, de plastilina o tipo Roblox, en un aula 3D con pupitres y pizarra. **No sale ninguna persona
  real.**
- Primeros planos de un personaje con nombre propio (Nico, Vera, Axel, Rafa).
- Subtítulo palabra a palabra en la **mitad superior**, blanco con la palabra que suena resaltada.
- Rótulos tipo etiqueta («LA CADENA», «EL RAFA 😎»).
- Voz sintética con acento de calle y tacos («puta», «cabrón»): público adolescente.
- La web solo aparece, cuando aparece, dentro de un **monitor 3D de la escena**, 2-3 s.

### 4. Patrones (lo que se repite)

1. **El problema se escenifica, no se anuncia.** Ningún vídeo bueno empieza hablando de la web. Todos empiezan en una
   escena que el espectador ha vivido: las 8 de la mañana en clase, el examen, la salida a la pizarra, el compañero
   que copia. El problema es *su* momento de agobio, contado con un personaje.
2. **Una regla de una línea que se puede usar ya.** Los vídeos que mejor van, por guardados y compartidos, dejan una
   herramienta mental concreta:
   - «cámbialo por *lo*» → 316 k;
   - «el sujeto concuerda con el verbo: era *las llaves*» → 7,9 k y el mayor porcentaje de guardados;
   - «cambia a singular y mira qué cambia» → 6,6 k.

   Los dos que solo dicen «métete en la web» son los peores: 920 y 1.245. **El vídeo resuelve con la regla; la web
   solo la confirma.**
3. **La marca entra como «el secreto» o «la comprobación», al 70-85 % del vídeo.** La frase siempre tiene una de dos
   formas:
   - «Su secreto: entrena en sintaxio.es», con un personaje que ya usa la herramienta;
   - «compruébalo en sintaxio.es».

   La web es la prueba de que la regla funciona, no el tema. Casi nunca se enseña la interfaz; si sale, son 2-3 s
   dentro de la escena.
4. **Arquetipos con nombre y ganchos de identidad.** Los ganchos se repiten:
   - «Todos tenemos ese/esa…»;
   - «Este es Nico y…»;
   - «¿Por qué el X de tu clase nunca…?»;
   - el antes y el después («ayer analizaba así… hoy le piden que corrija»);
   - la parodia de formato (cartel de documental).

   El personaje lleva nombre propio y un rasgo exagerado. Eso dispara el **compartir**: 14,3 k compartidos en el de
   316 k, y 100 compartidos en un vídeo de 5,4 k con «etiqueta a tu colega».
5. **Corto, sin pausa y con una llamada a la acción social.** Duran 14-30 s (la mayoría 21-27 s) y la frase cambia cada
   2-3 s. La llamada a la acción no pide «descárgate»; pide:
   - «etiqueta al que…»;
   - «comenta antes de mirarlo»: se plantea un reto («Me sobran dos entradas») y la respuesta queda para los
     comentarios o la web;
   - «pruébalo gratis».

   El texto de la publicación repite el reto y los hashtags del nicho (#sintaxis #eso #bachillerato #examen).

Detalles extra:

- Publican **casi a diario** (10 vídeos en 12 días) y **reciclan guiones**: el del colega gitano salió dos veces, con
  5.425 y 1.342 visualizaciones. La segunda vez rinde mucho menos.
- El gran éxito tiene **menos marca** que los demás: no aparece la web, solo se nombra 2 s al final.

### 5. Qué se puede replicar en Nokfi con nuestras reglas

| De sintaxio | En Nokfi |
|---|---|
| Escena reconocible de clase | Escenas reconocibles de autónomo: el 20 de abril con el 303, el cliente que «te lo pago la semana que viene», la factura con un error, el ticket de la cena «¿esto desgrava?», el primer año con retención |
| Muñecos 3D con nombre | Nuestros personajes, sin caras ni manos de personas reales: los monigotes de M2, la mascota de M1, o muñecos 3D sencillos tipo juguete. Todo dibujado por código, sin imágenes generadas. El revisor decide si unos muñecos 3D con cara caben en «sin caras»; para no arriesgar, valen los monigotes de M2 o la mascota |
| Voz de calle con tacos | Voz de ElevenLabs cercana pero **sin tacos** (nuestro público son autónomos y pymes); humor con la situación, no con insultos |
| Regla de una línea | Una regla fiscal o de cobro **verificada en BOE o AEAT**, dicha en una frase y con una cifra de ejemplo (planes de 060, 066, 062 y 065) |
| «Compruébalo en sintaxio.es» | «Nokfi te lo calcula con tus facturas» o «Nokfi lo reclama solo», dicho al 75-85 % y con **una** prueba de la app de 2-3 s dentro de la escena (un móvil o monitor dibujado, como en M4), o solo dicho de palabra |
| «Etiqueta a tu colega» / «Comenta antes de mirarlo» | «Etiqueta al que siempre dice "ya te pagaré"» o «¿cuánto apartarías tú? Comenta antes de ver la respuesta». Responder en comentarios es trabajo de Mario |
| Subtítulos arriba, una palabra resaltada | Ya es nuestra norma (azul o blanco en vez de amarillo) |

**Qué no se replica:**

- Los tacos y los estereotipos étnicos (el vídeo del «colega gitano»): riesgo de reputación, y no encaja con una marca
  de finanzas.
- Los vídeos solo de producto (920 y 1.245 visualizaciones: son la prueba de que no funcionan).
- La voz de adolescente.
- Reciclar un guion tal cual.
- Comprar Motiful: es de pago.

### 6. Fichas creadas

- `060-iva-incluido`: el formato del vídeo de 316 k (escena + regla de una línea + «compruébalo»).
- `066-fecha-de-pago`: el reto con la respuesta trampa (Vera, «Me sobran dos entradas»).
- `062-luz-de-casa`: el arquetipo que lo hace mal y la regla que lo corrige (la amiga que subraya).
- «El que nunca se agobia» (REFERENCIAS.md): «¿Por qué X nunca…?» con el producto como secreto (Axel, el rarito).
- `065-rectificativa`: «Este es X: ayer… y hoy…», con un fallo típico resuelto delante de todos (Vera).

### Fuentes de las cifras fiscales usadas en las fichas

- Ley 3/2004 de morosidad, texto consolidado (boe.es/buscar/act.php?id=BOE-A-2004-21830):
  - art. 4.1: 30 días naturales;
  - art. 4.3: nunca más de 60 días naturales;
  - art. 7.2: interés del BCE + 8 puntos;
  - art. 8.1: 40 € fijos.

  Comprobado el 2026-12-05; la última modificación de esos artículos es del 27-07-2013.
- AEAT, instrucciones del modelo 130: 20 % del rendimiento neto acumulado desde el 1 de enero. Plazos: del 1 al 20 de
  abril, julio y octubre, y del 1 al 30 de enero.
- Ley 35/2006 del IRPF, art. 30.2.5.ª b): suministros de la vivienda afecta parcialmente, «30 por ciento» de la
  proporción de metros. Texto del BOE leído el 2026-12-05.
- RD 1619/2012 (Reglamento de facturación), art. 15: la factura rectificativa identifica la original y se emite
  mientras no hayan pasado cuatro años desde el devengo.
- IVA general del 21 %: art. 90 de la Ley 37/1992. Es dato conocido; no se volvió a abrir el BOE.
- Retención del 15 % (7 % el año de inicio y los dos siguientes): art. 95.1 del RIRPF. Lo confirman varias fuentes
  secundarias; **no se leyó directamente en el BOE**: verificar antes de usarlo.

### Cómo lo aplicamos (revisor)

Revisión del 2026-12-05 (aprobadas 060, 066, 062 y 065 con voz y 021 sin voz; planes en el `plan.md` de cada vídeo).

1. **Primero el error, luego la regla.** Cada guion nombra el fallo que comete casi todo el mundo (210 € de IVA en
   1.000 € con IVA incluido, borrar una factura) y lo corrige con **una frase que se pueda decir en voz alta y usar hoy**
   sin Nokfi. Si la regla no cabe en una línea, el tema no vale para este formato.
2. **Personaje con nombre y escena, nunca la app como tema.** Monigote dibujado con nombre neutro (Marta, Dani, Rubén,
   Inés) y un rasgo; el chiste es la situación, no la persona: sin burla, tacos ni estereotipos.
3. **Nokfi entra entre el 75 % y el 87 %**, como «compruébalo en Nokfi» o «en Nokfi es un botón», con **una** grabación
   de 2-2,5 s dentro de un marco o un móvil dibujado. Si la función no existe tal cual (p. ej. porcentaje deducible de
   un gasto), solo se nombra de palabra y no se dibuja.
4. **Cifras: una fuente oficial por cifra y una cuenta que cuadre en pantalla** (826,45 + 173,55 = 1.000). En el plan,
   el enlace al BOE o la AEAT con el artículo; en el vídeo, un rótulo fijo con el alcance («cliente empresa», «vivienda
   habitual», «ejemplo»). Tipos que cambian (interés del BCE) se nombran sin cifra.
5. **22-25 s, una frase de voz cada 2-4 s**, siete bloques: gancho (0-3) · error (3-8) · regla (8-15) · ejemplo
   (15-18) · Nokfi (18-21) · llamada social (21-25). El cierre vuelve a la escena del principio.
6. **Llamada a la acción social, nunca «descárgate»**: «envíaselo a quien…», «comenta antes de mirar», o un segundo
   caso sin resolver cuya respuesta va en el texto de la publicación (Mario no tiene que contestar comentarios).
7. **No reciclar el contenido de un vídeo ya aprobado** (026, 027, 025): mismo formato sí, mismo truco no. Alternar
   temas: IVA, cobros, gastos, facturas y también agentes/MCP/API, estos con el formato sin voz (A1-A4).
8. **Voz para ElevenLabs con números escritos como se dicen** («ochocientos veintiséis con cuarenta y cinco»), frases
   cortas y una idea por línea, para que cada línea sea un subtítulo.
