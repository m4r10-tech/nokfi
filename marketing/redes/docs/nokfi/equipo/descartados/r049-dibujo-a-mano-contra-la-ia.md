**DESCARTADO (revisor, 2026-12-08):** roza r033/r034 («no dejes que la IA haga X») y A1/A3; la referencia es mitad imagen generada y el monigote a mano se confunde con M2.

# r049 · Dibujo a mano contra la IA: el monigote le pide a la IA y la IA se pasa de rosca · encargo B

## Referencia
| Enlace | Cuenta | Visualizaciones (2026-12-08) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/lEnvmni7w9g` «AI Animation» | Nate Ziller (111 k suscriptores) | 5.361.073 | 2025-04-10 | 71 s |

Según la descripción, la parte izquierda está animada a mano y la derecha «con varios programas de IA, muy editada».
Visto en la hoja de fotogramas (≈1 por segundo), sin sonido. **La mitad del vídeo son imágenes generadas: solo se toma
la mecánica** (el monigote dibujado sí es como nuestro `palito`).

## Mecánica segundo a segundo
| Tiempo | Qué pasa | Estilo |
|---|---|---|
| 0-3 s | Fondo blanco: dos monigotes de palo, uno serio y otro tembloroso (el «de IA») | Trazo negro, nada más |
| 3-6 s | **Primerísimo plano** del monigote serio gritando, boca enorme y ojos desorbitados | **Golpe de zoom a la cara** con la expresión exagerada |
| 6-20 s | Discuten; el de IA se deforma y cambia a cada frase | Plano general ↔ primer plano alternos |
| 20-30 s | Arriba aparece una **caja de texto tipo «prompt»** que se escribe sola («Make me a very good looking figure…»); el personaje se transforma | **Caja de prompt** como recurso narrativo |
| 30-50 s | Cada prompt más largo y desesperado produce un resultado peor; el monigote serio se desespera | **Escalada por repetición** |
| 50-62 s | El último prompt genera un monstruo enorme | Pico absurdo |
| 62-71 s | Vuelta al primer plano del monigote serio, cara de resignación | Remate en primer plano, silencio |

## Por qué engancha
- El contraste entre un dibujo humilde y la IA «vistosa» que falla es un chiste que entiende cualquiera.
- La caja de prompt deja leer lo que pide el personaje: es la voz sin voz.

## Cómo se aplicaría a Nokfi
Dos usos:
1. **Para el dueño al límite** (G1-G3): el primerísimo plano del palito con la boca enorme y los ojos desorbitados es
   exactamente el «grito» que hay que dibujar; se alterna plano general (el palito pequeño ante la montaña de trabajo)
   y primer plano (la cara gritando) en cada pico.
2. **Vídeo sin voz sobre la IA que se inventa cifras**: el palito escribe en una caja «¿cuánto IVA llevo este
   trimestre?» a una IA genérica que responde una cifra cada vez distinta; luego la misma pregunta al asistente de
   Nokfi, que responde con las cifras del libro y la ruta de la pantalla (`backend/services/ai/chat.js`,
   `financeContext.js`: «la IA no calcula nada, solo copia las cifras»). **Cuidado:** se pisa con r033 (descartada) y
   r034 (aprobada); el revisor decide si el ángulo «dibujo contra IA» basta para diferenciarlo.

## Riesgos
- Sin imágenes generadas: la «IA» se representa con una caja de texto y un icono, no con dibujos de IA.
- No nombrar ni imitar ninguna IA real.
