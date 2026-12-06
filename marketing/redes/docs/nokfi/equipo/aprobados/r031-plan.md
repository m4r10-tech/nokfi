# r031 · Plan · A10 «API en 30 segundos · 1/3, 2/3, 3/3» (sin voz, serie cerrada)

- **Modelo nuevo: A10 · Serie cerrada** (familia A, sin voz, `a1.mjs` + `a1-piezas.js`). **Tres vídeos cortos que se
  montan y se entregan juntos**, numerados «1/3», «2/3», «3/3»: la serie está cerrada desde el principio y **Mario no se
  compromete a nada** (ni «mañana», ni «parte 4»). Los sube cuando quiera, en cualquier orden.
- **Público:** quien conecta su facturación a n8n, Make o un agente. Cada vídeo deja **una regla que vale con cualquier
  API**; Nokfi solo como prueba de 2,4 s.
- **Estructura fija de cada capítulo (16,0 s, 20 tiempos de 0,8 s):** gancho de público (0-1,6) → queja (1,6-5,6) →
  regla con esquema animado (5,6-11,2) → Nokfi (11,2-13,6, ≈ 70-85 %) → recompensa visible (13,6-16,0).
- **Cabecera fija** (y 290-340, mono, azul `#5AA2FF`): «API EN 30 SEGUNDOS · 1/3» (2/3, 3/3).
- **Rótulo fijo** abajo (y≈1530, 30 px): «Claves de prueba en todos los planes · reales en Pro y Max».
- **Temas pendientes** que cubre: avisos automáticos (webhooks) y pruebas sin riesgo (`nk_test_`), más la idempotencia.

## Guion común (0-1,6 s, igual en los tres)

Título (440-600): «Si conectas tus facturas a una automatización» / «esto es para ti». Entra el núcleo del A1 pequeño.
Golpe en el 0,8.

## Capítulo 1/3 · «Que te avisen»

| t (s) | Título (exacto) | Escena (640-1460) | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Mi flujo pregunta cada minuto si han pagado» | Esquema: caja «Tu flujo» y caja «API»; flechas que salen cada 0,4 s «¿Pagado? No.»; contador abajo a la derecha que sube hasta «1.440 preguntas al día» | tic por flecha |
| 5,6-11,2 | «No preguntes cada minuto:» / «que te avisen» | Las flechas paran; una sola flecha en sentido contrario, de «API» a «Tu flujo», con la etiqueta «Pagada ✓ (webhook)»; luego otra «Plazo en 7 días» | zas + brillo |
| 11,2-13,6 | «En Nokfi: webhooks firmados» | Escena `ventana` con la grabación `webhooks` (Desarrolladores → Webhooks, lista de eventos); `lupa` sobre `invoice.paid` y `fiscal.deadline` | zas |
| 13,6-16,0 | «0 preguntas inútiles» | Contador que cae de 1.440 a 0; logo pequeño | cierre |

## Capítulo 2/3 · «La misma clave al reintentar»

| t (s) | Título (exacto) | Escena | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Se cortó la conexión y la factura salió dos veces» | «Tu flujo» manda la factura; la línea se corta (chispa); reintenta; a la derecha caen **dos** facturas iguales «F-0042» | golpe |
| 5,6-11,2 | «Al reintentar, manda la misma Idempotency-Key» | Se repite: los dos envíos llevan la misma etiqueta `Idempotency-Key: 7f3a…`; la segunda flecha vuelve con «la misma respuesta» y cae **una** factura | zas + brillo |
| 11,2-13,6 | «Nokfi la pide al emitir» | Escena `ventana` con la grabación `idem` (Playground, «Emitir factura», modo prueba, pestaña curl con `-H "Idempotency-Key: $(uuidgen)"`); `lupa` sobre esa línea | zas |
| 13,6-16,0 | «1 factura, no 2» | La factura repetida se desvanece; logo | cierre |

## Capítulo 3/3 · «Prueba con datos inventados»

| t (s) | Título (exacto) | Escena | Sonido |
|---|---|---|---|
| 1,6-5,6 | «Me da miedo probar con mis datos reales» | Esquema: «Tu flujo» → «Tus cuentas reales» con un aviso gris «¿Y si lo rompo?» | grave |
| 5,6-11,2 | «Prueba primero con datos inventados» | La flecha se desvía a una caja «Negocio de ejemplo»; «Tus cuentas reales» queda intacta con un candado | zas |
| 11,2-13,6 | «En Nokfi: claves nk_test_» | Escena `ventana` con la grabación `claves` (ya existe); `lupa` sobre el prefijo `nk_test_` (clave enmascarada) | zas |
| 13,6-16,0 | «0 datos reales tocados» | Candado que brilla; logo | cierre |

## Grabaciones de la app (2,4 s cada una)

- `claves`: **ya grabada** en `salida/video/_biblio-hd/a1/claves.mp4` (marcas `a`, `b`).
- `webhooks` (nueva, biblio `a1`, tema oscuro): réplica local, cuenta de demo, crear en modo prueba un webhook a una URL
  de ejemplo (`https://example.com/nokfi`) suscrito a `invoice.paid` y `fiscal.deadline`; grabar Desarrolladores →
  Webhooks con el endpoint y sus eventos. Secreto oculto.
- `idem` (nueva): Playground, operación «Emitir factura» (solo modo prueba), pestaña de código curl donde se ve la
  cabecera `Idempotency-Key` (`frontend/src/utils/devSnippets.js:53`). Clave enmascarada.

## Piezas

- **Escena nueva `esquema` (a1-piezas.js):** cajas, flechas que viajan y etiquetas (se pueden reutilizar `nodo()` y
  `linea()` de `a1-pagina.html`): `{ tipo: "esquema", ini, fin, titulo, cajas: [...], flechas: [{ de, a, en, txt, cada? }], contador?: { desde, hasta, txt }, caen?: [...] }`.
- `ventana`, `lupa`, `final`.
- Un solo guion por capítulo: `a10-api-1.json`, `a10-api-2.json`, `a10-api-3.json`. Montar **uno cada vez**.
- Música: Bit Shift para los tres (la serie se reconoce por el sonido). Entregar también `video-sin-musica.mp4` de cada uno.

## Comprobaciones

- Webhooks firmados con HMAC, con reintentos; eventos `invoice.paid` y `fiscal.deadline` (7 y 1 días antes):
  `docs/api.md:697-705`; panel `frontend/src/pages/dev/DevWebhooks.jsx`.
- Idempotencia: `docs/api.md:668-679` (misma clave y mismo cuerpo → misma respuesta con `Idempotent-Replayed: true`, sin
  ejecutar otra vez; obligatoria en `invoices` y `rectify`); Playground «Emitir factura» solo en prueba
  (`backend/routes/dev.js:164`).
- `nk_test_`: negocio de ejemplo, no toca nada real (`docs/api.md:651-667`); claves reales en Pro y Max, de prueba en
  todos (`docs/api.md`, §10).
- 1.440 = 60 × 24 (una pregunta por minuto durante un día): cuenta, no dato de Nokfi.
- No se promete que cualquier herramienta se conecte; n8n y Make solo se nombran en el texto de la publicación.

## Texto de la publicación (propuestas)

1. «API en 30 segundos · 1/3. No preguntes cada minuto si te han pagado: que te avisen (webhooks). #api #automatizacion #n8n #make #nokfi»
2. «API en 30 segundos · 2/3. Si se corta la conexión, reintenta con la misma Idempotency-Key: una factura, no dos. #api #automatizacion #desarrolladores #nokfi»
3. «API en 30 segundos · 3/3. Prueba primero con datos inventados: claves de prueba antes que las reales. #api #automatizacion #ia #nokfi»

Sin voz (modelo A): no lleva texto para ElevenLabs.
