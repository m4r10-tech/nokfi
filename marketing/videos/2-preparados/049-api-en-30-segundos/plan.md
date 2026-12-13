# 049-api-en-30-segundos · plan

Código de la investigación: `r031`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r031 · Serie con número de capítulo («lo que necesitas saber · Parte N»): la API en 30 s, con voz o sin ella

### Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/mUrJ98CELsc | Remnantov | 3,1 M («Part 2») | 2024-05-06 | 57 s |
| https://www.youtube.com/shorts/Npv7gJgT_M4 | Remnantov | 1,1 M («Part 3») | no comprobada | no comprobada |

- Título: «War Thunder Tips You NEED to Know | Part 2». Se vio la hoja de imágenes pública (1 fotograma por segundo), sin
  sonido. Es **todo grabación de pantalla del juego**, sin caras (salvo un clip de 2 s de una película al principio,
  que no se copia). Música: Vivaldi, «Invierno» (dominio público; la grabación puede no serlo). Subtítulo verde
  palabra a palabra: lleva **voz** (supuesto por el subtítulo).
- Es una **serie**: las partes 2 y 3 superan el millón cada una.

### Mecánica segundo a segundo (Part 2)
| s | Qué pasa |
|---|---|
| 0-3 | Gancho con queja: «Does War Thunder feel unfair?» sobre un golpe «HIT» con un círculo rojo. |
| 3-8 | Público concreto: «If you're grinding Silver Lions or trying to get a new vehicle, these tips are for you». Contador de moneda del juego (1.518.002) en la esquina. |
| 8-10 | Rótulo **«tip No. 1»** sobre el menú del juego. |
| 10-30 | El truco, grabado en el juego, con el subtítulo; termina con la recompensa en pantalla («Enemy Kill Assist +10»). |
| 30-57 | «tip No. 2», «tip No. 3»… con el mismo ritmo. |

Patrón: **queja → «esto es para ti si…» → tip No. N con prueba en pantalla → recompensa visible**. Siempre el mismo
título con «Part N» para que el espectador busque las demás.

### Por qué engancha
- **Serie:** «Part 2» hace pensar que hay una 1 y una 3: se ven las otras (más vídeos vistos por persona).
- El gancho nombra a **quién va dirigido**: el que no se siente aludido se va, el que sí se queda hasta el final.
- Cada truco termina en una **recompensa que se ve** (el «+10»).

### Voz
El original, con voz. **Se puede sin voz** al estilo del A1: cada capítulo es corto y la prueba es la pantalla.

### Cómo se aplicaría a Nokfi
**Problema (para quien conecta su facturación a n8n, Make o un agente):** errores típicos de integración que cuestan
dinero o tiempo. Cada capítulo deja **una regla de una línea** que vale con cualquier API.

Título fijo: **«API en 30 segundos · Capítulo N»**. Gancho de público: «Si conectas tus facturas a una automatización,
esto es para ti.»

| Capítulo | Queja (gancho) | Regla de una línea | Prueba en Nokfi (2 s) |
|---|---|---|---|
| 1 | «Mi flujo pregunta cada minuto si han pagado» | «No preguntes cada minuto: que te avisen.» (webhook) | Evento `invoice.paid` o `fiscal.deadline` (7 y 1 días antes) llegando firmado (`docs/api.md` §12) |
| 2 | «Se cortó la conexión y emití la factura dos veces» | «Manda siempre la misma `Idempotency-Key` al reintentar.» | Segundo envío con la misma clave → la misma factura y `Idempotent-Replayed: true`; en `invoices` es obligatoria (`docs/api.md`, §11) |
| 3 | «Me da miedo probar con mis datos reales» | «Prueba primero con datos inventados.» | Clave `nk_test_`: negocio de ejemplo, no toca nada real (`docs/api.md` §13 bis) |

- Recompensa visible al final de cada capítulo, como el «+10» del original: «0 consultas inútiles», «1 factura, no 2»,
  «0 datos reales tocados».
- Cierre: «Capítulo 2, mañana.» (solo si de verdad se publica la serie seguida).
- Planes: claves reales en Pro y Max; de prueba en todos.

### Riesgos
- La serie exige constancia: r015 se descartó en parte por eso. Proponer **3 capítulos montados de una vez** y
  publicarlos seguidos.
- No es la app a pantalla completa (lección I9): cada capítulo es un esquema animado y la prueba de 2 s va en un marco.
- Música: Vivaldi es de dominio público, pero las grabaciones no siempre; solo con licencia (ver `licencias.md`).

## 2 · Preparación (plan de edición aprobado)

## r031 · Plan · A10 «API en 30 segundos · 1/3, 2/3, 3/3» (sin voz, serie cerrada)

- **Modelo nuevo: A10 · Serie cerrada** (familia A, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). **Tres vídeos cortos que se
  montan y se entregan juntos**, numerados «1/3», «2/3», «3/3»: la serie está cerrada desde el principio y **Mario no se
  compromete a nada** (ni «mañana», ni «parte 4»). Los sube cuando quiera, en cualquier orden.
- **Público:** quien conecta su facturación a n8n, Make o un agente. Cada vídeo deja **una regla que vale con cualquier
  API**; Nokfi solo como prueba de 2,4 s.
- **Estructura fija de cada capítulo (16,0 s, 20 tiempos de 0,8 s):** gancho de público (0-1,6) → queja (1,6-5,6) →
  regla con esquema animado (5,6-11,2) → Nokfi (11,2-13,6, ≈ 70-85 %) → recompensa visible (13,6-16,0).
- **Cabecera fija** (y 290-340, mono, azul `#5AA2FF`): «API EN 30 SEGUNDOS · 1/3» (2/3, 3/3).
- **Rótulo fijo** abajo (y≈1530, 30 px): «Claves de prueba en todos los planes · reales en Pro y Max».
- **Temas pendientes** que cubre: avisos automáticos (webhooks) y pruebas sin riesgo (`nk_test_`), más la idempotencia.

### Guion común (0-1,6 s, igual en los tres)

Título (440-600): «Si conectas tus facturas a una automatización» / «esto es para ti». Entra el núcleo del A1 pequeño.
Golpe en el 0,8.

### Capítulo 1/3 · «Que te avisen»

| t (s) | Título (exacto) | Escena (640-1460) | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Mi flujo pregunta cada minuto si han pagado» | Esquema: caja «Tu flujo» y caja «API»; flechas que salen cada 0,4 s «¿Pagado? No.»; contador abajo a la derecha que sube hasta «1.440 preguntas al día» | tic por flecha |
| 5,6-11,2 | «No preguntes cada minuto:» / «que te avisen» | Las flechas paran; una sola flecha en sentido contrario, de «API» a «Tu flujo», con la etiqueta «Pagada ✓ (webhook)»; luego otra «Plazo en 7 días» | zas + brillo |
| 11,2-13,6 | «En Nokfi: webhooks firmados» | Escena `ventana` con la grabación `webhooks` (Desarrolladores → Webhooks, lista de eventos); `lupa` sobre `invoice.paid` y `fiscal.deadline` | zas |
| 13,6-16,0 | «0 preguntas inútiles» | Contador que cae de 1.440 a 0; logo pequeño | cierre |

### Capítulo 2/3 · «La misma clave al reintentar»

| t (s) | Título (exacto) | Escena | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Se cortó la conexión y la factura salió dos veces» | «Tu flujo» manda la factura; la línea se corta (chispa); reintenta; a la derecha caen **dos** facturas iguales «F-0042» | golpe |
| 5,6-11,2 | «Al reintentar, manda la misma Idempotency-Key» | Se repite: los dos envíos llevan la misma etiqueta `Idempotency-Key: 7f3a…`; la segunda flecha vuelve con «la misma respuesta» y cae **una** factura | zas + brillo |
| 11,2-13,6 | «Nokfi la pide al emitir» | Escena `ventana` con la grabación `idem` (Playground, «Emitir factura», modo prueba, pestaña curl con `-H "Idempotency-Key: $(uuidgen)"`); `lupa` sobre esa línea | zas |
| 13,6-16,0 | «1 factura, no 2» | La factura repetida se desvanece; logo | cierre |

### Capítulo 3/3 · «Prueba con datos inventados»

| t (s) | Título (exacto) | Escena | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Me da miedo probar con mis datos reales» | Esquema: «Tu flujo» → «Tus cuentas reales» con un aviso gris «¿Y si lo rompo?» | grave |
| 5,6-11,2 | «Prueba primero con datos inventados» | La flecha se desvía a una caja «Negocio de ejemplo»; «Tus cuentas reales» queda intacta con un candado | zas |
| 11,2-13,6 | «En Nokfi: claves nk_test_» | Escena `ventana` con la grabación `claves` (ya existe); `lupa` sobre el prefijo `nk_test_` (clave enmascarada) | zas |
| 13,6-16,0 | «0 datos reales tocados» | Candado que brilla; logo | cierre |

### Grabaciones de la app (2,4 s cada una)

- `claves`: **ya grabada** en `biblioteca/grabaciones/desarrolladores/claves.mp4` (marcas `a`, `b`).
- `webhooks` (nueva, biblio `a1`, tema oscuro): réplica local, cuenta de demo, crear en modo prueba un webhook a una URL
  de ejemplo (`https://example.com/nokfi`) suscrito a `invoice.paid` y `fiscal.deadline`; grabar Desarrolladores →
  Webhooks con el endpoint y sus eventos. Secreto oculto.
- `idem` (nueva): Playground, operación «Emitir factura» (solo modo prueba), pestaña de código curl donde se ve la
  cabecera `Idempotency-Key` (`frontend/src/utils/devSnippets.js:53`). Clave enmascarada.

### Piezas

- **Escena nueva `esquema` (piezas/sin-voz/v1.js):** cajas, flechas que viajan y etiquetas (se pueden reutilizar `nodo()` y
  `linea()` de `piezas/sin-voz/pagina.html`): `{ tipo: "esquema", ini, fin, titulo, cajas: [...], flechas: [{ de, a, en, txt, cada? }], contador?: { desde, hasta, txt }, caen?: [...] }`.
- `ventana`, `lupa`, `final`.
- Un solo guion por capítulo: `a10-api-1.json`, `a10-api-2.json`, `a10-api-3.json`. Montar **uno cada vez**.
- Música: Bit Shift para los tres (la serie se reconoce por el sonido). Entregar también `video-sin-musica.mp4` de cada uno.

### Comprobaciones

- Webhooks firmados con HMAC, con reintentos; eventos `invoice.paid` y `fiscal.deadline` (7 y 1 días antes):
  `docs/api.md:697-705`; panel `frontend/src/pages/dev/DevWebhooks.jsx`.
- Idempotencia: `docs/api.md:668-679` (misma clave y mismo cuerpo → misma respuesta con `Idempotent-Replayed: true`, sin
  ejecutar otra vez; obligatoria en `invoices` y `rectify`); Playground «Emitir factura» solo en prueba
  (`backend/routes/dev.js:164`).
- `nk_test_`: negocio de ejemplo, no toca nada real (`docs/api.md:651-667`); claves reales en Pro y Max, de prueba en
  todos (`docs/api.md`, §10).
- 1.440 = 60 × 24 (una pregunta por minuto durante un día): cuenta, no dato de Nokfi.
- No se promete que cualquier herramienta se conecte; n8n y Make solo se nombran en el texto de la publicación.

### Texto de la publicación (propuestas)

1. «API en 30 segundos · 1/3. No preguntes cada minuto si te han pagado: que te avisen (webhooks). #api #automatizacion #n8n #make #nokfi»
2. «API en 30 segundos · 2/3. Si se corta la conexión, reintenta con la misma Idempotency-Key: una factura, no dos. #api #automatizacion #desarrolladores #nokfi»
3. «API en 30 segundos · 3/3. Prueba primero con datos inventados: claves de prueba antes que las reales. #api #automatizacion #ia #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
