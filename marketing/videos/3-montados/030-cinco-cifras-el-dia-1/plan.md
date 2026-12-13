# 030-cinco-cifras-el-dia-1 · plan

Código de la investigación: `r050`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 1 · Investigación (ficha de la referencia)

## r050 · Maqueta 3D del móvil sobre fondo claro: la app gira, se divide en pantallas y cada una trae su etiqueta · encargo B

### Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/P4g1_g0ESOk` «Project 15 : App UI Promo Video In Adobe After Effects ~ Motion Graphics» | Muhammad Shahin (402 suscriptores) | 240.181 | 2023-01-25 | 23 s |

Pieza de portafolio de un motion designer (app inventada «FireFit»). 240 k con 402 suscriptores. Visto en la hoja de
fotogramas (≈1 por segundo), sin sonido. Sin personas.

### Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-2 s | Logo de la app en el centro, fondo gris claro | Minimalista |
| 2-4 s | Un móvil entra **girando en 3D** y se coloca de frente | Maqueta 3D, sombra suave |
| 4-6 s | Móvil a un lado y, al otro, nombre + texto corto | Composición en dos columnas |
| 6-9 s | **Barrido** de bloques de color: «WORKOUT TRACKER» → «WORKOUT TRACKER APP» | Transición de persiana |
| 9-13 s | Pantallas de la app que se separan del móvil en capas; etiqueta «Modular Structure» | **Despiece en capas** |
| 13-16 s | Barrido «Download Now»; el móvil cae de canto y gira | Transición dinámica |
| 16-20 s | Primer plano de una pantalla con su dato grande (75 %) | Zoom a un dato |
| 20-23 s | Dos móviles juntos + botones de tiendas | Cierre |

### Estilo visual
Fondo claro liso, un color de marca, móviles 3D limpios, transiciones de persiana y despiece. Sin rejilla, sin brillo
de neón: «maqueta 3D sencilla» de la lista de Mario.

### Por qué engancha
- Cada 2-3 s pasa algo con el mismo objeto (gira, se parte, cae): el ojo sigue al móvil.
- Muy corto (23 s) y en bucle.

### Cómo se aplicaría a Nokfi (sin voz, estilo «claro 3D»)
Problema: **«¿cómo cerraste el mes?»** El móvil 3D cae en la mesa el día 1 a las 07:00 con una notificación de correo
«Tu resumen de noviembre» → la pantalla se despieza en **cinco capas**, una por dato del resumen mensual (resultado
del mes, impuestos del trimestre, cobros pendientes, gastos recurrentes, caja y próximo plazo;
`backend/services/monthlySummary.js`: «la IA no interviene») → cada capa con su etiqueta en la mitad superior →
«Actívalo en Ajustes: Resumen mensual por email» (`es.js` `monthlySummary`). Regla útil: «Cierra el mes el día 1 con
cinco cifras, siempre las mismas». Usa el `movil` de M4 pero en 3D y fondo claro (distinto de M4, que va de frente).

### Riesgos
- Comprobar en la réplica cómo se ve el correo de resumen real (o no enseñarlo y dibujar la notificación genérica).
- Cifras de la cuenta demo, rotuladas.

## 2 · Preparación (plan de edición aprobado)

## r050 · Plan · A12 «Maqueta 3D del móvil que se despieza» (sin voz)

- **Modelo nuevo: A12 · Maqueta 3D** (familia A, sin voz). **Estilo: maqueta 3D sencilla sobre fondo claro** (blanco
  roto `#EEF2F8`, sombra blanda), sin rejilla ni código. Distinto de M4 (móvil de frente con voz): aquí el móvil gira y
  se despieza en capas. Montador: `sin-voz.mjs` con `"tema": "claro"` (fondo liso) y escena nueva `movil3d`.
- **Tema:** cierre de mes / resumen mensual (hermano sin voz de `g2-plan.md`; publicar separados al menos una semana).
- **Problema:** no saber cómo cerró el mes hasta pasar horas con la hoja de cálculo.
- **Regla de una línea:** «Cierra el mes el día 1 con cinco cifras. Siempre las mismas.»
- **Duración:** ≈ 22 s. **Nokfi:** 16-22 s (≈ 73-100 %).
- **Referencia:** portafolio de motion, 240 k, 2023 (ficha `r050-maqueta-3d-movil-fondo-claro.md`).

### Guion (1080×1920)

Zonas: rótulo arriba 300-560 (marino `#0B1A33`, 72 px, en su ficha blanca); escena 620-1450; línea de abajo 1480-1560.
Las etiquetas de cada capa van **a la derecha** de su capa, nunca encima. Nada se toca.

| t (s) | Rótulo arriba | Escena | Sonido |
|---|---|---|---|
| 0-2,5 | «Día 1. ¿Cómo cerraste el mes?» | Un móvil 3D (marco gris metal, pantalla oscura) cae sobre la mesa clara con rebote y sombra | golpe suave |
| 2,5-5 | «¿Dos horas de hoja de cálculo?» + «Ejemplo» | El móvil se enciende con una hoja de cálculo que se alarga y baja de la pantalla; reloj «2 h» | tic-tac |
| 5-7 | «Mejor: cinco cifras. Siempre las mismas.» | La hoja se recoge; la pantalla queda en blanco | *whoosh* |
| 7-15 | (se mantiene) | El móvil **gira 30°** y se **despieza en cinco capas** que se separan en vertical, una cada 1,5 s, con su etiqueta: 1 «Resultado del mes» · 2 «Impuestos del trimestre» · 3 «Lo que te deben» · 4 «Gastos fijos» · 5 «Próximo plazo». Sin cifras (o rotuladas «Ejemplo») | *clic* por capa |
| 15-16 | — | Las capas vuelven a juntarse; el móvil gira de frente | *zip* |
| 16-19 | «Nokfi te las manda el día 1 por correo» | En la pantalla llega un aviso «Tu resumen del mes» con un sobre (dibujado, sin cifras) | *ding* |
| 19-22 | «Sin IA · en todos los planes» / abajo: «Ajustes → Resumen mensual por email» | Tarjeta con la grabación `ajuste-resumen` (2 s) junto al móvil; logo | acorde |

### Grabación de la app (una, 2 s)

- `ajuste-resumen` (la misma que `g2-plan.md`): réplica local, cuenta de demo, Ajustes → «Resumen mensual por email».

### Piezas (lo nuevo)

- **Escena nueva `movil3d` (a1-piezas):** móvil con volumen (canto, cristal, sombra), CSS 3D (`piezas/sin-voz/pagina.html` ya
  trabaja con transformaciones 3D); pasos `{ en, cae }`, `{ en, gira: grados }`, `{ en, despieza: n, etiquetas: [...] }`,
  `{ en, junta }`, `{ en, pantalla: "hoja"|"blanco"|"aviso" }`.
- Fondo liso claro (misma opción `"fondo": "liso"` que r051).
- Música: `tokyo-sunset.mp3` (suave). Entregar también `video-sin-musica.mp4`.

### Comprobaciones

- `backend/services/monthlySummary.js:1-11`: día 1, resultado del mes, impuestos del trimestre, cobros pendientes,
  gastos recurrentes, caja y próximo plazo; «la IA no interviene». Se envía a toda licencia activa con la casilla puesta
  (sin filtro de plan) y viene activado por defecto (`schema4.js:277`). La caja solo sale si hay saldo puesto: por eso
  la quinta capa es «Próximo plazo» y no «Caja».

### Texto de la publicación (propuesta)

«Día 1: ¿cómo cerraste el mes? Cinco cifras, siempre las mismas: resultado, impuestos del trimestre, lo que te deben,
gastos fijos y próximo plazo. Nokfi te las manda por correo el día 1, sin IA. #autonomos #finanzas #pymes»

Sin voz (modelo A): no lleva texto para ElevenLabs.

## 3 · Montaje (notas)

## A12 · «Cinco cifras el día 1» · montado 2026-12-08 (ronda 6)

- **Vídeo:** `videos/3-montados/030-cinco-cifras-el-dia-1/entrega/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png`, texto `texto.txt`.
- **Guion:** `videos/3-montados/030-cinco-cifras-el-dia-1/guion.json` (sale de `fabrica/montar/generar-automatizaciones.py`; `sin-voz.mjs` + `piezas/sin-voz/v3.js`, sin voz, `"fondo": "liso"`).
- **Estilo:** maqueta 3D del móvil sobre fondo claro (#EEF2F8). **Duración:** 22,0 s.
- **Sonido:** con música −14,5 LUFS, pico −1,7 dB (salía a −13,8: bajé 0,6 dB solo el audio de `video.mp4`; el vídeo se copia); sin música −15,2 LUFS, pico −1,5 dB. Música: 4-tokyo-sunset desde 14,0 s.

- Escenas: «Día 1. ¿Cómo cerraste el mes?» (móvil apagado cae) → «¿Dos horas de hoja de cálculo?» (hoja que se alarga y reloj «2 h · Ejemplo») → «Mejor: cinco cifras» (el móvil se despieza en 5 capas, cada una con su etiqueta: Resultado del mes, Impuestos del trimestre, Lo que te deben, Gastos fijos, Próximo plazo) → aviso «Tu resumen del mes» a las 08:30 → «Sin IA · en todos los planes» con la tarjeta real de Ajustes.
- Grabación nueva: `biblioteca/grabaciones/automatizaciones/ajuste-resumen.mp4|json` (réplica local, cuenta demo; Ajustes → «Resumen mensual por email»).
- Pies: «Sin cifras: el correo trae las tuyas» y «Ajustes → Resumen mensual por email».

### Comprobado (todos)
- Hoja de contacto (1,5 fps) y fotos con `--foto` miradas: nada superpuesto ni cortado, texto ≥ 30 px, colores Nokfi.
- blackdetect: sin negros. Renders con `taskset -c 0,1 nice -n 19 ionice -c 3`, uno cada vez, carga ≤ 3 al empezar, máx. 70 °C.
- `video-sin-musica.mp4` se queda con el volumen que saca `sin-voz.mjs` (como en A4).

### Dudas / defectos
1. Las etiquetas de las capas se ven pequeñas en la hoja de contacto (32 px en el vídeo: se leen en el móvil).
