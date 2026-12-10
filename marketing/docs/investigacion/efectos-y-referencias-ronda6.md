# Ronda 6 · Resumen del investigador (2026-12-08)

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
dibujos animados, formación B2B) y la que une A y B es r047 (fintech: «¿todavía a mano?» → «ahorra tiempo»).

## Tabla

| Fichero | Idea | Estilo visual | Voz | Referencia (visitas · fecha) |
|---|---|---|---|---|
| `r042-queja-que-escala-a-gritos.md` | Rant a cámara que va de menos a más, imita al «otro», corte seco | Cámara en mano, temblor, zoom por acercamiento | con voz | Tesco rant · 215 k · 2019 (persona real: solo mecánica) |
| `r043-lista-de-cifras-que-escala.md` | Lista de cifras que se restan hasta una pregunta en el aire | Subtítulo blanco en franja negra, plano fijo | con voz | Autónomo en Bilbao (El Mundo) · 23 k · 2025-12 (no viral en YT; solo estructura) |
| `r044-escalada-y-cortocircuito.md` | El personaje se adelanta a su rutina y se rompe en garabatos | Dibujo animado; línea que se enreda hasta tapar todo | con voz | Fragmento de serie · 1,7 M · 2017 (solo mecánica) |
| `r045-mascota-al-limite-bajo-el-foco.md` | Mascota quieta bajo un foco, acercamiento lento, a negro | 3D oscuro con foco cenital → (en Nokfi) se encienden las luces | con voz (susurro → grito) | Duolingo/surreal · 13,1 M · 2019 (violento: solo luz y ritmo) |
| `r046-suspense-b2b-con-desenlace.md` | Tema aburrido contado como thriller; cartelas a negro; título-solución | Cine: cartelas negras, planos cada vez más cortos | sin voz o con voz | Vídeo de seguridad laboral · 265 k · 2019 |
| `r047-todavia-a-mano-ui-motion.md` | «¿Todavía a mano?» escrito → flujo de 5 pasos → «ahorra tiempo» | **Motion de interfaz**, oscuro → claro, tarjetas 3D | sin voz | Zelios para iBanFirst (fintech) · 303 k · 2025-09 |
| `r048-metafora-plana-fondo-claro-encuesta.md` | Metáfora absurda (toda la compra en un producto) + encuesta Sí/Aún no | **Flat 2D sobre fondo claro** | sin voz | Al-Ameen Funds (app fintech) · 1,6 M · 2026-11 (probable pago) |
| `r049-dibujo-a-mano-contra-la-ia.md` | Monigote contra la IA; caja de prompt; primer plano gritando | **Monigote a mano en blanco** | sin voz o con voz | Nate Ziller · 5,4 M · 2025-04 (mitad generada: solo mecánica) |
| `r050-maqueta-3d-movil-fondo-claro.md` | El móvil gira, se despieza en capas con etiqueta | **Maqueta 3D sencilla, fondo claro** | sin voz | Portafolio motion · 240 k · 2023 |
| `r051-tipografico-que-se-apila.md` | Frase que se repite cambiando una palabra, corte a la solución | **Tipográfico grande sin rejilla** | sin voz | Spotify (no oficial) · 464 k · 2020 |
| `r052-pizarra-bocadillos-de-pensamiento.md` | Bocadillos que se llenan de dudas; diagonal antes/después | **Pizarra blanca, trazo que se dibuja** | sin voz o con voz | Portafolio whiteboard (seguros) · 255 k · 2012 |
| `r053-escribelo-y-aparece.md` | La frase escrita en el decorado se materializa alrededor | **Estudio blanco vacío** | sin voz | Squarespace · 18,1 M · 2026-10 (anuncio pagado) |
| `r054-cada-venta-enciende-el-mapa.md` | Cada evento = una línea de luz que vuela a un mapa | **Mapa de luz azul/blanco** (no rejilla) | sin voz | Shopify · 1,3 M · 2025-11 |

Referencia extra sin ficha (solo para el catálogo de tensión): `youtube.com/watch?v=YRy96fBGukw`, laSexta, «Gritos y máxima
tensión contra Chicote…», 407 k, 2020-12-03: cámara al hombro siguiendo por un pasillo, planos tapados por pilas de
cajas, subtítulos de lo que se grita. Personas reales: solo la mecánica.

Funciones de Nokfi usadas (comprobadas): emisión de facturas desde n8n (`integrations/n8n/README.md`: «Invoice every paid
order»; `Invoice › Issue` sin IA ni cuota; `Idempotency-Key` 30 días), Trigger de n8n (`NokfiTrigger.node.ts`:
`invoice.issued/paid/unpaid`, `fiscal.deadline`…), resumen mensual por email del día 1 sin IA
(`backend/services/monthlySummary.js`; `es.js` `monthlySummary`), fugas (`es.js` `leaks.*`: cargos duplicados, subidas
de precio, gastos recurrentes), chat con las cifras del libro (`backend/services/ai/chat.js`). **No usadas a propósito**
porque ya están muy contadas o descartadas: recordatorios de cobro (x031, r036), lectura de facturas (A3, r032, r041),
avisos de plazos por correo (x028).

---

## Guiones del dueño al límite (encargo A)

Personaje: el `palito` de M2 con un rasgo (delantal de tienda en G1, gafas en G2, gorra en G3) o la mascota de M1. Hacen
falta poses nuevas: **grita** (boca enorme, ojos desorbitados, vapor), **cortocircuito** (garabato encima) y **respira**
(hombros abajo). Voz: ElevenLabs con **etiquetas de audio** de Eleven v3 (p. ej. `[shouting]`, `[frustrated]`,
`[sighs]`, `[calm]`; comprobar el día de locutar qué etiquetas reconoce y probar dos tomas). Los números, escritos como se
dicen. Las horas perdidas se rotulan «ejemplo». Estructura: calma falsa 0-1 s → queja que escala (2 picos) → cortocircuito
→ **silencio 0,5 s** → regla con voz tranquila → Nokfi al 72-85 % → llamada social. 28-30 s.

### G1 · «¡CIENTO VEINTE PEDIDOS… Y CIENTO VEINTE FACTURAS!» (tienda online · n8n) — refs r042, r044, r046, r047, r051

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

### G2 · «¡DÍA UNO! ¡Y OTRA VEZ DOS HORAS CON EL EXCEL!» (cierre de mes · resumen mensual) — refs r043, r045, r052, r050

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2 s | Foco cenital, habitación negra, el palito con gafas ante una hoja de cálculo; calendario «1»; tic-tac; acercamiento lento | `[whispers]` «Día uno… otra vez…» |
| 2-5 s | Golpe: **se enciende un flash blanco**, zoom a la cara | `[shouting]` «¡DOS HORAS CON EL EXCEL PARA SABER SI HE GANADO DINERO!» |
| 5-11 s | Cinco bocadillos que se hinchan uno a uno con un golpe cada uno y le aplastan; contador «Horas al mes: 2… 12» (ejemplo) | `[frustrated]` «¿Cuánto he ganado? ¿Cuánto IVA llevo? ¿Quién me debe? ¿Qué pago fijo? ¿Llego a fin de mes?» |
| 11-12 s | Los bocadillos explotan → negro 0,5 s | `[shouting]` «¡¿CUÁNDO TRABAJO YO?!» |
| 12-14 s | Se encienden todas las luces: fondo blanco | `[sighs]` «Vale.» |
| 14-20 s | Rótulo: «Cierra el mes el día 1 con 5 cifras. Siempre las mismas.» Lista de 5 | `[calm]` «La regla: cierra el mes el día uno con cinco cifras, siempre las mismas: lo que ganaste, lo que apartas para Hacienda, lo que te deben, tu caja y el próximo plazo.» |
| 20-25 s (80 %) | Móvil que cae a las 07:00 con un sobre «Tu resumen del mes»; se despieza en las cinco capas (r050); tarjeta 2 s de Ajustes «Resumen mensual por email» | «Nokfi te las manda solas el día uno por correo. Sin IA: salen de tus facturas.» |
| 25-29 s | El palito con un café, los cinco bocadillos ahora con un check | «¿Tú cuánto tardas en cerrar el mes? Comenta.» |

Comprobado: `monthlySummary.js` (día 1, «la IA no interviene»: resultado del mes, impuestos del trimestre, cobros
pendientes, gastos recurrentes, caja y próximo plazo); opción en Ajustes (`es.js` `monthlySummary`). Comprobar en qué
planes está y grabar el correo real en la réplica (o dibujar la notificación sin cifras).

### G3 · «¡¿CUARENTA Y NUEVE NOVENTA… DOS VECES?!» (proveedores · fugas) — refs r042, r044, r048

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

## Efectos de tensión: catálogo (para el montador)

Colores Nokfi: los «flashes» son **blancos o azul eléctrico**, nunca fondos rojos; el rojo solo como detalle pequeño si el
revisor lo admite. Respetar el volumen (−14/−16 LUFS) y no tapar subtítulos (van en su franja, por encima de todo).

| # | Efecto | Qué hace | Duración | Sonido asociado | Visto en |
|---|---|---|---|---|---|
| T1 | Calma falsa | Plano quieto y voz baja antes del primer grito | 0,8-1,5 s | Ambiente casi en silencio, tic-tac | r042, r045 |
| T2 | Golpe de zoom (punch-in) | Escala 1 → 1,25 en 2-3 fotogramas hacia la cara | 0,1 s + 0,4 s de vuelta suave | Golpe grave (*thud*) o *whoosh* corto | r042, r049 |
| T3 | Temblor de cámara | Desplazamiento aleatorio ±12-20 px y ±1,5° que decae | 0,3-0,6 s | Retumbe grave | r042 |
| T4 | Flash blanco | Capa blanca al 80 % que se apaga | 2 fotogramas + 0,2 s de caída | Chasquido / golpe de platillo | — (catálogo) |
| T5 | Acercamiento lento | Escala +1-2 % por segundo, continuo | 5-15 s | Nota grave sostenida que sube | r045 |
| T6 | Foco cenital | Todo negro salvo un cono de luz sobre el personaje; al resolverse, se encienden todas las luces | toda la parte de queja; cambio en 0,3 s | *Clunk* de interruptor al encender | r045 |
| T7 | Contador que se dispara | Número que sube con golpes (1 → 120) acelerando | 1,5-3 s | *Tick* por número, cada vez más rápido | r043, G1 |
| T8 | Reloj acelerado | Agujas o «21:00 → 01:40» corriendo | 2-4 s | Tic-tac que se acelera | r046 |
| T9 | Bucle que acelera | Misma secuencia de iconos repetida 3-4 veces, cada vuelta un 30 % más rápida | 3-5 s | *Whoosh* por vuelta, tono que sube | r044, r051 |
| T10 | Cortocircuito (garabato) | Línea discontinua que se enreda hasta tapar la pantalla | 1-1,5 s | Garabato de rotulador + pitido agudo creciente | r044 |
| T11 | Corte a negro / silencio | Negro total y todo el sonido fuera | 0,4-0,6 s | Silencio absoluto (el contraste es el efecto) | r042, r044, r046 |
| T12 | Cartela a negro | Texto blanco sobre negro con una cifra («Factura 37 de 120») | 0,8-1,2 s | Golpe seco | r046 |
| T13 | Planos que se acortan | Cortes cada 1 s → 0,5 s → 0,25 s | 3-4 s | Pulso de música que acelera | r046 |
| T14 | Ojos que crecen / vapor | Pose del palito: ojos ×1,6, boca enorme, vapor saliendo | 0,5-1 s | Silbido de olla | r044, r049 |
| T15 | Bocadillos que aplastan | Bocadillos de pensamiento que se hinchan y empujan al personaje hacia abajo | 0,5 s cada uno | *Boing* grave por bocadillo | r052 |
| T16 | Objetos que llueven | Cajas, facturas o papeles que caen con rebote y se apilan | 1-3 s | Golpes de papel/cartón | G1, G3 |
| T17 | Grano / ruido de imagen | Grano fino sobre el negro (evita bandas al comprimir) | toda la parte oscura | Zumbido leve | r045 |
| T18 | Respiro y luz | Tras el negro: fondo claro, el personaje respira (hombros bajan) | 1-2 s | Suspiro (`[sighs]`) + acorde suave | G1-G3 |
| T19 | Pantalla partida en diagonal | Antes (agobio) / después (calma) separados por una línea que se dibuja | 2-4 s | Trazo de rotulador | r052 |
| T20 | Checks que se encienden | Lista de pasos que se marcan uno a uno al resolver | 0,3 s por check | *Ding* suave ascendente | r047 |

Reglas de uso: como mucho **dos picos** de grito por vídeo; cada pico combina T2 + T3 (+ T4 como mucho una vez); el giro
siempre es T10 → T11 → T18. En la parte de la solución no hay efectos de tensión: solo T20 y transiciones suaves.
