# 067-sin-nif-400 · plan

Código de la investigación: `b10`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b10 · Plan · S2 «Reto: comenta antes de mirar» (con voz)

- **Modelo:** S2 · Reto con respuesta trampa (ver `r018-plan.md`): pregunta arriba, tres tarjetas, las trampas se
  tachan, la buena se ilumina en azul y al final un segundo caso sin resolver. Fondo marino `#0B1A33`, tarjetas blancas
  (texto marino), la buena en azul `#2F7FE0` con texto blanco. Personaje dibujado con nombre abajo a la izquierda.
- **Tema:** facturas. **Problema (banco nº 10):** el cliente particular dice «no me pongas mis datos» y se le hace un
  tique de cualquier importe. Sin los datos del cliente solo vale la factura simplificada, y tiene tope.
- **Regla de una línea:** «Sin los datos del cliente, factura simplificada solo hasta 400 € con IVA.»
- **Personaje:** Leo, diseñador gráfico (`palito` con una carpeta), hace un logo para la panadería de un vecino. Se
  cambia la escena del banco (técnico de lavadoras a domicilio) porque los **servicios a domicilio** tienen tope de
  3.000 € (RF art. 4.2 c): el ejemplo sería falso. El diseño de un logo no está en la lista del art. 4.2.
- **Gancho (0-3 s):** la pregunta y las tres opciones a la vez.
- **Duración:** ≈ 24 s. **Nokfi:** 18,5-21 s (≈ 77-87 %), 2,5 s de grabación dentro de un `movil` dibujado.
- **Rótulo fijo** abajo (y≈1530, 34 px, gris): «Caso general · ejemplo».

### Guion escena a escena (1080×1920)

Zonas: subtítulos 290-420; título 440-600; escena 600-1500. Nada se toca (`--solapes`).

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Sin los datos del cliente, ¿hasta cuánto puedes facturar?» (2 líneas, 72 px) | `opciones`: tres tarjetas apiladas (860 × 170, y 700 / 900 / 1100): «A · Sin límite», «B · 1.000 €», «C · 400 €». Leo (`palito`, pose `espera`) abajo a la izquierda (y 1250-1480), fuera de las tarjetas | 1 |
| 3-5 | «Comenta antes de mirar» | `cuenta` (cuenta atrás 3-2-1) pequeña a la derecha (y≈1330), sin tocar las tarjetas | 2 |
| 5-8 | «A ✗ · B ✗» | `tacha` gris oscuro `#3A4150` sobre A y B, que bajan al 40 %; Leo `sorpresa` | 3 |
| 8-12 | «C · 400 € con IVA» | La C se ilumina en azul y crece un 6 %; debajo, `nota`: «Factura simplificada (tique)» | 4 |
| 12-15,5 | «400 = 330,58 + 69,42» | Las tarjetas se van; `trazo` escribe en una hoja (`dibujo: papel`): «Base 330,58 € + IVA 69,42 € = 400 €», cifras en azul `#1456A2` | 5 |
| 15,5-18,5 | «Más de 400 € → nombre, NIF y domicilio» | `bocadillo` del cliente desde un `dibujo: movil`: «No me pongas mis datos». Debajo, `nota`: «Logo · 450 € → factura completa» con flecha `trazo` a tres casillas «Nombre · NIF · Domicilio» | 6 |
| 18,5-21 | «Nokfi no te deja pasar» | `movil` con la grabación `factura-400` (2,5 s). Leo `senala` al lado, sin tocar el móvil | 7 |
| 21-24 | «¿Y en un bar? Comenta» | Tarjeta grande con «¿Y en un bar?» y «Respuesta en la descripción». Leo `contento` | 8 |

Respuesta del reto (texto de la publicación): «En bares y restaurantes, el tope de la simplificada sube a 3.000 € con
IVA (RD 1619/2012, art. 4.2 e). También en tiendas, peluquerías, taxis y servicios a domicilio, entre otros.»

### Grabación de la app (una, 2,5 s)

- `factura-400`: réplica local, cuenta de demo (`backend/scripts/demo-account.js`), `/app/facturas/nueva`. En
  «Cliente», elegir **«Sin cliente»**; una línea «Diseño de logotipo», precio **371,90**, IVA 21 % (total 450,00 €).
  Se ve debajo del total, en color de aviso: «Sin NIF del cliente solo se puede emitir una factura simplificada de
  hasta 400 € IVA incluido.» No pulsar «Emitir». Tema claro, sin datos personales.

### Piezas

- Existen: `palito` (poses `espera`, `sorpresa`, `senala`, `contento`), `tacha`, `nota`, `trazo`, `dibujo` (`papel`,
  `movil`), `bocadillo`, `movil`, `cuenta` (cuenta atrás, `piezas/con-voz/v2.js`), `app`.
- **Falta `opciones`** (la misma pieza nueva de `r018-plan.md`): tarjetas apiladas con `pasos` `{ en, tacha: [i] }`,
  `{ en, buena: i }`. Si se monta antes r018, se reutiliza.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Tope de 400 €:** RD 1619/2012 (Reglamento de facturación), art. 4.1 a), versión vigente desde el 01-07-2021:
  simplificada «Cuando su importe no exceda de 400 euros, Impuesto sobre el Valor Añadido incluido».
  https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696 (API: `…/BOE-A-2012-14696/texto/bloque/a4`).
- **3.000 € en bares (llamada):** mismo art. 4.2 e) «Servicios de hostelería y restauración prestados por
  restaurantes, bares, cafeterías…»; 4.2 c) «Ventas o servicios a domicilio del consumidor» (por eso se cambió la
  escena).
- **Factura completa: nombre, NIF y domicilio del destinatario:** RF art. 6.1 c), d) 3.º y e), versión vigente desde
  el 07-12-2023 (`…/texto/bloque/a6`).
- Cuenta: 400 ÷ 1,21 = 330,578… → 330,58 €; 400 − 330,58 = 69,42 €. Grabación: 371,90 × 0,21 = 78,10; 371,90 + 78,10
  = 450,00 €.
- **Nokfi:**
  - tope en el servidor: `backend/services/invoicing/model.js:42` (`SIMPLIFIED_MAX = 400`) y `:201` (rechaza una F2 de
    más de 400 €); mensaje en `backend/services/invoicing/index.js:21`;
  - aviso en pantalla: `frontend/src/pages/finance/InvoiceEditor.jsx:255` (se muestra si no hay NIF y el total pasa de
    400); opción «Sin cliente» en `:155` y `frontend/src/i18n/es.js:1060`; texto del aviso en `es.js:1161`;
  - ruta `/app/facturas/nueva` en `frontend/src/App.jsx:120`. La facturación está en todos los planes
    (`backend/routes/invoicing.js:41`, solo `requireLicense`).
- Ojo: Nokfi aplica 400 € a todos (no distingue el art. 4.2). Por eso la grabación es el caso general, como el vídeo.

### Texto de la publicación (propuesta)

«Sin los datos del cliente, ¿hasta cuánto puedes facturar? 400 € con IVA. Más, factura completa con nombre, NIF y
domicilio. ¿Y en un bar? 3.000 €. #autonomos #facturas #factura»

### Texto para ElevenLabs

```
Sin los datos del cliente, ¿hasta cuánto puedes facturar?
Comenta antes de mirar.
Sin límite: no. Mil euros: tampoco.
Cuatrocientos euros. Con el IVA incluido.
Eso es una factura simplificada: un tique.
Leo hace un logo de cuatrocientos cincuenta. Y el cliente le dice: no me pongas mis datos.
Pues no puede. Pasa de cuatrocientos: necesita su nombre, su NIF y su domicilio.
En Nokfi, si no hay NIF y pasas de cuatrocientos, te avisa antes de emitirla.
Ahora tú: ¿y en un bar? Respuesta en la descripción.
```
