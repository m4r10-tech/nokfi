# 052-dos-veces-la-misma-factura · plan

Lo que sigue junta la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## Plan · G1 «El dueño al límite»: la misma factura dos veces (con voz)

- **Modelo: G1 · El dueño al límite** (ver el plan de `050-ciento-veinte-facturas`: estructura, colores, reglas de efectos y de subtítulos).
  Montador: `con-voz.mjs` (`"piezas":"v3"`), `palito` de M2 con complemento nuevo **gorra**.
- **Id:** `052-dos-veces-la-misma-factura` · **texto de la voz:** `textos-voz/052-dos-veces-la-misma-factura.txt`.
- **Tema:** proveedores y fugas. **Problema:** pagar dos veces la misma factura o una subida que nadie avisó, y perder
  una hora mirando línea a línea.
- **Regla de una línea:** «Una vez al mes, compara cada proveedor con los meses anteriores.» Dos señales: «mismo importe
  dos veces en una semana» y «sube sin avisar». (Vale sin Nokfi.)
- **Referencias de mecánica:** «Queja que escala a gritos» (escalada), «Escalada y cortocircuito» (cortocircuito). Hermano sin voz y en otro estilo: el plan de `031-el-mismo-cafe-dos-veces`
  (publicar separados al menos una semana).
- **Rótulos «ejemplo»:** «49,90 € × 2», «+12 %», «una hora» y «Recuperado: 49,90 €» llevan «Ejemplo» debajo.

### Guion escena a escena (1080×1920)

| Frase / t | Título (440-600) | Escena (600-1500) | Efectos | Sonido |
|---|---|---|---|---|
| 1 · 0-1,5 | — | Palito con gorra pasa el dedo por una pila de facturas; lupa | T1 | papel, tic-tac |
| 2 · 1,5-4,5 | «49,90 € × 2» + «Ejemplo» | Dos facturas iguales se juntan de golpe; pose `grita` | **Pico 1:** T2 + T3 + **T4 flash blanco** | *thud* + platillo |
| 3 · 4,5-9 | «+12 % sin avisar» + «Ejemplo» | Otra factura «Programa de la tienda» con una flecha que sube; el palito la sacude; reloj «1 hora» (Ejemplo) que corre (T8) | T8 | tic-tac acelerado |
| 4 · 9-10,5 | «¡NO TENGO TIEMPO!» | Las facturas giran en remolino y se enredan (T10); pose `cortocircuito` | **Pico 2:** T2 + T3 + T10 | garabato + pitido |
| — · 10,5-11 | — | **Negro 0,5 s** | T11 | silencio absoluto |
| 5 · 11-12,5 | — | Fondo claro; pose `respira` | T18 | interruptor + acorde |
| 6 · 12,5-16 | «Una vez al mes: compara cada proveedor» | Palito `senala`; tres meses de un proveedor en columnas | — | lofi |
| 7 · 16-20 | (dos señales, fijas) | Dos `nota` con ✓ (T20): «Mismo importe 2 veces en una semana» · «Sube sin avisar» | T20 | *ding* |
| 8 · 20-24 | «Nokfi lo marca» | `marco` con la tarjeta de fugas (ver abajo), 3 s; palito `senala` | — | — |
| 9 · 24-27 | «Envíaselo a quien paga sin mirar» | El palito tacha la factura repetida; contador «Recuperado: 49,90 €» + «Ejemplo» | — | acorde final |

Nokfi a los ≈ 20-24 s (≈ 74-89 %).

### Grabación de la app (una, 3 s)

- La cuenta de demo **no** tiene un duplicado ni una subida (`backend/scripts/demo-account.js`: solo gastos estables).
  Opción A (preferida): en la **réplica local**, añadir al libro de la demo un proveedor de software con 3-4 meses al
  mismo importe y un último mes un 12 % más, más un cargo repetido del mismo importe a 3 días; grabar Finanzas → Fugas
  con «Posibles cargos duplicados» («mismo importe en menos de 7 días») y «Posibles subidas de precio». Opción B: la
  tarjeta **dibujada** con esos mismos textos de la app y el rótulo «Ejemplo». Nunca en producción.

### Piezas (lo nuevo)

- Poses `grita`, `cortocircuito`, `respira` (de 050) y complemento **`gorra`**.
- Efectos de 050 (`flash`, `apagon`, `cortocircuito`, `reloj`) y un **remolino** de facturas (variante de
  `cortocircuito` con papeles que giran).
- Existentes: `doc`/`dibujo: papel` para las facturas, `nota`, `tacha` (en gris oscuro `#3A4150`, no roja), `cifra`.
- Música: queja con `dark-synthwave.mp3` al 8 %, solución con `tokyo-sunset.mp3` al 11 %.

### Comprobaciones

- Fugas: `backend/utils/finance.js` `leaks()`: duplicado = mismo número de factura o **mismo importe en ≤ 7 días**;
  subida = último mes por encima de la mediana estable de los anteriores, con **3 meses o más** del proveedor. Textos de
  la app: `es.js` `leaks.duplicates` «Posibles cargos duplicados», `sameAmount` «mismo importe en menos de 7 días»,
  `increases` «Posibles subidas de precio». Ruta `GET /api/finance/leaks` con `requireLicense` (todos los planes).
- **Corregido del borrador:** «el seguro ha subido» → «el programa de la tienda» (los seguros suelen ser trimestrales o
  anuales y Nokfi necesita 3 meses de cargos para ver una subida); «compara con el mes anterior» → «con los meses
  anteriores» (así lo calcula); «te marca los duplicados» → «los **posibles** duplicados» (así lo dice la app); «solo con
  tus facturas» → «con las facturas que ya tienes dentro» (mira el libro, no el banco); cierre «suscripciones que ya no
  usa» → «quien paga facturas sin mirarlas» (el vídeo va de duplicados y subidas).

### Texto de la publicación (propuesta)

«¿La misma factura dos veces? ¿Una subida que nadie te avisó? Una vez al mes, compara cada proveedor con los meses
anteriores: mismo importe dos veces en una semana o una subida sin avisar, pregunta antes de pagar. Envíaselo a quien
paga facturas sin mirarlas. #autonomos #proveedores #facturas #ahorro»

### Texto para ElevenLabs (v3, con etiquetas)

```
[calm] Repasando facturas de proveedores…
[shouting] ¡¿CUARENTA Y NUEVE NOVENTA… DOS VECES?!
[frustrated] ¡Y el programa de la tienda ha subido un doce por ciento sin avisar! ¡Y yo una hora mirando línea a línea!
[shouting] ¡NO TENGO TIEMPO PARA ESTO!
[sighs] Vale.
[calm] La regla: una vez al mes, compara cada proveedor con los meses anteriores.
Mismo importe dos veces en una semana, o una subida sin avisar: pregunta antes de pagar.
Nokfi lo mira solo con las facturas que ya tienes dentro, y te marca los posibles duplicados y las subidas.
Envíaselo a quien paga facturas sin mirarlas.
```

#### Respaldo sin etiquetas

```
Repasando facturas de proveedores…
¡¿CUARENTA Y NUEVE NOVENTA… DOS VECES?!
¡Y el programa de la tienda ha subido un doce por ciento sin avisar! ¡Y yo una hora mirando línea a línea!
¡NO TENGO TIEMPO PARA ESTO!
Vale.
La regla: una vez al mes, compara cada proveedor con los meses anteriores.
Mismo importe dos veces en una semana, o una subida sin avisar: pregunta antes de pagar.
Nokfi lo mira solo con las facturas que ya tienes dentro, y te marca los posibles duplicados y las subidas.
Envíaselo a quien paga facturas sin mirarlas.
```
