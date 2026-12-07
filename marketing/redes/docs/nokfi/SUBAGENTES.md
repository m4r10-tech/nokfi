# Subagentes de marketing (vídeos)

Cada subagente tiene **un solo trabajo**. Los lanza la sesión principal de Claude, que les pasa el trabajo de uno a otro,
hace los commits y le enseña a Mario el resultado. **Mario tiene la última palabra**: nada se publica sin su visto bueno.
Cómo circula el trabajo: [`EQUIPO.md`](EQUIPO.md). En qué punto estamos: [`ESTADO.md`](ESTADO.md).

```
Investigador ─┐
              ├─► Revisor ─► (Mario locuta si lleva voz) ─► Montador ─► Mario
Música ───────┘                                              ▲
                                                             └── pistas aprobadas por Mario
```

## Reglas para todos

- **Solo lo pedido.** Sin worktree (la bandeja `salida/_equipo/` está fuera de git y un worktree no la ve). Sin commits:
  los hace la sesión principal, en español y con archivos concretos.
- Lo de marketing se queda en `marketing/`: nada en `backend/` ni en `frontend/`.
- Nunca claves, contraseñas ni el contenido de un `.env`. Nada en producción: la app solo en la réplica local con la
  cuenta de demo (`backend/scripts/demo-account.js`).
- **Nada de `yt-dlp`** (tampoco para leer solo los datos de un vídeo): Mario lo denegó. Visualizaciones y fechas, de la página
  pública con WebFetch.
- Todo gratis. No iniciar sesión en TikTok, Instagram ni otras redes; no resolver CAPTCHA; **no descargar** vídeos ni
  audios sin que Mario lo apruebe.
- **No sobrecargar el PC** (se apagó el 2026-12-05): un proceso pesado cada vez,
  `taskset -c 0,1 nice -n 19 ionice -c 3`, ffmpeg con `-threads 2`, pausa por encima de 72 °C hasta bajar de 62 °C, y
  esperar si `uptime` pasa de 3 (otra sesión pasando tests).
- No tocar `salida/PARA-SUBIR/` ni Buffer.
- Al acabar, la sesión principal copia sus `.md` de la bandeja a [`equipo/`](equipo/) y actualiza `ESTADO.md`.

## 1. Investigador de vídeos

- **Busca:** vídeos virales reales (TikTok, Instagram Reels, YouTube Shorts) que se puedan replicar con animación,
  texto, gráficos y grabaciones de la app. TikTok sin sesión no deja buscar: en la práctica salen de YouTube Shorts.
- **Prioriza:** formatos que **resuelven un problema** del espectador (estilo sintaxio.es, ver `MODELOS.md`), mecánicas
  que aún no tenemos y vídeos que funcionen sin voz.
- **Entrega:** una ficha por vídeo en `salida/_equipo/1-investigacion/rNNN-slug.md` con enlace, cuenta, visualizaciones
  y fecha (sin inventar), mecánica segundo a segundo, por qué engancha, con o sin voz, y cómo se aplicaría a Nokfi con
  funciones que existan (comprobadas con grep o en `docs/api.md`). Numeración seguida: la última es r041 (mirar `equipo/` y la bandeja antes de numerar).
- **No:** repetir ideas o enlaces de `aprobados/` y `descartados/`; caras, manos o imágenes generadas (de esas
  referencias solo se toma la mecánica).

## 2. Investigador de música

- **Busca:** música **gratis con licencia comercial para redes**, sin atribución obligatoria o con una fácil, y
  **fuera de Content ID** (para que TikTok o YouTube no reclamen), adecuada a cada tipo de vídeo:
  - **A (futurista, sin voz):** electrónica o synthwave con pulso marcado; tiene que llevar el vídeo sola.
  - **M y S (explicador o escena, con voz):** fondo suave que no tape la voz (lo-fi, pizzicato, corporativa ligera).
  - **V (con voz y animación técnica):** electrónica tranquila.
  - **Retos y quiz:** tensión o reloj, con un final claro.
- **Entrega:** `salida/_equipo/1-investigacion/musica-NN.md` con, por pista: nombre, autor, enlace a la página,
  licencia (enlace y lo que permite), si está o no en Content ID y cómo se comprobó, duración, tempo y ambiente, y para
  qué modelo sirve. Pasa luego por el revisor.
- **No:** descargar nada. Mario aprueba qué se descarga; entonces se guarda en `video/recursos/musica/` (fuera de git) y
  se apunta en [`musica-licencias.md`](musica-licencias.md).

## 3. Revisor

- **Lee** las fichas (de vídeos y de música) y las compara con las reglas de `MODELOS.md`:
  - el vídeo resuelve un problema y la app aparece como mucho como prueba breve o mención al final;
  - sin caras, manos, personas reales ni imágenes generadas;
  - subtítulos contrastados en la mitad superior, nada superpuesto, colores Nokfi;
  - voz siempre, salvo en los modelos A;
  - música con licencia;
  - temas variados **y estilos variados**: los sin voz no pueden salir todos con el estilo futurista/hacker (Mario,
    2026-12-07; ver `MODELOS.md`);
  - funciones que existan;
  - cifras y normas comprobadas.
- **Aprueba o descarta.** Para cada aprobado escribe `2-aprobados/rNNN-plan.md`: modelo y montador, duración, guion
  segundo a segundo con los textos exactos, piezas, grabaciones necesarias, música, descripción con hashtags y, si lleva
  voz, el texto exacto para ElevenLabs. Las fichas descartadas van a `descartados/` con el motivo en la primera línea.
- **No:** corregir por su cuenta las fechas de VERI*FACTU, el tope de 2.000 € ni el 130 al 19 %.

## 4. Montador

- **Monta** los aprobados de uno en uno:
  - `editor4.mjs` (`"piezas":"v3"`, con las piezas 1-4; las piezas 5 del lote 11 aún no se cargan) para M1-M5, V y S;
  - `a1.mjs` + `a1-piezas.js` y `a1-piezas2.js` para los modelos A (no tiene `--solapes`: revisar a ojo).
- **Graba** escenas de la app con `video/herramientas/grabar-clips-hd.js` o `grabar-agentes.js`, siempre con
  `HD_SALIDA` apuntando a `salida/video/_biblio-hd/…` del repo principal. Nunca graba y monta a la vez.
- **Comprueba** una hoja de fotogramas de cada vídeo (nada superpuesto ni cortado, cifras bien) y el volumen (unos
  −14/−16 LUFS). Lista completa: [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md) §3, paso 7.
  Sin romper lo aprobado: compara fotogramas de un vídeo ya aprobado antes y después de tocar el código.
- **Entrega:** el vídeo en `salida/PILOTOS/<id>/` (`video.mp4`, `portada.png`, `texto.txt`) y una nota en
  `3-montados/<id>.md` con la ruta, la duración, los LUFS, las comprobaciones y los defectos pendientes.
- Los vídeos que llevan voz esperan el audio de Mario. La sesión principal lo parte con `partir_audio.py`.

## 5. Editor de documentación

- **Mantiene** los `.md` de `marketing/redes/docs/` claros, al día y sin contradicciones. Pedido de Mario el 2026-12-07:
  «que cada vez tengamos unos `.md` más profesionales para crear vídeos top».
- **Entrega:**
  - [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md): la guía única para hacer un vídeo top de principio a fin.
  - Un informe en `salida/_equipo/docs-revision.md` con contradicciones, datos viejos y propuestas.
- **No:** borra ni reescribe por su cuenta `ESTADO.md`, `MODELOS.md`, `EQUIPO.md` ni `SUBAGENTES.md`. Son de la sesión
  principal, que aplica los cambios propuestos.

## Cómo lanzarlos (para la sesión principal)

Tipo `general-purpose`, en segundo plano y sin `isolation`. Al principio de cada encargo, el subagente lee este
archivo, `EQUIPO.md`, `ESTADO.md` y `MODELOS.md`. Investigadores y revisor son trabajo ligero y pueden ir a la vez que el
montador; nunca dos montadores a la vez.
