# r029 · «Coge tu calculadora»: el truco con números que el espectador hace a la vez, sin voz

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/GieZqJVcyqo | Stationery Pal | **18 M** | 2024-09-27 | 18 s |
| https://www.youtube.com/shorts/PnPa5JmX29g | Magic with harshit | 62 M | 2024-10-28 | 20 s |
| https://www.youtube.com/shorts/v-Xeo-850ns | MLT Magic Tricks | 12 M | 2022-02-02 | 39 s |

Se vieron las hojas de imágenes públicas (1 fotograma por segundo), sin sonido. Stationery Pal **no enseña caras**, solo
manos y una calculadora de móvil en primer plano. Los otros dos salen con personas: solo valen como prueba de que el
formato funciona.

## Mecánica segundo a segundo (GieZqJVcyqo)
| s | Qué pasa |
|---|---|
| 0-2 | Calculadora de móvil sobre una mesa. Rótulo amarillo arriba: «Let me show you some magic!». |
| 2-5 | «Enter six 6s»: se teclea 666.666. |
| 5-9 | «This is 9.» / «This is 6.»: dos móviles, cada uno con su número; se juntan. |
| 9-14 | Se repite con otro número («And then?»). |
| 14-18 | Resultado: 999.999. Rótulo «What???» en rojo y una cara de meme pegada (no se copia). |

Patrón: **orden corta arriba → se teclea → resultado sorprendente**, en 15-20 s, con el teclado siempre a la vista.

## Por qué engancha
- **Participación:** el espectador saca su calculadora y lo prueba (más tiempo de visionado, y se vuelve a ver para
  comprobarlo).
- El resultado es una cifra «redonda» o inesperada que se recuerda.
- Se entiende sin sonido: las órdenes están escritas.

## Voz
**Sin voz.** Rótulos de orden arriba («Teclea…», «Ahora ×…») y el «clic» de cada tecla.

## Cómo se aplicaría a Nokfi
**Problema:** el autónomo profesional manda una factura de 1.000 € a una empresa y no sabe cuánto le va a llegar al
banco (ni que de eso no todo es suyo).

**Regla de una línea:** «Factura a empresa con 21 % de IVA y 15 % de retención: te llega la base × 1,06.»

Calculadora **dibujada** (genérica, sin marca), en primer plano, con margen:
1. «Coge tu calculadora.» → «Teclea lo que cobras por un trabajo» → 1.000.
2. «× 1,21 (el IVA)» → 1.210.
3. «− 150 (la retención del 15 % de 1.000)» → **1.060**. Rótulo: «Esto es lo que te ingresa el cliente.»
4. Atajo: «O del tirón: 1.000 × 1,06» → 1.060. Golpe y brillo.
5. Giro, al 75 %: «Y de esos 1.060 €, 210 € son de Hacienda (tu 303).» De la cifra se separan 210 € con la etiqueta «IVA · de Hacienda».
6. Al 80 %, 2 s: la calculadora de retención de Nokfi con base 1.000, IVA 21 %, retención 15 % → «Total a cobrar 1.060 €»
   (`frontend/src/components/calculators.jsx`, `IrpfCalc`; etiqueta `calc.irpf.toCollect` = «Total a cobrar»).
7. «Envíaselo a quien acaba de mandar su primera factura.»

Cuentas: 1.000 × 0,21 = 210; 1.000 × 0,15 = 150; 1.000 + 210 − 150 = 1.060 = 1.000 × 1,06. La retención (150 €) es un
adelanto de tu IRPF que ingresa el cliente.

## Riesgos
- Rótulo fijo de alcance: «profesional · cliente empresa · retención del 15 %» (con el 7 % de los nuevos sería × 1,14).
- No repetir el truco de r017 (sacar el IVA de un total con ÷ 1,21) ni el de b06 (retención a particulares).
- No poner «850 € son tuyos»: aún falta el IRPF del año. Solo «210 € no son tuyos».
