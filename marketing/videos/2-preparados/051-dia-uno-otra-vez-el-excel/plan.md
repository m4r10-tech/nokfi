# 051-dia-uno-otra-vez-el-excel · plan

Lo que sigue junta la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## Plan · G1 «El dueño al límite»: día uno, otra vez el Excel (con voz)

- **Modelo: G1 · El dueño al límite** (ver el plan de `050-ciento-veinte-facturas`: estructura, colores, reglas de efectos y de subtítulos, que
  valen igual aquí). Montador: `con-voz.mjs` (`"piezas":"v3"`), `palito` de M2 con complemento nuevo **gafas**.
- **Id:** `051-dia-uno-otra-vez-el-excel` · **texto de la voz:** `textos-voz/051-dia-uno-otra-vez-el-excel.txt`.
- **Tema:** cierre de mes. **Problema:** cada día 1, horas con la hoja de cálculo para saber cómo fue el mes.
- **Regla de una línea:** «Cierra el mes el día uno con cinco cifras, siempre las mismas.» (Vale sin Nokfi: cualquier
  hoja con esas cinco filas.)
- **Diferencia con 027 (M4, «uno de febrero»):** allí, avisos de plazos; aquí, el resumen del mes por correo.
- **Referencias de mecánica:** «Mascota al límite bajo el foco» (foco cenital, acercamiento lento, se encienden las luces), «Lista de cifras que escala» (cifras que se
  disparan), «Pizarra con bocadillos» (bocadillos que aplastan, diagonal antes/después). Hermano sin voz y en otro estilo: el plan de `030-cinco-cifras-el-dia-1`
  (publicar separados al menos una semana).
- **Rótulos «ejemplo»:** «2 horas» y el contador de horas al año llevan «Ejemplo» debajo.

### Guion escena a escena (1080×1920)

Zonas como en 050. Mandan las anclas de la voz.

| Frase / t | Título (440-600) | Escena (600-1500) | Efectos | Sonido |
|---|---|---|---|---|
| 1 · 0-1,8 | — | Todo negro salvo un **foco cenital** (T6) sobre el palito con gafas ante una hoja de cálculo dibujada; calendario «1»; acercamiento lento (T5); grano (T17) | T1, T5, T6, T17 | tic-tac, zumbido leve |
| 2 · 1,8-5 | «2 HORAS CON EL EXCEL» + «Ejemplo» | Pose `grita`; la hoja se alarga hacia abajo | **Pico 1:** T2 + T3 + **T4 flash azul eléctrico** `#3D8BFF` | *thud* + platillo |
| 3 · 5-11 | (vacío: hablan los bocadillos) | **Cinco bocadillos** que se hinchan uno a uno con cada pregunta y empujan al palito hacia abajo (T15): «¿Cuánto he ganado?», «¿Cuánto va para Hacienda?», «¿Quién me debe?», «¿Qué pago fijo?», «¿Cuándo es el próximo plazo?». Contador a la derecha: «Horas al año: 2… 24» + «Ejemplo» (T7) | T7, T15 | *boing* grave por bocadillo |
| 4 · 11-12,3 | «¡CADA MES LO MISMO!» | Los bocadillos se enredan en garabato y explotan; pose `cortocircuito` | **Pico 2:** T2 + T3 + T10 | garabato + pitido |
| — · 12,3-12,8 | — | **Negro 0,5 s** | T11 | silencio absoluto |
| 5 · 12,8-14 | — | *Clunk*: se encienden todas las luces (fondo blanco, T6 → T18); pose `respira` | T18 | interruptor + acorde |
| 6 · 14-18 | «Cierra el mes el día 1 con 5 cifras» | Palito `senala`; hoja limpia | — | lofi |
| 7 · 18-22,5 | (lista, fija) | Lista de cinco filas que se marcan con ✓ (T20): «Resultado del mes · Impuestos del trimestre · Lo que te deben · Gastos fijos · Próximo plazo» | T20 | *ding* por check |
| 8 · 22,5-26,5 | «Te llega solo el día 1» | Pantalla partida en **diagonal** (T19): a la izquierda el palito con el Excel y un reloj «23:00»; a la derecha un móvil con un sobre «Tu resumen del mes» y el palito con un café. Después, `marco` con la grabación `ajuste-resumen` (2 s). Nota: «Sin IA · en todos los planes» | T19 | trazo de rotulador |
| 9 · 26,5-29,5 | «¿Cuánto tardas tú en cerrar el mes?» | Los cinco bocadillos de antes vuelven pequeños, cada uno con ✓ | — | acorde final |

Nokfi a los ≈ 22,5-26,5 s (≈ 76-90 %).

### Grabación de la app (una, 2 s; y opcional el correo)

- `ajuste-resumen`: réplica local, cuenta de demo, Ajustes → casilla «Resumen mensual por email» con su explicación
  («El día 1 de cada mes: cómo cerró el mes, impuestos del trimestre, quién te debe y tu caja.»). Tema claro.
- Correo real del resumen: solo si se puede generar en la réplica sin enviarlo a nadie; si no, el sobre del móvil se
  **dibuja** sin cifras.

### Piezas (lo nuevo)

- Poses `grita`, `cortocircuito`, `respira` (las de 050) y complemento **`gafas`**.
- Efectos de 050 (`flash` en azul, `apagon`, `cortocircuito`) y además: **`foco`** cenital (todo negro salvo un cono;
  al resolverse, todas las luces se encienden en 0,3 s), **acercamiento lento** continuo (+1-2 %/s), **bocadillos que
  se hinchan y empujan** al personaje, **pantalla partida en diagonal** con línea que se dibuja.
- Si ya se cargan las piezas 5 (`piezas/con-voz/v5.js`, lote 11): `movil` con pantallas y `hojaCalculo` que se alarga
  sirven tal cual; si no, `movil` de M4 y `hoja`.
- Música: queja con `dark-synthwave.mp3` al 8 %, solución con `tokyo-sunset.mp3` al 11 %.

### Comprobaciones

- `backend/services/monthlySummary.js:1-11`: el día 1 de cada mes (primer paso del programador desde las 07:00 UTC),
  «resultado del mes, impuestos del trimestre, cobros pendientes, gastos recurrentes, caja y próximo plazo fiscal»;
  «Todo sale de cálculos deterministas: la IA no interviene». Solo se envía si hay libro o análisis.
- **Planes:** lo reciben todas las licencias activas con la casilla puesta (`monthlySummary.js`: `l.status = 'active'
  AND p.monthly_summary = 1`), sin filtro de plan → **todos los planes**. Viene activado por defecto
  (`backend/db/schema4.js:277`, `DEFAULT 1`); se quita en Ajustes (`frontend/src/pages/Configuracion.jsx`,
  `es.js` `config.monthlySummary`).
- **Corregido del borrador:** la quinta cifra era «tu caja», que solo sale si el usuario ha puesto su saldo
  (`cash_balance`); se cambia por «gastos fijos» (siempre está). Fuera «a las 07:00» (es UTC: en España sale después).
  Fuera «¿Llego a fin de mes?» (solo con saldo puesto) → «¿Cuándo es el próximo plazo?».
- «2 horas» y «24 horas al año» son de ejemplo y van rotuladas.

### Texto de la publicación (propuesta)

«Día uno y otra vez dos horas con la hoja de cálculo. Cierra el mes con cinco cifras, siempre las mismas: resultado,
impuestos del trimestre, lo que te deben, gastos fijos y próximo plazo. Nokfi te las manda el día 1 por correo, sin IA.
¿Cuánto tardas tú? #autonomos #pymes #finanzas #cierredemes»

### Texto para ElevenLabs (v3, con etiquetas)

```
[whispers] Día uno… otra vez.
[shouting] ¡DOS HORAS CON EL EXCEL PARA SABER SI HE GANADO DINERO!
[frustrated] ¿Cuánto he ganado? ¿Cuánto va para Hacienda? ¿Quién me debe? ¿Qué pago fijo? ¿Cuándo es el próximo plazo?
[shouting] ¡CADA MES LO MISMO!
[sighs] Vale.
[calm] La regla: cierra el mes el día uno con cinco cifras. Siempre las mismas.
El resultado del mes, los impuestos del trimestre, lo que te deben, tus gastos fijos y el próximo plazo.
Nokfi te las manda solas el día uno por correo. Sin IA: salen de tus facturas.
¿Tú cuánto tardas en cerrar el mes? Comenta.
```

#### Respaldo sin etiquetas

```
Día uno… otra vez.
¡DOS HORAS CON EL EXCEL PARA SABER SI HE GANADO DINERO!
¿Cuánto he ganado? ¿Cuánto va para Hacienda? ¿Quién me debe? ¿Qué pago fijo? ¿Cuándo es el próximo plazo?
¡CADA MES LO MISMO!
Vale.
La regla: cierra el mes el día uno con cinco cifras. Siempre las mismas.
El resultado del mes, los impuestos del trimestre, lo que te deben, tus gastos fijos y el próximo plazo.
Nokfi te las manda solas el día uno por correo. Sin IA: salen de tus facturas.
¿Tú cuánto tardas en cerrar el mes? Comenta.
```
