# A9 · «Coge tu calculadora» (r029) · montado 2026-12-06

- **Vídeo:** `marketing/redes/salida/PILOTOS/r029-coge-tu-calculadora/video.mp4` (con música) y `video-sin-musica.mp4`; portada `portada.png` (12,0 s: «Del tirón: × 1,06» con 1.060), texto `texto.txt`.
- **Guion:** `marketing/redes/video/guiones/r029-coge-tu-calculadora.json` (`a1.mjs`, sin voz). Escenas `calculadora` (entra, 1000, × 1,21 =, − 150 =, C 1000 × 1,06 =, etiqueta «210 € · IVA → Hacienda», × 1,14 =), `ventana` con la grabación y `final`.
- **Código:** escena `calculadora` en `a1-piezas2.js`: calculadora dibujada (sin marca ni manos) que simula las teclas de verdad (la pantalla sale de la cuenta, no está escrita a mano); cada tecla encendida ≥ 0,16 s; `clic` por tecla y `ding` en el «=».
- **Grabación nueva:** `salida/video/_biblio-hd/a1/calc-ret-15.mp4|json` (réplica local, cuenta de demo, `/app/calculadoras?c=irpf`, base 1000, IVA 21 %, retención 15 %; marca `res`). Lupa sobre «Total a cobrar 1.060,00 €». En la misma sesión: `calc-ret-7` (para r023) y `factura-emitida` (para r022). Guion de grabación: `marketing/redes/video/guiones/a1-calc-hd.json`.
- **Música:** Bit Shift desde 105,55 s (tramo distinto de A1-A4 y r026).

## Comprobado
- Duración 24,0 s; −14,7 LUFS integrado (sin música −16,0), LRA 2,2; sin negros.
- Hojas de fotogramas (18) y 9 fotos `--foto`: pantallas 0 → 1.000 → 1.210 → 1.060 → 1.060 → 1.140 y final 1.060; etiqueta del IVA bajo la calculadora sin tocarla; rótulo en una línea. Nada superpuesto.
- Cuentas: 1.000 × 1,21 = 1.210; 1.210 − 150 = 1.060 = 1.000 × 1,06; 1.000 × 1,14 = 1.140. No se dice «850 € son tuyos».

## Pendiente / dudas
1. En «¿Retención del 7 %?» la calculadora ya empieza en 1.000 (no se teclea la base) para que el resultado se vea ≥ 0,6 s.
2. La etiqueta «210 € · IVA → Hacienda» queda a ~10 px de la calculadora y a ~30 px del rótulo: no se tocan, pero va justa.
3. El rótulo (22 px) es pequeño en el móvil.
