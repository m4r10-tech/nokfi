# A8 · «4 cosas que miro antes de pagar» (r028) · montado 2026-12-06

- **Vídeo:** `marketing/redes/salida/PILOTOS/r028-antes-de-pagar/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (4,4 s: check 1 con el sello «Ya pagada»), texto `texto.txt` (cita a INCIBE).
- **Guion:** `marketing/redes/video/guiones/r028-antes-de-pagar.json` (`a1.mjs`, sin voz). Escenas `inspeccion` (intro, 4 checks, regla, nokfi, cierre) con los tiempos del plan.
- **Código:** escena `inspeccion` en `a1-piezas2.js` (mini lista que se marca, factura «Alquiler Local SL · A-3», pruebas extracto/sobre/cuenta/correo, óvalo azul sobre el campo, sello «⚑ ALERTA» que cae debajo de la factura con temblor, teléfono que vibra junto al sello). Opción nueva `revela` en `textos()` de `a1-pagina.html` (títulos largos se descifran más deprisa; sin `revela` todo sigue igual en A1-A4).
- **Música:** Music Promotion (MiroMaxMusic, Pixabay) desde 41,04 s (un golpe fuerte cae en el 0,8); pulso visual 0,51 s (≈ 118 BPM).
- **Nokfi (20,0-22,4):** tarjeta con el ejemplo de `check_action` de `docs/api.md` (verdict `block`, `already_paid`, «Esta factura ya consta como pagada.»), los cuatro motivos reales como chips y «Nokfi solo revisa: no paga ni frena un pago hecho fuera». Sin grabación (como pide el plan).

## Comprobado
- Duración 25,6 s; −14,0 LUFS integrado (sin música −16,0), LRA 0,6; sin negros.
- Hojas de fotogramas del vídeo final (18) y 8 fotos `--foto`: nada superpuesto; el sello queda debajo de la factura y el teléfono a su izquierda sin tocarlo; títulos arriba; rótulo «Ejemplo inventado · consejo de seguridad, no norma» en una línea.
- Cuentas: 500 + 105 = 605; el 650 es el error a propósito. IBAN siempre enmascarado (····1234 / ····9876).
- Primer montaje: la regla (18,4-20,0) seguía con letras revueltas en el 19,6 → añadida la opción `revela` y vuelto a montar; ahora se lee entera desde ≈ 19,1.

## Pendiente / dudas
1. La tarjeta de código (26 px) se lee justa en el móvil.
2. En la intro el título tarda ~1 s en fijarse (efecto de descifrado del A1).
