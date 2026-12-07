# Equipo de vídeos: subagentes en cadena

**Ficha de cada subagente (investigador de vídeos, investigador de música, revisor, montador y editor de documentación): [`SUBAGENTES.md`](SUBAGENTES.md).**

Mario lo pidió el 2026-12-05 para no tardar tanto: separar la investigación, la aprobación y el montaje.
Claude principal los lanza, les pasa el trabajo de uno a otro y le enseña a Mario los vídeos montados.
**Mario sigue teniendo la última palabra:** el revisor aprueba ideas para montar, no vídeos para publicar.

## Bandeja compartida

`marketing/redes/salida/_equipo/` (fuera de git):

| Carpeta | Quién escribe | Qué hay |
|---|---|---|
| `1-investigacion/` | Investigador | Una ficha `.md` por vídeo viral encontrado |
| `1-investigacion/musica-NN.md` | Investigador de música | Pistas con licencia propuestas |
| `2-aprobados/` | Revisor | Ficha aprobada + guion propuesto para Nokfi + texto para ElevenLabs si lleva voz |
| `3-montados/` | Montador | Nota de cada vídeo montado (ruta del vídeo y comprobaciones) |
| `descartados/` | Revisor | Fichas rechazadas, con el motivo en una línea |
| `docs-revision.md` | Editor de documentación | Contradicciones de los `.md` y propuestas de cambio |

**Copia en git:** al acabar cada ronda, Claude principal copia los `.md` de la bandeja a [`equipo/`](equipo/)
(`investigacion/`, `aprobados/`, `montados/`, `descartados/`), para no depender de ninguna sesión. Estado general y
siguiente paso: [`ESTADO.md`](ESTADO.md).

## Papeles

1. **Investigador.** Busca vídeos virales reales (TikTok, Instagram, YouTube Shorts) que se puedan replicar con
   animación, texto y grabaciones de la app. Por cada uno: enlace, visualizaciones, fecha, mecánica (qué pasa
   segundo a segundo), por qué engancha y cómo se aplicaría a Nokfi. No descarga vídeos, no inicia sesión ni
   resuelve CAPTCHA. Solo trabajo ligero: no sobrecarga el equipo.
2. **Revisor.** Lee las fichas y las compara con las reglas de [`MODELOS.md`](MODELOS.md) y de la memoria (sin caras,
   manos ni personas reales; sin imágenes generadas; subtítulos contrastados en la mitad superior; nada superpuesto;
   colores de Nokfi; voz siempre salvo los modelos A; música solo con licencia; temas variados, también API, MCP y
   agentes; funciones que existan de verdad). **Regla de Mario (2026-12-05): el vídeo resuelve un problema del espectador, no enseña ni anuncia la app**; la
   app, como mucho, una prueba breve o una mención al final. Aprueba o descarta. Para los aprobados escribe el guion y, si lleva voz,
   el texto para ElevenLabs que Claude principal le pasa a Mario.
3. **Montador.** Monta los aprobados con `editor4.mjs` (M1-M5, S y V) o `a1.mjs` (A1-A10). **Un solo montaje cada vez**,
   con `taskset -c 0,1 nice -n 19 ionice -c 3`, pausa por temperatura, y espera si otro proceso pesado está en
   marcha. Los que llevan voz esperan al audio de Mario. Paso a paso y lista de control:
   [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md).

## Reglas comunes

- Solo lo pedido. **Sin worktree:** la bandeja está fuera de git. Un worktree aislado no puede escribir en ella, y lo
  que deja en su `salida/` se borra al terminar (pasó el 2026-12-05 con las primeras 8 fichas). Los subagentes no
  hacen commits: el montador deja guiones y cambios en el repo principal y los integra Claude principal, en commits
  locales en español de archivos concretos.
- Nunca claves, contraseñas ni el contenido de un `.env`.
- No tocar `salida/PARA-SUBIR/` ni Buffer.
