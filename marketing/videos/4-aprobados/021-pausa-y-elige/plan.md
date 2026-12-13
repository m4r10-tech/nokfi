# 021-pausa-y-elige · plan

Código de la investigación: `r013`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## Pausa el vídeo y monta tu agente (reto de pausar)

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

## 2 · Preparación (plan de edición aprobado)

## r013 · Plan · A4 «Pausa y elige» (sin voz)

- **Modelo nuevo: A4 · Pausa y elige** (familia A1-A3, sin voz, `sin-voz.mjs` + `piezas/sin-voz/v1.js`). Reto de pausar: en cada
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

### Guion escena a escena (tema oscuro del A1, colores Nokfi)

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

### Grabación de la app (una, 2,4 s)

- `agentes`: réplica local, cuenta de demo con una clave `nk_test_` configurada como agente («Mi agente»): Facturas en
  «Actúa solo», el resto en «Prepara y pregunta», máximo vacío. `/app/dev/agentes`, bajar a «Tus agentes» (marca `res`
  en la fila de la clave). Tema oscuro para que case con el A1.

### Piezas

- **Escena nueva `ruleta` (piezas/sin-voz/v1.js):** `{ tipo: "ruleta", ini, fin, paso: "1/3", titulo, opciones: [...], cada: 0.2, para: "Facturas", paraEn: 5.6, destino: "area" }`.
  Caja fija de 860 × 200 con borde azul `#2F7FE0`; el texto cambia con un desplazamiento vertical corto (no destello);
  cada opción visible ≥ 0,2 s (fotosensibilidad: nada de flashes, contraste constante). Al parar: rebote y vuelo de la
  palabra al hueco de la ficha.
- **Escena nueva `ficha` (piezas/sin-voz/v1.js):** tarjeta DOM con tres filas etiqueta/valor que se rellenan cuando llega cada
  palabra; línea de aviso opcional debajo. Puede reutilizar estilos de `tarjetas` del A3.
- `ventana` y `lupa` del A1, sin cambios.

### Comprobaciones en el código y la documentación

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

### Texto de la publicación (propuesta)

«Pausa el vídeo y monta tu agente de IA: área, nivel y máximo por acción. ¿Qué te ha tocado? Consejo: empieza en
"Prepara y pregunta" y pon siempre un máximo por acción. #ia #agentes #automatizacion #mcp»

Sin voz (modelo A1-A3): no lleva texto para ElevenLabs. Música: Bit Shift (ya en `licencias.md`), como el A1.

## 3 · Montaje (notas)

## A4 · «Pausa y elige» (r013) · montado 2026-12-05

- **Vídeo:** `videos/4-aprobados/021-pausa-y-elige/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `videos/4-aprobados/021-pausa-y-elige/guion.json` (`sin-voz.mjs`, sin voz). Escenas: pausa (0-1,6) → tres ruletas
  (área, nivel, máximo por acción) que se paran en Facturas · Actúa solo · Sin máximo → «Sin máximo = siempre pregunta» →
  ventana «Así se ve en Nokfi» con lupa sobre la fila de «Mi agente» → final «¿Qué te ha tocado? Coméntalo» con el consejo
  «empieza en "Prepara y pregunta" y pon un máximo por acción».
- **Código:** bloque A4 añadido al final de `piezas/sin-voz/v1.js` (solo se activa si el guion tiene `ficha`): ficha «Mi agente de IA»,
  aviso, escenas `pausa`, `ruleta` y `final`, y tamaño de título por línea (`tamL`). No toca las escenas que ya había.
- **Música:** Bit Shift desde 75,95 s (`primerTiempo` 0,8, el drop cae en el primer cambio de escena).
- **Grabación nueva:** `biblioteca/grabaciones/desarrolladores/agentes-a4.mp4|json` (pantalla Agentes con la clave «Mi agente»: Facturas
  Actúa solo, el resto Prepara y pregunta, Sin máximo: siempre pregunta). Clave enmascarada (`nk_test_NDyb…`).

### Comprobado
- Duración 20,8 s; −16,0 LUFS integrado (salía a −14,4: bajé 1,6 dB solo el audio de `video.mp4`, el vídeo se copia tal cual), LRA 1,0;
  blackdetect sin negros.
- 19 fotogramas del vídeo final mirados y 22 fotos con `--foto` (entradas de título con letras revueltas, ruletas, lupa).
- Nada superpuesto; títulos arriba, ruleta y ficha en 600-1500. `sin-voz.mjs` no tiene `--solapes`: revisado a ojo.
- Rótulo de abajo: «Niveles reales de Nokfi · claves de prueba en todos los planes, reales en Pro y Max».

### Dudas
1. Igual que en V2: la pantalla Agentes solo existe en el worktree de la S19; grabé con ese backend y `dist`.
2. `video-sin-musica.mp4` se queda con el volumen que saca `sin-voz.mjs`.
