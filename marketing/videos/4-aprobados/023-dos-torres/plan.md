# 023-dos-torres · plan

Código de la investigación: `r006`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## «POV» con metáfora visual: dos torres

- **Enlace:** `youtube.com/shorts/rxV-41MMmsM`, «You don't need to be perfect — just be consistent», The Mind Power. **12.398.211 visualizaciones**, **2025-10-27**, 15 s, canal de **9,3 k** (2026-12-05). Solo vista la miniatura. Probablemente animación de otro autor resubida: solo la mecánica.
- **Mecánica:**
  - Arriba, franja blanca fija con el «POV» en negro. Debajo, fondo azul marino, el título «SUCCESS» y dos muñecos azules sin rasgos, «Perfectionism» y «Consistency».
  - 0-2 s: los dos apilan bloques de cristal azul.
  - Desarrollo (supuesto): uno pule cada bloque y apila pocos; el otro apila rápido y torcido, y su torre crece más.
  - Final (supuesto): la torre torcida llega a «SUCCESS». 15 s, bucle.
- **Por qué engancha:** idea que todos reconocen, imagen que se entiende sin sonido en 3 s; la franja hace de titular y la frase se comparte.
- **Aplicación a Nokfi:** colores casi idénticos. Tema 1: «POV: apuntar cada factura el día que la haces» («Todo en junio» con montaña que se derrumba frente a «Cada día un minuto» que llega a «303 presentado»). Tema 2: «A mano» frente a «Con tu agente», con un núcleo luminoso que pasa bloques y cada bloque pide permiso (función real). Al final, 2-3 s de la app en tarjeta.
- **Riesgos:** se parece a D2 en la comparación (aquí es metáfora animada); muñecos dibujados, no personas; la franja cumple la regla de subtítulos.

## 2 · Preparación (plan de edición aprobado)

## r006 · Plan · V2 «POV: dos torres» (con voz)

- **Modelo:** V2 · Dos torres (nuevo). Una metáfora que se entiende sin sonido en 3 s: dos construcciones de bloques
  de cristal crecen a la vez, una deprisa y torcida, otra revisando cada bloque. Franja blanca fija con el «POV» como
  titular. Se diferencia de M5 (pilas de billetes en una mesa, cifras) en que no hay dinero ni cifras: son **acciones**
  apiladas, y de D2 en que es una metáfora animada, no una tarea repetida.
- **Tema:** permisos de los agentes (tema pendiente «Que la IA te pida permiso antes de actuar»): `check_action` antes
  de pagar y el permiso del dueño en Desarrolladores → Agentes.
- **Gancho (0-2 s):** franja «POV: tu agente de IA lleva tus cuentas» y las dos torres empezando a la vez.
- **Duración:** unos 26 s de voz + 2 s de cierre.
- **Música:** `chill-lofi-theme.mp3` a 10 % (contraste con los A1), voz a −15 LUFS.
- Sin personajes: cada constructor es un **núcleo luminoso** (anillos, sin cara, como el `orbe` del A1), con una
  etiqueta debajo: «Sin revisar» (izquierda) y «Con Nokfi» (derecha). No se nombra ningún producto ajeno.

### Composición fija (1080 × 1920)

- y 290-420: subtítulos v3 (cajas oscuras).
- y 440-600: **franja blanca** a todo el ancho, texto negro `#0B1A33` 64 px: «POV: tu agente de IA lleva tus cuentas».
  Hace de título durante todo el vídeo (no hay `ficha` aparte).
- y 600-1500: fondo marino (`fondo` marino, `patron: "luces"`); suelo gris azulado en y 1420. Torre izquierda centrada
  en x 300, derecha en x 780; columna de 360 px de ancho cada una, **separadas 120 px** (no se tocan nunca, tampoco al
  caer). Rótulo de cada bloque dentro del bloque (nunca encima de otro).
- y 1500-1600: etiquetas «Sin revisar» / «Con Nokfi» bajo cada núcleo.

### Guion escena a escena (anclado a las frases de la voz)

| Frase | Qué se ve y cómo se mueve | Sonido |
|---|---|---|
| 1 | Los dos núcleos aparecen en el suelo; sobre cada uno, el primer bloque cae con rebote. Los bloques son cristal azul `#2F7FE0` translúcido con borde claro y reflejo; cada uno lleva una acción en 30 px: «Gasto 48 €», «Factura emitida», «Cobro anotado»… | un «toc» por bloque |
| 2 | Izquierda: bloques cada 0,3 s, sin parar, cada vez más torcidos (±4° acumulados). Derecha: cada bloque pasa antes por un anillo de luz a media altura (el escáner, rotulado `check_action`) y luego se coloca recto. La izquierda ya va el doble de alta. | «toc» rápido izquierda, «blip» derecha |
| 3 | Izquierda: entra un bloque «Pago 605 € · A-3» **por segunda vez** (el mismo texto que uno de abajo, que se ilumina). Cruje: grietas blancas y la torre se inclina y cae hacia fuera de la pantalla por la izquierda (nunca sobre la otra torre). Temblor de cámara. | `impacto` grave + derrumbe |
| 4 | Derecha, plano más cerca (zoom 1 → 1,25 hacia la torre derecha): el núcleo vuelve a subir bloques por el escáner. | «blip» |
| 5 | Llega el mismo «Pago 605 € · A-3»; el escáner se pone azul oscuro y sale a un lado una tarjeta: `block` · «Esta factura ya consta como pagada.» El bloque se aparta, no se apila. | `impacto` seco |
| 6 | Llega un bloque grande «Saldo de caja»; se para ante una puerta con candado («Permiso del dueño»). Al lado, tarjeta con marco y margen con la grabación `agentes`: el permiso pendiente y el botón «Aprobar» enmarcado (pieza `marco`); el clic abre la puerta y el bloque entra. | clic + `zas` |
| 7 | Plano de la puerta: en la tarjeta, el selector de niveles por área («Solo leer», «Preguntar», «Actuar hasta un importe») de la misma pantalla; se enmarca el importe máximo. | «tic» |
| 8 | Plano general: a la izquierda, el montón caído en el suelo; a la derecha, la torre recta, algo más baja que la que tenía la izquierda antes de caer, y sigue creciendo. | música sube |
| 9 | La franja cambia de texto con un barrido: «Tu agente propone. Tú decides.» | — |
| tras la voz | Cierre v3: marca, «nokfi.app», «Claves reales en Pro y Max». | cierre |

### Grabaciones de la app

- `agentes` (la misma del plan r002; grabar una vez): réplica local con `backend/scripts/demo-account.js`, nunca en
  producción. Crear una clave `nk_test_`, configurarla como agente en `/app/dev/agentes` (niveles por área; dejar un
  área en nivel 3 con un máximo, p. ej. 200 €, para que se vea el importe), llamar una vez a
  `POST /api/v1/agent/set_cash_balance` con esa clave para que quede un permiso pendiente. Grabar: la lista de
  pendientes con «Aprobar» (marca `a`), el clic (marca `b`) y bajar hasta el perfil del agente con los niveles (marca `c`).
- Tema oscuro, carpeta `biblioteca/grabaciones/<lote nuevo>/oscuro/` (lo que espera `con-voz.mjs:45`).

### Piezas de montaje (con-voz.mjs, `"piezas": "v3"`)

Existentes: `fondo`, `app`/`marco` (tarjeta y resaltado), `particulas`, subtítulos y cierre v3, temblor de cámara.
**Nuevas** (en `piezas/con-voz/v2.js`):

1. `franja`: banda blanca fija en y 440-600 con texto que puede cambiar con barrido (`cambios: [{ en, txt }]`).
2. `torre`: `{ x, bloques: [{ en, txt, torcido?, escaner?, rechaza?, puerta?, grande? }], cae: { en, lado } }`.
   Bloques en perspectiva sencilla (cara frontal, superior y lateral para que tengan volumen, como pide la regla 4),
   cristal azul con reflejo móvil, caída con rebote (`muelle`), derrumbe con giro y gravedad hacia fuera de pantalla.
   Se puede partir del cálculo isométrico de `PINTA.mesa` (`piezas/con-voz/v1.js:182-209`), cambiando billetes por bloques.
3. `escaner`: anillo de luz horizontal a media altura con rótulo `check_action`; se enciende al pasar cada bloque y se
   oscurece en el `block`, con su tarjeta lateral.
4. `puerta`: dos hojas con candado que se abren.
5. Núcleo: copiar `orbe()` de `piezas/sin-voz/pagina.html:143-161` como `PINTA.nucleo`.
- `con-voz.mjs --solapes` antes de montar; el derrumbe es lo que más riesgo tiene de pasar por encima de algo.

### Comprobaciones hechas en el código

- `check_action` avisa de un pago repetido: `block` `already_paid` (`backend/services/agents/check.js:62`) y
  `duplicate` (`check.js:69`). No ejecuta ni frena pagos (`check.js:3`; `docs/api.md` §13 bis, «Límites conocidos»):
  por eso la voz dice «Nokfi le avisa».
- Las herramientas que escriben piden permiso: nivel 2 por defecto = preguntar (`backend/services/agents/control.js:23-29`,
  `decide`), `owner_approval_required` en `control.js:77`.
- El saldo de caja pide permiso **siempre**: `control.js:58-59` y `backend/services/agents/write.js:109`
  (`alwaysAsk: true`); también en `docs/api.md` §13 bis.
- Nivel 3 = actuar solo hasta un importe por acción (`control.js:26-28`; `docs/api.md` «Niveles y permisos»).
- Pantalla y botón Aprobar: `frontend/src/App.jsx:141` (`/app/dev/agentes`), `frontend/src/pages/dev/DevAgents.jsx:86`;
  niveles por área: `DevAgents.jsx:114`.
- En modo prueba los permisos pedidos sí se guardan (`docs/api.md` §13 bis, «Con clave de prueba»), así que se puede
  grabar sin datos reales.
- Claves reales Pro y Max; `nk_test_` en todos: `docs/api.md` §10.

### Texto para ElevenLabs (lo graba Mario)

Una línea = una frase (el montador las numera en este orden).

```
Dos agentes de IA llevan las cuentas del mismo negocio.
El de la izquierda lo hace todo sin preguntar. Va rapidísimo.
Hasta que paga dos veces la misma factura.
El de la derecha consulta a Nokfi antes de cada paso.
Antes de pagar, Nokfi le avisa: esa factura ya está pagada.
Si quiere cambiar el saldo de caja, Nokfi te pide permiso a ti. Siempre.
Y tú decides hasta qué importe puede actuar solo.
Va más despacio. Pero no se cae.
Tu agente propone. Tú decides.
```

## 3 · Montaje (notas)

## V2 · «Dos torres» (r006) · montado 2026-12-05

- **Vídeo:** `videos/4-aprobados/023-dos-torres/entrega/video.mp4` (+ portada, texto, título que saca `con-voz.mjs`).
- **Guion:** `videos/4-aprobados/023-dos-torres/guion.json` (`con-voz.mjs`, `"piezas":"v3"`, biblio `agentes`).
- **Voz:** `video/voz/023-dos-torres.wav` sin tocar. **Música:** `1-chill-lofi` a 0,1.
- **Piezas nuevas** en `piezas/con-voz/v3.js`: `franja` (banda blanca del título «POV: tu agente de IA / lleva tus cuentas»,
  que cambia con barrido a «Tu agente propone. / Tú decides.») y `torres` (dos torres de bloques: la de la izquierda «Sin revisar»
  se agrieta y cae por un pago repetido; la de la derecha «Con Nokfi» pasa cada bloque por la puerta `check_action`, que
  muestra `block` para el pago repetido y «Permiso del dueño» con candado para el saldo de caja). Se usa también `rejilla3d`.
- **Grabación nueva:** `biblioteca/grabaciones/agentes/oscuro/agentes.mp4|json` (pantalla Agentes: «Esperan tu permiso» con un
  `set_cash_balance` pendiente que se aprueba, y la clave «Mi agente» con sus límites y «Máximo por acción: 200,00 €»).
  Clave de prueba enmascarada (`nk_test_kpc2…`).

### Comprobado
- Duración 34,2 s; −15,8 LUFS integrado; blackdetect sin negros.
- 19 fotogramas del vídeo final mirados y unas 30 fotos con `--foto`.
- Subtítulos contra la voz (Whisper), coinciden.
- `--solapes`: 10 avisos, todos FUERA durante el acercamiento a la torre derecha (10,1-14,6 s): el montón de la izquierda y las
  etiquetas quedan cortados a propósito por el zoom, y los bloques que caen salen por el borde.
- Recuadros: «Aprobar» de 21,9 a 22,3 s (antes de que la lista cambie a «No hay nada esperando tu permiso») y «Máximo por
  acción: 200,00 €» a 25,8 s.

### Cambios respecto al plan / dudas
1. La pantalla Agentes no existe en el worktree del grabador: grabé con el backend y el `dist` del worktree de la S19
   (copia del grabador en el scratchpad, no en el repo).
2. Al caer la torre izquierda (≈10,5-11,1 s) un bloque baja un instante por debajo de las etiquetas, fuera de la ventana.
3. Tarjeta de la app pequeña (480 px de ancho): el texto se lee justo; el recuadro ayuda a guiar la vista.
