# 063-pago-en-efectivo · plan

Código de la investigación: `b03`. Lo que sigue se ha juntado de la ficha, el plan y las notas de montaje originales.

## 2 · Preparación (plan de edición aprobado)

## b03 · Plan · S1 «Escena con truco», variante «Todos tenemos ese…» (con voz)

- **Modelo:** S1 · Escena con truco (ver `r017-plan.md`), con gancho de identidad: «Todos tenemos ese cliente que
  dice "te lo pago en mano"». Piezas de M2 en `con-voz.mjs`. Fondo blanco con suelo gris; acentos azul Nokfi; tacha
  gris oscuro `#3A4150`. El sobre de dinero es el `dibujo: sobre` (sin billetes de colores).
- **Tema:** cobros. **Problema (banco nº 3):** el cliente quiere pagar en efectivo 1.200 € y se propone partirlo en dos
  pagos de 600 € «para que no pase de mil». Prohibido, y la multa la pueden pagar los dos.
- **Regla de una línea:** «Si uno de los dos es autónomo o empresa, de 1.000 € para arriba, nada en efectivo. Y
  partirlo no vale.»
- **Personaje:** Sergio, reformista (`palito` con casco dibujado), termina un baño. El cliente sale solo como
  `bocadillo` desde la puerta (sin cuerpo, sin manos).
- **Duración:** ≈ 24 s. **Nokfi:** solo de palabra, 18,5-20,5 s (≈ 77-85 %). **Sin grabación:** Nokfi no avisa del
  límite del efectivo (la factura admite «Efectivo» como forma de pago), así que no se enseña nada que lo sugiera.
- **Rótulo fijo** abajo: «Una de las partes es autónomo o empresa · ejemplo».

### Guion escena a escena (1080×1920)

| t (s) | Título (440-600), exacto | Escena (600-1500) | Voz |
|---|---|---|---|
| 0-3 | «Todos tenemos ese cliente que dice "te lo pago en mano"» (2 líneas) | `palito` «Sergio» (pose `contento`) junto a un baño dibujado a línea (rectángulos grises); `bocadillo` desde la derecha: «1.200 €, en mano y sin líos». Un `dibujo: sobre` aparece con `anim: cae` | 1 |
| 3-7 | «¿Y si lo partimos?» | Sergio pose `habla`; el sobre se parte en dos sobres (`vuela`) con `nota` «600 €» y «600 €» | 2 |
| 7-9 | «✗ NO VALE» | `tacha` gris oscuro cruzando los dos sobres; Sergio `sorpresa`; temblor | 3 |
| 9-14 | «≥ 1.000 € → nada en efectivo» (en azul, `trazo`) | Los sobres vuelven a juntarse; `nota` debajo: «Los pagos partidos se suman: 600 + 600 = 1.200» | 4 |
| 14-18,5 | «Multa: 25 % → 300 €» | `trazo` escribe «1.200 × 25 % = 300 €» en una hoja (`dibujo: papel`); dos `nota` debajo, separadas: «La paga el que paga» · «… o el que cobra» | 5 |
| 18,5-20,5 | «Mejor por transferencia» | Sergio `senala` a una hoja de factura dibujada con «Forma de pago: Transferencia · IBAN». Solo dibujo, sin captura de la app | 6 |
| 20,5-24 | «Etiqueta al que siempre dice "te lo pago en mano"» | Vuelve la escena del principio: el `bocadillo` del cliente cambia a «Vale, te hago una transferencia»; Sergio `contento` | 7 |

### Grabación de la app

Ninguna. Nokfi solo de palabra (bloque 6).

### Piezas

Todas existen: `palito` (poses `contento`, `habla`, `sorpresa`, `senala`), `bocadillo`, `dibujo` (`sobre` con `anim:
'cae'` y `vuela`, `papel`), `nota`, `trazo`, `tacha`. El baño se dibuja con rectángulos grises o se omite si estorba.

### Fuentes y comprobaciones (leídas en el BOE el 2026-12-05)

- **Ley 7/2012, art. 7**, versión vigente desde el 11-07-2021. https://www.boe.es/buscar/act.php?id=BOE-A-2012-13416
  (API: `…/BOE-A-2012-13416/texto/bloque/a7`):
  - Uno.1: «No podrán pagarse en efectivo las operaciones, en las que alguna de las partes intervinientes actúe en
    calidad de empresario o profesional, con un importe **igual o superior a 1.000 euros**» (10.000 € si paga un
    particular sin domicilio fiscal en España: no se menciona);
  - Uno.2: «se sumarán los importes de todas las operaciones o pagos en que se haya podido fraccionar»;
  - Dos.2: «Tanto el pagador como el receptor responderán de forma solidaria»;
  - Dos.5: «multa pecuniaria proporcional del 25 por ciento» de lo pagado en efectivo, salvo reducción (apartado
    Tres.5). Por eso la voz dice «una multa del veinticinco por ciento», no «siempre 300 €».
- Cuenta: 600 + 600 = 1.200; 1.200 × 0,25 = 300 €.
- **Nokfi (solo de palabra):** la factura lleva la forma de pago y, si es transferencia, el IBAN: método por defecto
  `transfer` con el IBAN del perfil (`frontend/src/pages/finance/InvoiceEditor.jsx:59` y `:92`); el PDF imprime «Forma
  de pago» e «IBAN» (`backend/services/invoicing/pdf.js:33`, `:35` y `:289`). No hay aviso del límite del efectivo:
  no decir que «Nokfi te avisa».

### Texto de la publicación (propuesta)

«¿1.200 € en efectivo partidos en dos pagos de 600? No vale: se suman. Si uno de los dos es autónomo o empresa, de
1.000 € para arriba nada en efectivo, y la multa (25 %) la puede pagar cualquiera de los dos. #autonomos #reformas
#efectivo»

### Texto para ElevenLabs

```
Todos tenemos ese cliente que dice: te lo pago en mano.
Mil doscientos euros, en un sobre. ¿Y si lo partimos en dos pagos de seiscientos?
No vale.
Si uno de los dos es autónomo o empresa, de mil euros para arriba, nada en efectivo.
Y si lo partes, se suma. Seiscientos más seiscientos son mil doscientos.
La multa es del veinticinco por ciento: trescientos euros. Y la puede pagar el que paga o el que cobra.
Mejor una transferencia. En Nokfi, la factura ya lleva tu IBAN.
Etiqueta al que siempre dice: te lo pago en mano.
```
