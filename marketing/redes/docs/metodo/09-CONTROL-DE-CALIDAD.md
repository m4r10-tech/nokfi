# 09 · Control de calidad

Tres puertas. Un vídeo que no pasa una no llega a la siguiente.

## Puerta 1 · Sonido (automática)

- [ ] Todas las frases se parecen al menos un 80 % a lo escrito.
- [ ] Ninguna frase con un silencio interno de más de 0,6 s.
- [ ] Voz en torno a −15 LUFS; mezcla final entre −14 y −16 LUFS integrados; pico por debajo de −1 dB; sin saturación.
- [ ] La música no tapa la voz y los efectos no caen sobre una sílaba.
- [ ] Revisados los avisos del cortador: frases «sin pausa antes» y «pausas abiertas tras :».
- [ ] Ganancia de voz fija en todo el vídeo.

## Puerta 2 · Fotogramas fijos (antes de montar entero)

Se sacan 6-10 fotogramas: el primero, uno por tipo de escena, uno en mitad de una transición
y el último.

- [ ] **Primer fotograma**: gancho legible, resultado a la vista, compone bien como portada.
- [ ] Nada importante en las zonas prohibidas (220 arriba, 400 abajo, 140 a la derecha abajo).
- [ ] Aire a los lados en todos los planos; el producto nunca toca el borde.
- [ ] Ningún texto pisa a otro; el título no queda tapado por el producto.
- [ ] El **último fotograma** (cierre) se mira siempre: frase, botón y pie sin pisarse.
- [ ] Los rótulos no tapan lo que señalan y hay dos como mucho a la vez.
- [ ] Los subtítulos no tapan la cifra de la que se habla.
- [ ] Lo que se ve en cada frase es lo que la frase dice.
- [ ] Ninguna pantalla vacía, a medio cargar, con avisos de error ni con datos reales.
- [ ] Las cifras de voz, rótulos y pantalla coinciden.
- [ ] Un solo color de acento por escena, el de su serie.
- [ ] `editor4.mjs --solapes` sin avisos (o solo «FUERA» pasajeros explicados); con `a1.mjs`, revisado a ojo.
- [ ] Subtítulos en la mitad superior; letra de código ≥ 27 px y rótulos ≥ 30 px.
- [ ] Un texto que se descifra se lee entero al menos 1 s antes de cambiar.
- [ ] Ningún icono tapa texto y ningún texto queda cortado en el borde de un objeto.

## Puerta 3 · Vídeo reproducido

Lo ve entero **una persona**, con sonido y sin él.

- [ ] Sin sonido se entiende de qué va en 3 segundos.
- [ ] Algo cambia en pantalla cada segundo y medio; ningún plano se hace largo.
- [ ] Ninguna transición llama la atención sobre sí misma.
- [ ] Los subtítulos van con la voz, palabra a palabra.
- [ ] El cierre deja un segundo para leer la llamada a la acción.
- [ ] Duración dentro de lo previsto por el guion.
- [ ] El formato es distinto al del vídeo anterior (documento 12).
- [ ] Ninguna pausa o corte que suene a montaje entre dos frases.
- [ ] Resuelve un problema y Nokfi entra entre el 70 y el 85 %.

## Defectos: qué se hace con ellos

| Defecto | Dónde se arregla |
|---|---|
| Frase mal dicha o cortada | se vuelve a locutar |
| Imagen que no cuenta lo que dice la voz | en el guion visual (otro plano u otro foco) |
| Falta una pantalla | se graba; no se sustituye |
| Texto que no cabe | se acorta el texto, no se achica la letra |
| Ritmo lento | se parten planos o se sube un nivel la velocidad (documento 05) |

Los cambios tras el visto bueno se piden **todos juntos**: cada pasada completa cuesta.

## Lo que el control automático no ve

Los fotogramas fijos no enseñan el ritmo, la suavidad del movimiento ni la mezcla. Por eso
la puerta 3 es de una persona y no se salta.
