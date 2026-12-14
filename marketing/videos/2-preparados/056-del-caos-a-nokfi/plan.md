# p1 · Del caos a Nokfi (método 3: idea → prompt del repositorio → a medida)

**Idea de Mario (2026-12-13):** un autónomo muy agobiado, enterrado en facturas y papeles; aparecen muñequitos de
agentes de IA (Claude, ChatGPT, Grok y «Muse») y le ayudan a automatizar el negocio con Nokfi. Muy visual, como una
película. Sin voz; música apropiada.

## 1 · Investigación

**Prompts de partida** (repositorio awesome-opus5-5-videos, copia en `biblioteca/referencias/prompts/`; elegidos por Mario):
- `daniel-haida-636937` (película de producto de Taxtello, app de contabilidad): arco **CAOS → CONTROL → CLARIDAD →
  MARCA**; «una toma, una idea»; transiciones de objeto (un recibo se convierte en un apunte); la app es la heroína;
  movimiento que se solapa; nada de efectos «porque quedan bien»; que funcione sin sonido.
- `astrothewizard-618782` (explicativo «storybook»): personajes con personalidad, gags visuales, datos reales.

**Lo que es verdad en Nokfi (lo único que se cuenta):** servidor MCP con OAuth para agentes (Claude y otros clientes MCP;
`docs/api.md` §13 ter), facturas con VERI*FACTU, cobros con «Reclamar automáticamente las facturas vencidas», 303 y
130 estimados, calendario de plazos con aviso por email, libro de facturas. **No probado aún en clientes reales de
Claude ni ChatGPT** (`docs/api.md`): en pantalla, nada de «probado con», «oficial» ni «partner».

**Marcas:** Mario eligió mascotas y logos de los agentes (2026-12-13), avisado del riesgo de marca. Se dibujan aquí,
evocando cada marca (colores y símbolo), sin pegar arte oficial; pie fijo «Marcas de sus dueños · sin afiliación».
«Muse» es el de Meta (Mario, 2026-12-13): azul de Meta y símbolo de infinito.

## 2 · Preparación (brief)

**Formato:** 1080×1920, 30 fps, ~26 s, sin voz, se entiende sin sonido. Zona segura de TikTok.

**Idea formal:** **el montón**. Todo el caos es UN montón de papeles que crece al pulso; los agentes lo deshacen
papel a papel y cada papel, al tocar la app, se convierte en su elemento real de Nokfi (factura → registro VERI*FACTU,
recibo vencido → «Reclamar automáticamente», «IVA» → modelo 303…). Nada se funde: los objetos se transforman.

**Prohibido:** fundidos a negro largos, partículas por adorno, brillos en la interfaz, rebotes exagerados, planos
quietos de más de 1 s, texto encima de texto, más de un titular a la vez, letra pequeña ilegible, plantillas.

**Estructura por pulsos** (120 BPM, el mismo de la música):

| Tramo | Qué pasa | Texto (uno a la vez, palabra clave grande) |
|---|---|---|
| 0-1,5 s | El autónomo (mascota M1) en su mesa con el portátil; cae el primer papel en el fotograma 0 | **«Lunes, 9:00.»** |
| 1,5-7 s | En cada pulso cae un papel más (facturas, «VENCIDA», «Modelo 303», «IVA», recibos, avisos «Te debe 1.210 €», hojas de calendario); la cámara se acerca; sudor; al final el montón le tapa | **«47 facturas.»** → **«3 plazos.»** → **«0 tiempo.»** |
| 7-8 s | Silencio y casi negro: el montón en sombra, quieto | — |
| 8-11 s | Se encienden cuatro luces de colores en la oscuridad: los agentes (Claude, ChatGPT, Grok, Muse) aterrizan uno por pulso, cada uno con su gesto | **«Llegan refuerzos.»** |
| 11-20 s | Cada agente coge papeles y los lanza a la ventana de Nokfi; al entrar, el papel se convierte en su recorte real de la app, con un hilo de luz «MCP» del agente a Nokfi | **«Facturas: hechas.»** → **«Cobros: reclamados.»** → **«Impuestos: calculados.»** → **«Plazos: avisados.»** |
| 20-23 s | Mesa vacía; el autónomo respira, café; los agentes chocan las manos | **«Tú, a lo tuyo.»** |
| 23-26 s | Marca Nokfi | «Conecta tu agente de IA a Nokfi» · «Pruébalo 14 días gratis» · nokfi.app · pie «Marcas de sus dueños · sin afiliación» |

**Movimiento:** muelles con sobrepaso mínimo (`NK.muelles`), cámara con inercia, sacudida corta en cada papel que cae
durante el caos, desenfoque de movimiento (acabado «pro»). La app, siempre grande y recortada por sus cajas reales
(`biblioteca/grabaciones/anuncio/`).

**Sonido** (banco): papel cayendo (`papel/…`) en cada pulso del caos, golpe grave al taparle, silencio total en 7-8 s,
«encendido» por agente, whoosh por papel lanzado, clic/éxito al convertirse, golpe final con la marca. Música: **Ramp It Up**
(Mixkit, sin Content ID; `MUSICA.md` c1) desde su segundo 8,1: tensión fina sin graves durante el caos, el silencio
corta su subida y su golpe con bajo cae en 8,0 s, cuando llegan los agentes; luego el ritmo a 120 BPM hasta la marca.
Mezcla sin ducking (con tantos efectos seguidos, la música subía y bajaba): música fija a 0,22, picos de los efectos
limitados antes de mezclar (`"techoSfx": -9`) y limitador final a 0,75 para quedar en −14 LUFS y pico ≤ −1 dBTP.

## 3 · Montaje

(pendiente)
