# 071 · Las vencidas se reclaman solas

Método 2 (vídeo → réplica) de `biblioteca/referencias/videos/ref-clipbel-pagas-si-funciona`, estilo Motion a medida,
voz de ElevenLabs en español (la locuta Mario), 23 s sin voz. Mario: «copia las animaciones tal cual, todo igual».

## Parte 1 · Desmontaje (fotogramas a 4 por segundo)

| s | Referencia | Réplica en Nokfi |
|---|---|---|
| 0-2,5 | «Con los anuncios pagas / por que te vean»; la factura de impresiones se alarga hacia abajo, el total sube en rojo y llueven $ en diagonal | «Con el Excel, las facturas / se quedan sin cobrar.»; la lista «Facturas · Sin cobrar» se alarga, el total sube en rojo, llueven € |
| 2,5-3 | tachón rojo en diagonal, todo se desenfoca y sale | igual |
| 3-5 | marca que se descubre de izquierda a derecha; «Con nosotros, / solo cuando te ven / *de verdad.*» | «Con Nokfi, / se reclaman / *solas.*» + marca de Nokfi |
| 5 | destello blanco | igual |
| 5-9,5 | «Cada clip pasa / *un filtro.*»; línea con brillo verde; móviles que caen en arco: los buenos se quedan encima con borde verde y check, los malos caen debajo, oscuros, «0 $» | «Cada factura pasa / *un control.*»; facturas que caen: las cobradas encima («cobrada»), las vencidas debajo («vencida») |
| 9,5-11,5 | la línea sube, etiquetas negras «Normas de tu campaña · Mínimo de visitas»; «¿No llega? / No cuesta nada.» | etiquetas «Aviso a los 7 días · a los 30 · a los 60» (función real de Cobros); «¿No te paga? / Le escribe Nokfi.»; las vencidas pasan a «reclamada» |
| 11,5-13 | cinco en fila, «Solo pagas lo que funciona.» | cinco reclamadas, «Tú solo esperas el ingreso.» |
| 13-18 | «Caso más reciente», cifra que baja a saltos (8,00 → <0,09 $) y curva que se dibuja | «Vencido sin reclamar · cuenta de demo»: 1.161,60 € (dato de la grabación de Cobros) → 0,00 € y la curva |
| 18-23 | destello; «Escríbenos / CLIPS», tarjeta de DM con el botón, píldora negra y marca | «Pruébalo / GRATIS», tarjeta con nokfi.app y el botón «Empezar», píldora «14 días gratis en nokfi.app» (plan mini, `docs/proyecto.md`) y marca |

Tipografía: Plus Jakarta (palo seco negrita) + Instrument Serif cursiva para la palabra que importa. Fondo claro con
cuadrícula y viñeta, como la referencia.

## Voz

Texto en `textos-voz/071-las-vencidas-se-reclaman-solas.txt` (7 frases, una por bloque). Con el audio: partirlo con
`fabrica/voz/partir_audio.py 071`, `"voz": true` en el guion, quitar `"total"` y volver a montar; los bloques se colocan
solos con los tiempos de cada frase. Revisar que los `"sfx"` cuadren.
