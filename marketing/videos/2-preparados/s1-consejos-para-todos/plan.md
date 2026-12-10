# s1-consejos-para-todos · plan

Código de la investigación: `r038`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r038 · «No me des generalidades»: consejos de IA que valen para todos frente a los que valen para ti, con voz

### Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/SwC6JXA7j-M` «TRUCO CHATGPT - para ahorrar dinero sin excel» | maxmaxdata | 168.657 | 2025-07-20 | 137 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Presentador con pantalla partida: solo la mecánica.

### Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | «TRUCO CHATGPT · AHORRA TU DINERO», «superfácil y sin volverte majareta» |
| 6-20 s | Paso uno y dos: descarga el extracto del banco y lo sube |
| 20-40 s | «Dame la evolución mensual de mi economía»: barras de ingresos y gastos y la «rayita negra» del neto |
| 40-60 s | Gastos por categoría: «600 pavos en suscripciones», hostelería, transferencias |
| 60-80 s | Gasto medio por día de la semana; **mapa de calor** («los miércoles de mayo») |
| 80-110 s | «Dame 3 tips… **no des generalidades, sino particularidades**» → «reduce la hostelería un 25 % y ganas más de 400 € al trimestre» |
| 110-137 s | Anuncio de su curso |

### Por qué engancha
- Pasa de tus propios datos a un consejo con cifra concreta.
- La frase «no generalidades, sino particularidades» es la que cualquiera ha echado de menos con una IA.

### Problema que resuelve
Pedirle consejo financiero a una IA y recibir frases que valen para cualquiera («controla tus gastos», «ten un fondo de
emergencia») sin saber por dónde empezar.

### Aplicación a Nokfi CON VOZ: «Si el consejo vale para cualquiera, no vale para ti»
Función: **diagnóstico** (30 preguntas Sí/No) con **nota de salud por reglas fijas** y **informe de IA con prohibición
expresa de frases genéricas**, que debe citar cliente, importe o plazo de tu libro, y **plan de acción de 30 días que
se marca**. Código: `frontend/src/pages/Cuestionario.jsx`, `backend/services/ai/prompts.js` (`buildQuestionnaire`;
línea ~290: «Prohibidas las frases que valdrían para cualquier empresa: "puede llevar a…", "es
fundamental/importante/clave…"… "problemas de liquidez" sin cifra»), `backend/utils/healthScore.js`,
`backend/routes/ai.js` (`/api/actions`). Coste: 1 crédito.

Modelo sugerido: M2 (pizarra con tachones rojos) o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Tres consejos en tarjetas: «Controla tus gastos», «Mejora tu liquidez», «Es fundamental planificar» | «Le pides consejo a la IA para tu negocio… y te dice esto.» |
| 3-7 s | Las tres tarjetas, tachadas una a una en rojo | «Si un consejo vale para cualquier empresa, no vale para la tuya.» |
| 7-14 s | Regla: «Un buen consejo lleva un nombre, una cifra o una fecha» → ejemplo: «Reclama a [cliente] los 1.800 € que vencieron hace 40 días» | «Prueba: un buen consejo tiene un nombre, una cifra o una fecha. Si no tiene ninguna de las tres, es relleno.» |
| 14-18 s | Lista con tres casillas: «¿nombre? ¿cifra? ¿fecha?» | «Pásale esa prueba a cualquier consejo que te den. También a los de las personas.» |
| 18-23 s | Grabación 2 s: informe del diagnóstico con prioridades y una casilla del plan que se marca | «En Nokfi el diagnóstico tiene prohibidas esas frases: te habla de tus clientes, tus importes y tus plazos, y el plan se va tachando.» |
| 23-26 s | Las tarjetas tachadas del principio | «Envíaselo a quien todavía le pide consejos genéricos a la IA.» |

Rótulo: «cliente y cifras de ejemplo».

### Riesgos
- Que el informe siga la regla depende del modelo: grabar un informe real de la cuenta demo que cumpla y no afirmar
  «nunca» de forma absoluta (decir «tiene prohibidas»).
- El ejemplo del cliente es inventado: rótulo fijo.

## 2 · Preparación (plan de edición aprobado)

## r038 · Plan · S1 «Escena con truco» (con voz) · id `s1-consejos-para-todos`

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), montador `editor4.mjs` con `"piezas":"v3"` (piezas 1-4).
  Fondo blanco con suelo gris de M2, acentos azul Nokfi (`#2F7FE0`, `#1456A2`), tachas en gris oscuro `#3A4150`.
- **Tema:** IA de Nokfi · diagnóstico. **Problema:** pedirle consejo a una IA para tu negocio y recibir frases que
  valen para cualquiera. **Regla de una línea:** «Un buen consejo lleva un nombre, una cifra o una fecha.» Se puede
  usar hoy con cualquier IA (o persona), sin Nokfi.
- **Personaje:** Nuria, peluquera (`palito` con nombre; sin complemento o `lleva:"tijeras"`).
- **Mecánica tomada de la referencia** (`youtube.com/shorts/SwC6JXA7j-M`, maxmaxdata, 168 k): «no generalidades, sino
  particularidades». Distinta de r035 (descartado) y de los vídeos de agentes.
- **Duración:** ≈ 25 s. **Nokfi:** 19-21,5 s (≈ 76-86 %), 2,5 s de grabación en `app` con marco blanco, giro 2°.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px, gris): «Peluquería y cifras de ejemplo».

### Guion escena a escena (1080×1920)

Zonas: subtítulos 290-420; título 440-600; escena 600-1500. Nada se toca (`--solapes`).

| t (s) | Frase | Título (440-600), exacto | Escena (600-1500) |
|---|---|---|---|
| 0-2,5 | 1 | «Consejo de la IA» | Nuria (`palito`, `telefono`) a la izquierda (x≈260, y 1150-1480); `bocadillo` desde un `dibujo: movil` a la derecha: «Aquí tienes 3 consejos» |
| 2,5-6 | 2 | «…y te dice esto» | `opciones` (3 tarjetas, y 700/900/1100, w 860): «Controla tus gastos», «Mejora tu liquidez», «Es fundamental planificar» (sin letras A/B/C: usar `items` sin «X ·») |
| 6-9 | 3 | «Vale para cualquiera» | `opciones` `tacha:[0,1,2]` una a una (0,3 s entre cada una); Nuria `sorpresa` |
| 9-12,5 | 4 | «Nombre · cifra · fecha» (azul `#1456A2`) | Las tarjetas se van; `opciones` en fila (`fila`, y≈760): «Nombre», «Cifra», «Fecha» |
| 12,5-16 | 5 | «Esto sí es un consejo» | `apunte` (y≈960, w 860) escribe: «Tu proveedor de tintes se lleva **900 € al mes**: pide otro presupuesto.» y `rodea` «900 € al mes»; la casilla «Cifra» de la fila se pone `buena:1` |
| 16-19 | 6 | «Pásale la prueba a todo» | `apunte` `limpia`; Nuria `contento`; las tres casillas de la fila con ✓ |
| 19-21,5 | 7 | «El diagnóstico de Nokfi» | Grabación `diagnostico` (2,5 s) en marco blanco; Nuria `senala` al lado sin tocarlo |
| 21,5-25 | 8 | «Envíaselo a quien pide consejos genéricos» | Vuelven las tres tarjetas del principio, tachadas; Nuria `contento` |

### Grabación de la app (nueva, 2,5 s)

- `diagnostico`: réplica local, cuenta demo (`backend/scripts/demo-account.js`), `/app/historial` → «Diagnóstico de
  negocio» (lo crea el propio `demo-account.js`). Recorrido lento por «Prioridades» (p. ej. «Revisa el precio de los
  recambios · Neumáticos del Sur es tu mayor gasto después del alquiler») y marcar una casilla del plan de acción
  (`PATCH /api/actions/:id`). Tema claro.
- **Ojo:** ese informe de la cuenta demo está escrito a mano en `demo-account.js` (`sampleReport`), no lo ha generado
  la IA. Por eso el rótulo fijo dice «de ejemplo» y la voz no dice «mira lo que escribió la IA», solo lo que manda el
  prompt. Si la réplica local tiene un proveedor de IA disponible, mejor grabar un diagnóstico real hecho con las 30
  respuestas (1 crédito de la cuenta demo) y usarlo solo si cumple la regla (nombre, cifra o fecha en cada prioridad).

### Piezas
`palito` (poses `telefono`, `sorpresa`, `contento`, `senala`; nada de `piensa`/`ok`), `bocadillo`, `dibujo: movil`,
`opciones` (tarjetas y `fila`), `apunte`, `app` con marco. Todas existen.

### Comprobaciones
- Prohibición de frases genéricas: `backend/services/ai/prompts.js:290` («Prohibidas las frases que valdrían para
  cualquier empresa: "puede llevar a…", "es fundamental/importante/clave…"… "problemas de liquidez" sin cifra»). Por
  eso la voz dice «tiene prohibidas», nunca «nunca las dice».
- 30 preguntas de sí/no y nota de 0 a 100 con reglas: `frontend/src/i18n/es.js:427, 468, 735`;
  `backend/utils/healthScore.js`. Plan de acción que se marca: `backend/routes/ai.js:8-9` (`GET/PATCH /api/actions`),
  ruta `/app/cuestionario` (`frontend/src/App.jsx:107`). Gasta 1 crédito.
- La cifra de 900 € es un ejemplo (rótulo fijo).

### Música
`4-tokyo-sunset.mp3` (CC0, `musica-licencias.md`) al 11 %.

### Texto de la publicación
«Si un consejo vale para cualquier negocio, no vale para el tuyo. La prueba: un buen consejo lleva un nombre, una
cifra o una fecha. Pásasela a todo lo que te digan, también a la IA. Peluquería y cifras de ejemplo. Envíaselo a quien
pide consejos genéricos 📤 #autonomos #ia #negocios #pymes #nokfi»

### Texto para ElevenLabs

```
Nuria le pide a la IA consejo para su peluquería. Y le dice esto.
Controla tus gastos. Mejora tu liquidez. Es fundamental planificar.
Eso vale para cualquier negocio. Así que no vale para el suyo.
La prueba: un buen consejo lleva un nombre, una cifra o una fecha.
Tu proveedor de tintes se lleva novecientos euros al mes: pide otro presupuesto. Eso sí es un consejo.
Pásale esta prueba a cualquier consejo. También a los de las personas.
En Nokfi, el diagnóstico tiene prohibidas esas frases. Te habla de tus clientes, tus importes y tus plazos. Y el plan se va marcando.
Envíaselo a quien todavía pide consejos genéricos a la IA.
```
