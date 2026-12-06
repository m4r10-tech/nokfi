# Posibles fallos de la app vistos por el equipo de vídeos (sin arreglar: decide Mario)

2026-12-05, investigador del banco de problemas (sin comprobar a fondo):
1. Factura a empresa de la UE con IVA 0 % (opción N2): imprime «Operación no sujeta por reglas de localización»; el
   Reglamento de facturación (art. 6.1.m) pide la mención «inversión del sujeto pasivo» cuando corresponde.
2. Tarifa plana en la calculadora de cuota: 80 € en `frontend/src/utils/spainRates.js:30`; el BOE fija esa cifra para
   2023-2025. Falta comprobar la de 2026.
3. Facturas de gasto metidas tarde: sin comprobar si Impuestos las cuenta en el trimestre de su fecha o en el actual.
