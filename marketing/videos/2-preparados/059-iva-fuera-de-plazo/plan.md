# 059-iva-fuera-de-plazo · plan

Código de la investigación: `b04`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b04 · Plan · S1 «Escena con truco», variante «Este es X: antes y después» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md` y `r021-plan.md`), con arco «Esta es Andrea. Antes… Ahora…».
  Piezas de M2 y la línea de meses (`meses`) en `con-voz.mjs`. Fondo blanco con suelo gris; acentos azul Nokfi; tacha
  gris oscuro `#3A4150`.
- **Tema:** plazos. **Problema (banco nº 4):** se pasa el plazo del 303 y, por miedo a «la multa», se espera a ver si
  Hacienda no lo nota. Si lo presentas tú antes de que te escriban, no hay multa: solo un recargo pequeño.
- **Regla de una línea:** «Preséntalo tú antes de que te escriba Hacienda: 1 % más 1 % por cada mes completo, sin
  multa.»
- **Personaje:** Andrea, fotógrafa (`palito` con una cámara dibujada), de boda en boda.
- **Diferencia con x028 («1 de febrero»):** allí, la fecha del plazo; aquí, qué pasa si se pasa. Fechas genéricas de
  un 3T.
- **Duración:** ≈ 24 s. **Nokfi:** 18,5-21 s (≈ 77-87 %), 2,5 s en `marco`.
- **Rótulo fijo** abajo: «303 a ingresar · sin requerimiento de Hacienda · ejemplo».

### Guion escena a escena (1080×1920)

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Esta es Andrea. Se le pasó el IVA.» | `palito` «Andrea» (pose `triste`) con un `dibujo: calendario` «23 DIC»; `nota` «Plazo del 3T: 20 de octubre» | 1 |
| 3-6 | «Antes: esconderlo» | Andrea `cruza`; `dibujo: papel` «303 · 800 €» se mete en un cajón (`vuela`) | 2 |
| 6-8,5 | «✗ ERROR» | `tacha` gris oscuro sobre el cajón; `bocadillo` pequeño: «A ver si cuela…» tachado; Andrea `sorpresa` | 3 |
| 8,5-13 | «Preséntalo tú: 1 % + 1 % por mes completo» (azul, `trazo`) | `meses`: oct · nov · dic, con marca en el 20 de octubre; se iluminan en azul 2 tramos completos (20 oct → 20 nov → 20 dic); `nota` «2 meses completos» | 4 |
| 13-18,5 | «800 € × 3 % = 24 €» | `trazo` escribe en una hoja: «1 % + 2 % = 3 % → 24 €». Debajo, otra `nota`: «Pagando a tiempo, −25 % → 18 €». Sin la palabra «multa»: «sin multa ni intereses» | 5 |
| 18,5-21 | «Para que no se te pase» | `marco` con la grabación `calendario-aviso`. Andrea `senala` al lado | 6 |
| 21-24 | «Ahora: guárdalo para el día que se te pase» | Andrea `contento` con el calendario; el cajón vacío | 7 |

### Grabación de la app (una, 2,5 s)

- `calendario-aviso`: réplica local, cuenta de demo, `/app/calendario`. Se ve la casilla **«Avisarme por email»** con
  «7 días y 1 día antes de cada plazo.» y, debajo, la lista de plazos del año con el 303. Activarla en la grabación.
  Tema claro.

### Piezas

- Existen: `palito` (poses `triste`, `cruza`, `sorpresa`, `senala`, `contento`), `dibujo` (`calendario`, `papel`),
  `nota`, `trazo`, `tacha`, `bocadillo`, `meses` (línea de meses con marcas, `piezas/con-voz/pagina.html:604`), `marco`, `app`.
- El cajón: un rectángulo gris con tirador (dibujo pequeño nuevo `cajon` en `DIBUJOS`) o, si no se quiere dibujo
  nuevo, la hoja cae fuera de cuadro con `vuela`.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Recargo:** Ley 58/2003 General Tributaria, art. 27, versión vigente desde el 11-07-2021.
  https://www.boe.es/buscar/act.php?id=BOE-A-2003-23186 (API: `…/BOE-A-2003-23186/texto/bloque/a27`):
  - 27.1: solo sin «requerimiento previo de la Administración» (de ahí «antes de que te escriba Hacienda»);
  - 27.2: «1 por ciento más otro 1 por ciento adicional por cada mes completo de retraso», y el recargo «excluirá las
    sanciones… y los intereses de demora». Pasados 12 meses, 15 % más intereses (no se dice en el vídeo);
  - 27.5: el recargo «se reducirá en el 25 por ciento» si se ingresa la deuda al presentar y el recargo en su plazo.
- **Plazo del 3T: 20 de octubre:** RD 1624/1992 (Reglamento del IVA), art. 71.4: «durante los veinte primeros días
  naturales del mes siguiente al correspondiente período de liquidación trimestral». Misma regla en las versiones de
  2019, 2024 y la que entra el 01-01-2027. https://www.boe.es/buscar/act.php?id=BOE-A-1992-28925 (`…/bloque/a71`).
- Cuenta: del 20-10 al 23-12 hay 2 meses completos (20-11 y 20-12) → 1 % + 2 % = 3 %; 800 × 0,03 = 24 €; 24 × 0,75 =
  18 €.
- **Nokfi:** aviso por email 7 días y 1 día antes de cada plazo: `backend/services/reminders.js:4-6` y `:17`
  (`LEADS = [7, 1]`); casilla en `frontend/src/pages/finance/FiscalCalendar.jsx:70`; textos en
  `frontend/src/i18n/es.js:1370` («Avisarme por email», «7 días y 1 día antes de cada plazo.»); ruta
  `/app/calendario` en `frontend/src/App.jsx:125`; disponible en todos los planes (`backend/routes/finance.js:222`,
  solo `requireLicense`). No decir que Nokfi presenta el 303: solo avisa.

### Texto de la publicación (propuesta)

«¿Se te pasó el 303? Preséntalo tú antes de que te escriba Hacienda: 1 % más 1 % por mes completo, sin multa ni
intereses. 800 € con 2 meses de retraso: 24 €, y 18 € si pagas a tiempo. Guárdalo. #autonomos #iva #modelo303»

### Texto para ElevenLabs

```
Esta es Andrea. Fotógrafa. Y se le pasó el IVA.
Antes, lo escondía en un cajón. A ver si cuela.
Error.
Preséntalo tú, antes de que te escriba Hacienda.
Es un uno por ciento, más otro uno por cada mes completo. Sin multa y sin intereses.
Ochocientos euros, dos meses tarde: un tres por ciento. Veinticuatro euros. Y si pagas a tiempo, dieciocho.
Para que no se te pase, Nokfi te avisa por email siete días antes. Y uno antes.
Guárdalo para el día que se te pase.
```
