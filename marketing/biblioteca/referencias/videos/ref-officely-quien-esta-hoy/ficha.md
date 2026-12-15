# Officely: pregunta → app en portátil 3D, azul suave y un orbe de luz

| Dato | Valor |
|---|---|
| Enlace | — (lo dejó Mario sin enlace) |
| Archivo original | `videoreferencia02.mp4` |
| Cifras | 49 s · 640×360 (16:9) · 30 fps · −14 LUFS · voz en inglés |
| Cómo se ha visto | archivo que dejó Mario el 2026-12-15 (sin enlace); hoja de 16 fotogramas, cortes con ffmpeg y voz con Whisper |

## Por qué funciona

Arranca con la pregunta del dolor («Who’s actually in today?») rodeada de etiquetas flotantes, la convierte en un chat de Slack lleno de respuestas y salta a la solución en un portátil 3D que gira. Transiciones de cámara (círculo que barre, desenfoque de movimiento) en vez de cortes; un orbe azul en espacio oscuro marca el cambio de acto.

## Desmontaje

| s | Plano | Cómo se edita |
|---|---|---|
| 0-4 | pregunta grande + etiquetas que orbitan | texto palabra a palabra; etiquetas con parallax |
| 4-9 | buscador → chat de Slack con 46 respuestas | la caja se transforma en ventana |
| 9-12 | orbe azul sobre noche → logo | cambio de luz como corte de acto |
| 12-25 | portátil 3D con la app; rejilla de caras | cámara que gira; zoom a la tarjeta |
| 25-40 | check-in con el plano de la oficina, tarjetas de cifras | tarjetas que salen del portátil |
| 40-49 | «10 minutes to go live» con un dial, logo | números que giran como un reloj |

## Ojo

Usa caras (rejilla de fotos): eso no. El orbe de luz como «aquí entra la IA» sí.

## Cómo pasarlo a Nokfi

El orbe que se enciende en negro para marcar «y entonces entra Nokfi», y el portátil 3D con la app real (en Blender, estilo Cine).
