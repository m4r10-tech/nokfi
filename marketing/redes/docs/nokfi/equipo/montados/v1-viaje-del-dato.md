# V1 · «El viaje del dato» (r003) · montado 2026-12-05

- **Vídeo:** `marketing/redes/salida/PILOTOS/v1-viaje-del-dato/video.mp4`; portada `portada.png`, texto `texto.txt`, título `titulo.txt`.
- **Guion:** `marketing/redes/video/guiones/v1-viaje-del-dato.json` (`editor4.mjs`, `"piezas":"v3"`, biblio `a1`, tema oscuro).
- **Voz:** `video/voz/v1-viaje-del-dato.wav` sin tocar. **Música:** `2-bit-shift` a 0,1.
- **Piezas nuevas** (archivo nuevo `marketing/redes/video/herramientas/editor4-piezas3.js`, se carga después de `piezas2` solo en v3):
  `nucleo`, `rejilla3d` (suelo con perspectiva que sigue a la cámara) y `viaje` (el mundo por donde va el dato: núcleo → puerta
  con huella de la clave → panel de comprobación → capas de cálculo → tique final). Todo dentro de la ventana 600-1500.
- `editor4.mjs`: carga `piezas3` y dos efectos nuevos (`clic`, `subida`). `editor4-pagina.html`: un elemento con `"demo": true`
  pone el rótulo «Datos de ejemplo» aunque no haya app (V1 no tiene grabación de la app salvo el cálculo de IVA).
- Grabación de la app: `iva` de la biblio `a1` (enlaces simbólicos `salida/video/_biblio-hd/a1/oscuro/iva.mp4|json → ../iva.*`).

## Comprobado
- Duración 45,4 s; −15,6 LUFS integrado, LRA 2,8; blackdetect sin negros.
- 20 fotogramas del vídeo final mirados y unas 40 fotos con `--foto` (entradas, vuelos de cámara, puerta, capas, tique).
- Subtítulos contra la voz (Whisper): «artificial» en 2,5 s, «210.» en 25,5 s, «factura» en 35,3 s; coinciden.
- `--solapes`: 9 avisos, todos FUERA pasajeros (el tique entrando y etiquetas saliendo durante el alejamiento final).
- Claves: solo la huella dibujada, ninguna clave en pantalla.

## Cambios respecto al plan / dudas
1. Subtítulos 1, 3 y 8 siguen lo que dice la voz: «…agente de inteligencia artificial…», «…clave de la API.» y
   «1.210 € con IVA. Base, 1.000. IVA, 210.».
2. Cierre: «Cuentas comprobadas / **para tu agente de IA**», pie «Claves reales en Pro y Max · prueba en cualquier plan».
3. Rótulo «Datos de ejemplo» durante todo el vídeo.
4. Pequeños defectos: el paquete roza el borde de arriba de la puerta un instante al moverse (27,8 s y 32,0 s), y la vista
   general del final queda pequeña.
