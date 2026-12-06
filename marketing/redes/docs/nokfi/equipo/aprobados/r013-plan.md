# r013 · Plan · A4 «Pausa y elige» (sin voz)

- **Modelo nuevo: A4 · Pausa y elige** (familia A1-A3, sin voz, `a1.mjs` + `a1-piezas.js`). Reto de pausar: en cada
  categoría las opciones cambian rápido; quien mira pausa y se queda con la que le toca. Las elecciones caen en una
  ficha de agente que se va rellenando. Nuevo frente a A1-A3: no se recorre nada ni se lee nada; **se elige con el
  dedo** y el vídeo termina con una pregunta y un consejo de seguridad usable aunque no se use Nokfi.
- **Tema:** permisos de los agentes de IA (tema pendiente «Que la IA te pida permiso antes de actuar»).
- **Problema / reto útil:** «¿Cuánto dejarías hacer solo a tu agente de IA con tu dinero?». El vídeo deja dos reglas
  prácticas: **pon un máximo por acción** y **empieza en «Prepara y pregunta»**.
- **Gancho (0-1,6 s):** «PAUSA EL VÍDEO» enorme y debajo «y monta tu agente de IA».
- **Duración:** 20,8 s (26 tiempos de 0,8 s a 75 BPM, como el A1). **Nokfi:** 16-18,4 s (≈ 77-88 %), ventana real
  de Desarrolladores → Agentes, 2,4 s.
- **Rótulo fijo** abajo (y≈1530): «Niveles reales de Nokfi · claves de prueba en todos los planes, reales en Pro y Max».

## Guion escena a escena (tema oscuro del A1, colores Nokfi)

Texto arriba: etiqueta mono en 290-420 (`// PASO 1/3`, azul `#5AA2FF`), título en 440-600 (blanco, 92 px). Ruleta
en 640-900. Ficha del agente en 1000-1450. Nada se toca.

| t (s) | Título (exacto) | Escena | Sonido |
|---|---|---|---|
| 0-1,6 | «PAUSA EL VÍDEO» / «y monta tu agente de IA» | Ficha vacía (tarjeta blanca 860 × 430, y 1000) con tres huecos: «Área», «Nivel», «Máximo por acción». Icono de pausa que late | golpe en el «drop» del 0,8 |
| 1,6-5,6 | «1 · ¿Qué área?» (`// PASO 1/3`) | Ruleta: «Cobros» · «Gastos» · «Facturas» · «Impuestos», cada opción 0,2 s, en una caja fija (sin parpadeo de pantalla completa) | tic por opción |
| 5,6-6,4 | igual | Se para en «Facturas»; la palabra vuela al hueco «Área» | zas |
| 6,4-10,4 | «2 · ¿Qué nivel?» (`// PASO 2/3`) | Ruleta: «Solo lee» · «Prepara y pregunta» · «Actúa solo» (0,25 s cada una) | tic |
| 10,4-11,2 | igual | Se para en «Actúa solo» → hueco «Nivel» | zas |
| 11,2-14,4 | «3 · ¿Máximo por acción?» (`// PASO 3/3`) | Ruleta: «50 €» · «200 €» · «1.000 €» · «Sin máximo» (0,2 s) | tic |
| 14,4-16 | «Sin máximo = siempre pregunta» | Se para en «Sin máximo»; bajo la ficha aparece la línea «Sin máximo: siempre pregunta» | impacto |
| 16-18,4 | «Así se ve en Nokfi» | Escena `ventana` del A1 con la grabación `agentes`: Desarrolladores → Agentes, la clave configurada con «Facturas: Actúa solo» y «Sin máximo: siempre pregunta»; `lupa` sobre esa línea | zas + impacto |
| 18,4-20,8 | «¿Qué te ha tocado? Coméntalo» / debajo, 48 px: «Consejo: empieza en "Prepara y pregunta" y pon un máximo por acción» | Ficha completa centrada; logo pequeño al final | cierre |

Nota: si se pausa en otra opción, todas las combinaciones son verdad en Nokfi (cada área tiene los tres niveles y el
máximo es opcional). El caso que se enseña al final está elegido para dejar la regla «sin máximo, siempre pregunta».

## Grabación de la app (una, 2,4 s)

- `agentes`: réplica local, cuenta de demo con una clave `nk_test_` configurada como agente («Mi agente»): Facturas en
  «Actúa solo», el resto en «Prepara y pregunta», máximo vacío. `/app/dev/agentes`, bajar a «Tus agentes» (marca `res`
  en la fila de la clave). Tema oscuro para que case con el A1.

## Piezas

- **Escena nueva `ruleta` (a1-piezas.js):** `{ tipo: "ruleta", ini, fin, paso: "1/3", titulo, opciones: [...], cada: 0.2, para: "Facturas", paraEn: 5.6, destino: "area" }`.
  Caja fija de 860 × 200 con borde azul `#2F7FE0`; el texto cambia con un desplazamiento vertical corto (no destello);
  cada opción visible ≥ 0,2 s (fotosensibilidad: nada de flashes, contraste constante). Al parar: rebote y vuelo de la
  palabra al hueco de la ficha.
- **Escena nueva `ficha` (a1-piezas.js):** tarjeta DOM con tres filas etiqueta/valor que se rellenan cuando llega cada
  palabra; línea de aviso opcional debajo. Puede reutilizar estilos de `tarjetas` del A3.
- `ventana` y `lupa` del A1, sin cambios.

## Comprobaciones en el código y la documentación

- Áreas: `backend/db/agents.js:19` (`collections, expenses, invoices, taxes`); textos `frontend/src/i18n/es.js:148-151`
  («Cobros», «Gastos», «Facturas», «Impuestos»).
- Niveles: `es.js:152-154` («Solo lee», «Prepara y pregunta», «Actúa solo»); nivel por defecto 2:
  `backend/db/agents.js:20`; tabla en `docs/api.md:830-834`.
- Máximo por acción y «sin máximo, siempre pregunta»: `es.js:144-145`, `es.js:179-180` («Sin máximo: siempre
  pregunta»), `frontend/src/pages/dev/DevAgents.jsx:103,111`; `docs/api.md:836-837` («El máximo es por acción, no por
  día… Sin máximo, el nivel 3 siempre pregunta»).
- Ruta: `frontend/src/App.jsx:141` (`dev/agentes`).
- Claves reales en Pro y Max, `nk_test_` en todos: `docs/api.md:635,757`.
- Ninguna cifra fiscal.

## Texto de la publicación (propuesta)

«Pausa el vídeo y monta tu agente de IA: área, nivel y máximo por acción. ¿Qué te ha tocado? Consejo: empieza en
"Prepara y pregunta" y pon siempre un máximo por acción. #ia #agentes #automatizacion #mcp»

Sin voz (modelo A1-A3): no lleva texto para ElevenLabs. Música: Bit Shift (ya en `musica-licencias.md`), como el A1.
