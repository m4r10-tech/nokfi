**DESCARTADO (revisor, 2026-12-08):** mismo tema y regla que g1 y r051 (n8n: una factura por pedido pagado), y su estilo (motion de interfaz oscuro con tarjetas 3D) es el más cercano al futurista/hacker; r051 cuenta lo mismo en un estilo más distinto.

# r047 · «¿Todavía metes los datos a mano?»: queja tipográfica → la IA extrae → aprobado → «ahorra tiempo» (motion de interfaz, sin voz) · encargo B

## Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/watch?v=wwIt5ZvROrs` «SaaS Demo Video Example for Fintech Companies» (anuncio de iBanPay, de iBanFirst) | Zelios - Animated Video Production (20,9 k suscriptores) | 303.255 | 2025-09-19 | 48 s |

Pieza de portafolio de un estudio de motion para una fintech (pagos a proveedores con IA). Visto en la hoja de
fotogramas (≈1 por segundo), sin sonido; los textos se leen en pantalla. **Sin personas** (solo un avatar diminuto en
una lista de aprobadores). Es la referencia que **une los dos encargos**: empieza con la queja y acaba en «Save time».

## Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-6 s | Fondo morado oscuro; texto que se escribe con cursor: «Still manually entering payment details?!» mientras detrás se apilan facturas borrosas | **Queja tipográfica** con máquina de escribir; desenfoque de profundidad |
| 6-9 s | «Meet» → logo con brillo → «AI-powered payment assistant» | Revelación del producto con resplandor |
| 9-15 s | «Send one or multiple invoices» → botón «New mail» enorme → ventana de correo inclinada en 3D | **Botón gigante** que se pulsa; ventana con perspectiva |
| 15-24 s | «It extracts all key details»: la factura entra en un marco con esquinas y los datos se rellenan | **Marco de escáner** (cuatro esquinas) sobre el documento |
| 24-33 s | Transición a fondo **claro**; «Time for a quick check» con una estrella; panel con «Draft» y un cursor | Cambio oscuro → claro = del problema a la calma |
| 33-39 s | Formularios que se solapan en 3D; «Send for approval» | Tarjetas que se apilan |
| 39-42 s | Lista de aprobadores con checks verdes; «Payment approved» | **Checks que se encienden uno a uno** |
| 42-45 s | Círculo que se completa: «Payment sent» | Anillo de progreso |
| 45-48 s | «Save time. Avoid errors.» «Stay in control» → logo | Tres beneficios tipográficos, fondo claro |

## Estilo visual
Interfaz recreada en vectores (no grabación), tarjetas flotando con sombra suave, gradiente oscuro → claro, tipografía
grande sin rejilla ni código. Distinto del A1 (no hay texto que se descifra ni rejilla).

## Por qué engancha
- La primera frase es **la queja del espectador en forma de pregunta** y se escribe delante de él.
- Cada paso del flujo es una sola acción visible (enviar, extraer, revisar, aprobar, pagado).

## Cómo se aplicaría a Nokfi (sin voz, modelo A con estilo nuevo «claro»)
«¿Todavía haces una factura por cada pedido?» → flujo de n8n con el nodo de Nokfi: **pedido pagado → Invoice › Issue
→ Download PDF → correo al cliente** (caso de uso escrito en `integrations/n8n/README.md`, «Invoice every paid order»;
emitir no gasta IA ni cuota; `Idempotency-Key` con el id del pedido: el mismo pedido no crea dos facturas en 30 días).
Fondo oscuro en la queja y **claro** desde la solución; cierre: «Pedido pagado. Factura hecha. PDF enviado.» y «Claves
reales en Pro y Max · pruébalo con `nk_test_`». Grabación real del Playground o de la factura de prueba (`TEST-`) en
una tarjeta, 2-3 s.

## Riesgos
- No decir «la IA» para emitir: emitir es sin IA (reglas fijas). La IA solo entra si se lee una factura recibida
  (`Invoice › Extract`, gasta crédito).
- No reproducir el diseño de iBanFirst ni su morado: colores Nokfi.
