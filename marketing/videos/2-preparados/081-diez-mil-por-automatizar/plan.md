# 081 · Diez mil por automatizar

Método 3 (idea → prompt del repositorio → vídeo a medida). Estilo motion a medida, voz de Mario (ElevenLabs), español,
unos 28 s, con música bajita, subtítulos y grabaciones reales de la app.

**Idea de Mario:** a un autónomo pringao le viene una agencia de IA a cobrarle 10.000 € por una automatización y de
repente aparece Nokfi: agentes, IA, MCP y n8n. Breve y entretenido: no hace falta pagar 10.000 €, basta con conectar tus
agentes a Nokfi.

**Prompt de origen:** `howdevelop-733090` (HowDevelop, https://x.com/HowDevelop/status/2103840883812733090), el
lanzamiento en 15 s de una herramienta de IA con agentes y MCP. Se toma su regla principal: **cada transición
demuestra una función** en vez de cambiar un rótulo por otro, con textos breves, sonido pegado a cada corte y una
historia que se entiende sin sonido. Se adapta a 9:16, a la zona segura de TikTok, a los colores y la fuente de Nokfi
y a nuestras reglas. Su producto, su paleta y su cierre no se usan.

## Inputs (datos reales y de dónde salen)

| Dato | Fuente |
|---|---|
| Agentes de IA: «Decide qué pueden hacer tus agentes y mira todo lo que han hecho»; niveles por área (Cobros, Gastos, Facturas, Impuestos: «Solo lee», «Prepara y pregunta», «Actúa solo»), máximo por acción y permisos que se aprueban | grabación `agentes/oscuro/agentes` (cuenta de demo); `docs/api.md` §13 bis |
| 14 herramientas para el agente, sin IA ni créditos; **33 herramientas en el MCP** | `docs/api.md` §13 y §13 bis |
| Nombres de herramientas del MCP: `issue_invoice`, `extract_invoices`, `calculate_vat`, `estimate_model_130`, `fiscal_calendar`, `list_invoices` | `docs/api.md` §13 |
| Nodo de n8n (`n8n-nodes-nokfi`, en npm): emitir facturas, leerlas, impuestos y avisos de plazos. **No lleva las herramientas de agentes** | `integrations/n8n/README.md`, `docs/proyecto.md` §0 |
| Leer facturas con IA y que Nokfi compruebe totales, NIF, fechas y tipos de IVA (`totals_ok`, `nif_valid`…) | grabación `desarrolladores/extract` (Playground, modo prueba) |
| Factura emitida F2026-0003 | grabación `desarrolladores/factura-emitida` |
| Plan Pro: **20 €/mes**; las claves reales para los agentes, en Pro y Max | `docs/proyecto.md` («Tres tiers»), `docs/api.md` §13 bis |
| El presupuesto de 10.000 € de la agencia | **inventado** (es la historia): sin nombre de agencia; partidas 4.800 + 2.400 + 1.900 + 900 = 10.000 € + IVA |

No se nombra ningún cliente de IA (el MCP aún no se ha probado en clientes reales: `docs/api.md` §13 bis, límites).

## Dirección

**Idea formal: el presupuesto de la agencia, desmontado línea a línea.** Un folio blanco de presupuesto es el hilo de
todo el vídeo: cada partida se tacha en azul Nokfi y **se transforma** en la pantalla de Nokfi que ya lo hace; al final
el total de 10.000 € se tacha y cae «20 €/mes». Para el «envíaselo», el presupuesto gira de canto, vuelve hecho avión de
papel y sale volando.

**Prohibidos:**
- caras, manos (solo cursor), personas, robots, cerebros o «magia de IA»;
- otras marcas o logos: n8n sale solo como nombre del nodo de Nokfi; el texto de la app que nombra otras marcas no se
  enseña;
- pantallas falsas de la app: la app sale solo de grabaciones reales; MCP y n8n van como diagramas con el estilo de
  Nokfi y rotulados;
- decir que el nodo de n8n hace de agente, o dar más precios que el del plan Pro;
- neón, ciberpunk, morados de «IA», degradados arcoíris;
- tramos quietos de 0,4 s o más; textos en el tercio de abajo; dos textos grandes a la vez.

## Estructura por pulsos (125 BPM, un pulso cada 0,48 s; con voz, cada bloque empieza con su frase)

| # | Voz | Se ve | Texto en pantalla |
|---|---|---|---|
| 1 | Una agencia te pide diez mil euros por automatizar con IA. | Fotograma 0: el presupuesto entero, ya con **10.000 €** en rojo. Cada partida «pica» en rojo a su pulso, cae el sello «+ IVA» y el total late. | PRESUPUESTO · Automatización con IA · Agente de IA a medida 4.800 € · Conexión con tu negocio 2.400 € · Automatizaciones 1.900 € · Lectura de facturas con IA 900 € · **TOTAL 10.000 €** |
| 2 | Y tú, a punto de firmar. | Botón «Firmar y pagar»; el cursor se acerca despacio, latido y zoom. | Firmar y pagar |
| 3 | Para, que eso ya lo hace Nokfi. | Justo antes del clic, el icono de Nokfi cae como un sello sobre el botón: golpe, la cámara se sacude y entra la marca. | **¡PARA!** → nokfi |
| 4 | Tus agentes trabajan con tus facturas y tus impuestos. | La partida 1 se tacha y se abre en la pantalla real de Agentes de IA, con los niveles por área. | Agentes de IA · incluido |
| 5 | Y tú decides qué hacen solos. | «Esperan tu permiso: Mi agente · Actualizar el saldo de caja · 6.200 €»; el cursor pulsa **Aprobar**. | Tú decides |
| 6 | Tu agente se conecta por eme ce pe. | La partida 2 se tacha y se abre en un diagrama: tu agente → **MCP** → Nokfi, con los nombres de las herramientas. | MCP · 33 herramientas |
| 7 | Y tus automatizaciones, con el nodo de ene ocho ene. | La partida 3 se tacha: «Pedido pagado» → «Nokfi · Emitir factura» → la factura F2026-0003 real. | n8n · n8n-nodes-nokfi |
| 8 | La IA lee tus facturas y Nokfi comprueba cada cifra. | La partida 4 se tacha y se abre en el Playground: los `checks` en verde. | Lee la IA · comprueba Nokfi |
| 9 | ¿Diez mil euros? No: veinte al mes, en nokfi punto app. | El presupuesto entero: todo tachado. El total se tacha y cae **20 €/mes** (Nokfi Pro). | ~~10.000 €~~ → **20 €/mes** |
| 10 | Envíaselo a quien vaya a pagarle a una agencia. | El presupuesto se dobla en avión de papel y sale volando; queda la marca con nokfi.app. | nokfi.app |

Sin voz (versión con música), las frases caen en estos segundos (`marcas`): 0 · 3,36 · 4,8 · 7,2 · 10,08 · 12,48 ·
14,88 · 17,28 · 20,16 · 23,52; dura 27 s.

## Movimiento

- Muelles con sobrepaso mínimo; el contenido entra cuando su contenedor ya se mueve.
- Las partidas **se transforman**: la fila tachada crece hasta ser el recuadro de la app; nada se funde a negro.
- La cámara empuja despacio en cada plano y da un golpe de zoom en el sello (pulso 3) y en el «20 €/mes».
- Recortes de la app grandes (≥ 900 px de ancho), siempre con hueco (`NK.recorte`, margen ≥ 26) y el cursor encima.

## Sonido (mandan los efectos)

Cada evento con su efecto: hoja al entrar el presupuesto; un toque por partida; un sello para «+ IVA» y la caja
registradora cuando late el total; latido (`ambiente/latido-golpe-1`) y un riser corto mientras el cursor va a firmar; silencio de
0,15 s y golpe con sello en «¡PARA!»; boli al tachar cada partida y whoosh al abrirse la pantalla; clic y
`interfaz/correcto-2` al aprobar; `interfaz/exito-3` con los `checks`; monedas en «20 €/mes»; papel y giro cuando la hoja se
hace avión y whoosh del vuelo al final. Los efectos van con anclas de frase (`"5+0.4"`), así caen en su sitio con voz y sin ella.

**Música:** `friday-routine.mp3` (EDM house, 125 BPM, Mixkit, sin Content ID), de fondo y bajita, desde el segundo
10,5: su golpe (15,3 s) cae en «¡PARA!». No sale en los tres vídeos anteriores (078 bit-shift, 079 technology-synthpop,
080 lo-fi-04).

## La app (grabaciones reales, cuenta de demo)

- `agentes/oscuro/agentes`: cabecera «Agentes de IA» y la tarjeta «Esperan tu permiso» con el clic en Aprobar
  (marca `b`); «Tus agentes» con los niveles (5,3 s).
- `desarrolladores/extract`: los `checks` del Playground (8,6 s).
- `desarrolladores/factura-emitida`: la factura F2026-0003.

## Cierre

Avión de papel fuera de cuadro y la marca de Nokfi con la pastilla **nokfi.app**; distinto del cierre del 080.

## Voz

Texto en `textos-voz/081-diez-mil-por-automatizar/081-diez-mil-por-automatizar.txt` (una frase por línea). Con el audio:
`fabrica/voz/.venv/bin/python fabrica/voz/partir_audio.py 081` y montar con `--voz`. La versión con música se monta ya,
sin voz.

Con la voz de Mario (toma `081-diez-mil-por-automatizar.mp3`, 30,9 s) los golpes van a la palabra (`vz()` en la escena,
`"tVoz"` en el guion): las partidas pican en «Una agencia te pide», el total duele en «diez mil» y cae «+ IVA» en
«por»; «Automatizaciones» se tacha cuando se dice (la frase 7 va 0,5 s tarde, así el MCP no se cierra antes de
tiempo); los checks de Nokfi en «comprueba cada cifra»; «20 €/mes» en «veinte», el botón se hace nokfi.app en «nokfi»
y el clic en «punto app». Si se cambia de toma, volver a medir esos instantes.
