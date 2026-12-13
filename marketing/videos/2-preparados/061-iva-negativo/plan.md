# 061-iva-negativo · plan

Código de la investigación: `b12`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b12 · Plan · S1 «Escena con truco» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`). Piezas de M2 en `con-voz.mjs`. Fondo blanco con suelo gris;
  acentos azul Nokfi; tacha gris oscuro `#3A4150`. Los saldos negativos se pintan en azul oscuro `#1456A2` con signo,
  nunca en rojo.
- **Tema:** IVA. **Problema (banco nº 12):** el 303 sale negativo en el 2T (se compró una máquina) y se espera la
  transferencia de Hacienda en julio, o se cree que el saldo se pierde.
- **Regla de una línea:** «En el 1T, 2T y 3T el IVA negativo se compensa; la devolución se pide en el 4T.»
- **Personaje:** Jorge, carpintero (`palito` con una sierra dibujada). Actividad con IVA (no usar una exenta).
- **Diferencia con x024 (IVA anual, RDL 43/2026):** aquí el régimen general trimestral de siempre; nada del régimen
  anual voluntario.
- **Duración:** ≈ 24 s. **Nokfi:** 18,5-21 s (≈ 77-87 %), 2,5 s en `marco`.
- **Rótulo fijo** abajo: «Régimen general · 303 trimestral · ejemplo».

### Guion escena a escena (1080×1920)

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Hacienda le debe 600 € a Jorge…» | `palito` «Jorge» (pose `contento`) junto a una máquina dibujada; `nota` grande: «303 del 2T: −600 €» | 1 |
| 3-6 | «…y él espera la transferencia en julio» | Jorge `espera` mirando un `dibujo: movil`; `dibujo: calendario` «JULIO» | 2 |
| 6-8,5 | «✗ No llega» | `tacha` gris oscuro sobre el móvil; Jorge `triste` | 3 |
| 8,5-13 | «1T, 2T, 3T → se compensa · 4T → se devuelve» (azul, `trazo`, 2 líneas) | Cuatro cajas en fila (`nota` 1T · 2T · 3T · 4T); las tres primeras con «compensar», la cuarta en azul con «devolver» | 4 |
| 13-18,5 | «−600 + 200 = −400» | Bajo la fila, `trazo`: «2T: −600 €» → «3T: +200 € → pagas 0 €» → «Quedan −400 €» → flecha a la caja 4T «Pídelo aquí». Pequeño: «No se pierde: 4 años para compensarlo» | 5 |
| 18,5-21 | «Compruébalo» | `marco` con la grabación `impuestos-compensar`. Jorge `senala` al lado | 6 |
| 21-24 | «Guárdalo para tu primer 303 en negativo» | Vuelve la escena del principio: Jorge `relax` con la máquina; la nota dice «−400 € → en el 4T» | 7 |

### Grabación de la app (una, 2,5 s)

- `impuestos-compensar`: réplica local, cuenta de demo con estos apuntes de ejemplo en el libro (año 2026):
  - 2T: ingreso de base 2.000 € (IVA 420 €) y gasto «Máquina» de base 4.857,14 € (IVA 1.020,00 €) → IVA −600 €;
  - 3T: ingreso de base 2.000 € (IVA 420 €) y gasto de base 1.047,62 € (IVA 220,00 €) → +200 €.
- `/app/impuestos`, trimestre **3T**: se ve «Resultado del trimestre», la fila «IVA a compensar de trimestres
  anteriores» descontada y el resultado. Si el montador ve que la fila no sale así con estos datos, grabar el **2T**,
  donde el encabezado dice «En el 2T … el IVA salió a compensar:». No pasar al 4T si no hay datos en él. Tema claro.

### Piezas

Todas existen: `palito` (poses `contento`, `espera`, `triste`, `senala`, `relax`), `nota`, `trazo`, `tacha`,
`dibujo` (`movil`, `calendario`), `marco`, `app`. La máquina: rectángulos grises o se omite.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Devolución en el último periodo:** Ley 37/1992 del IVA, art. 115.Uno, versión vigente desde el 26-12-2008: derecho a
  «solicitar la devolución del saldo a su favor existente a 31 de diciembre de cada año en la autoliquidación
  correspondiente al último período de liquidación de dicho año». Excepción (art. 115.Dos y 116): el registro de
  devolución mensual; por eso el rótulo «régimen general».
  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740 (API: `…/BOE-A-1992-28740/texto/bloque/a115`).
- **Compensar 4 años:** misma ley, art. 99.Cinco, vigente desde el 31-10-2012: «el exceso podrá ser compensado en las
  declaraciones-liquidaciones posteriores, siempre que no hubiesen transcurrido cuatro años» (`…/bloque/a99`).
- Cuenta: 420 − 1.020 = −600; 420 − 220 = +200; 200 − 600 → paga 0 y quedan −400. 4.857,14 × 0,21 = 1.019,9994 →
  1.020,00; 1.047,62 × 0,21 = 220,0002 → 220,00.
- **Nokfi:**
  - encabezado «a compensar» en 1T-3T y «a devolver o compensar» en el 4T: `frontend/src/pages/finance/Taxes.jsx:58`
    (`refundKey`) y `:90`; textos en `frontend/src/i18n/es.js:1307-1308` y `:1315-1316`;
  - lo que queda de trimestres anteriores se descuenta: `Taxes.jsx:131-133`; texto «IVA a compensar de trimestres
    anteriores» en `es.js:1312` (y «Resultado del trimestre» en `:1313`); cálculo en el servidor (`previous_compensation`, usado también en
    `backend/services/ai/financeContext.js:108-109`);
  - ruta `/app/impuestos` en `frontend/src/App.jsx:121`.
- Nokfi no presenta el 303: «compruébalo», no «Nokfi lo pide por ti».

### Texto de la publicación (propuesta)

«¿El 303 te sale negativo en el 2T? No esperes la transferencia: en el 1T, 2T y 3T se compensa, y la devolución se
pide en el 4T. No se pierde. #autonomos #iva #modelo303»

### Texto para ElevenLabs

```
Hacienda le debe seiscientos euros a Jorge. Y no se los va a dar ahora.
Jorge se compró una máquina. Su IVA del segundo trimestre sale negativo. Y espera la transferencia en julio.
No llega.
En el primer, segundo y tercer trimestre, el IVA negativo se compensa. La devolución se pide en el cuarto.
En el tercero le salen doscientos a pagar: los compensa y paga cero. Le quedan cuatrocientos.
Y si en el cuarto sigue en negativo, ahí pide la devolución. No se pierde.
Compruébalo en Nokfi: te dice si este trimestre toca compensar o devolver.
Guárdalo para tu primer IVA en negativo.
```
