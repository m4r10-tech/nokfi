# 080 · Te llegan mil doscientos cuarenta

Método 2 (vídeo → réplica) de `biblioteca/referencias/videos/ref-quadralo-lucia-factura`, estilo Motion a medida, voz ElevenLabs, 24 s, 8 frases.
Mario: «copia las animaciones tal cual, todo igual». Sin caras; solo funciones que existen; cifras de la cuenta de demo.

## Parte 1 · Desmontaje y réplica

| Referencia | Réplica en Nokfi |
|---|---|
| persona 3D en su escritorio | el mismo despacho ilustrado con la silla vacía (sin personaje) |
| titular fijo «Factura 2.000 € / Le llegan 1.240 €» | «Facturas 2.000 € / Te llegan 1.240 €» |
| la cifra baja con cada descuento | 2.000 → 1.700 (retención 15 %) → 1.600 (programas y ordenador) → 1.240 € (cuota) |
| la factura con la retención | FAC-0112: base 2.000, IVA +420, retención −300, total 2.120 € |
| tarjetas Hacienda y Seguridad Social abajo | Hacienda 300 €, Gastos 100 €, Seg. Social 360 € |
| «Mándaselo a ese amigo…» y marca | igual, con nokfi y «Haz tus cuentas en nokfi.app» |

## Cuentas (con fuente)

Factura 2.000 € + IVA 21 % 420 € − retención 15 % 300 € = 2.120 € al banco; el IVA es de Hacienda (va al 303).
Rendimiento 2.000 − 100 = 1.900 €; menos el 7 % de gastos genéricos = 1.767 € → tramo 1.700-1.850 €, base mínima
1.143,79 € × 31,50 % = 360,29 € de cuota (Orden PJC/297/2026; `frontend/src/utils/spainRates.js`).
2.000 − 300 − 100 − 360 = 1.240 €.

## Voz

Texto en `textos-voz/080-te-llegan-mil-doscientos-cuarenta.txt` (una frase por bloque). Con el audio: `fabrica/voz/partir_audio.py 080`, `"voz": true` en
el guion, quitar `"total"` y volver a montar; los bloques se colocan solos con los tiempos de cada frase.
