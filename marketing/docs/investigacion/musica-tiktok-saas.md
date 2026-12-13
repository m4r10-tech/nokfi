# Música para TikTok de producto SaaS (caos → orden): estudio y candidatas (2026-12-13)

Para el vídeo de 26 s sin voz: un autónomo agobiado por facturas, llegan los agentes de IA y con Nokfi todo se ordena.
Arco sonoro: **tensión → silencio → subida → calma triunfal**. Antes: [`musica-01.md`](musica-01.md) y
[`../musica-licencias.md`](../musica-licencias.md).

Sin iniciar sesión, sin cuentas, sin pagos y sin extraer audio de vídeos. Solo webs públicas y descargas directas.

## 1 · Qué usa lo viral y por qué

- **«Transformación» = subida + golpe.** Las guías de marketing para B2B/SaaS coinciden: el antes/después funciona con
  una pista que tiene **una subida lenta y un golpe claro (beat drop)**. El «antes» (hoja de cálculo, caos) va sobre la
  subida y el «después» (panel ordenado) entra **justo en el golpe** ([Joyspace](https://joyspace.ai/how-to-use-trending-audio-business-growth)).
  En 2026 se citan para esto «AI glitch + bass drop» y el «cinematic swell» (coros/cuerdas que crecen) para revelar un
  producto ([Schedulifyx](https://schedulifyx.com/blog/trending-reels-tiktok-audio-summer-2026)).
- **El sonido acompaña, no manda.** En B2B el texto en pantalla cuenta la historia y la música da ritmo y familiaridad
  ([Kompozy](https://kompozy.io/roundups/trending-tiktok-songs-2026)). Para vídeos de mucho texto: instrumental tranquila
  (lo-fi). Para un antes/después sin voz: instrumental con golpe.
- **Estilos que más se oyen** en este tipo de vídeo: electrónica/corporativa con pulso (95-130 BPM), tráiler con
  percusión para la tensión, y piano/cuerdas o pop electrónico luminoso para el final. El phonk y el «sped-up» van
  mejor a vídeos de estética que a producto.
- **Truco de montaje, no de pista:** el silencio antes del golpe (0,3-1 s) lo hace el montaje: se corta la música, se
  deja solo un efecto (respiración, tic, «whoosh» al revés) y vuelve en el golpe. Lo dice también nuestro listón
  (`marketing/CLAUDE.md`, «silencio antes del golpe y subida antes del revelado»). Por eso basta con una pista con
  intro contenida + golpe; el silencio se fabrica.
- **Cuentas de empresa:** en TikTok solo pueden usar la **Commercial Music Library (CML)**; las canciones comerciales
  virales (Tate McRae, Harry Styles…) no. Un «original sound» viral de otro usuario tampoco
  ([Soundstripe](https://www.soundstripe.com/blogs/why-can-i-only-use-commercial-sounds-on-tiktok),
  [Lumina](https://luminaclippers.com/blog/tiktok-commercial-music-library)). La licencia de la CML **solo vale dentro
  de TikTok**: si el vídeo se sube también a Instagram o YouTube, la música tiene que ir pegada al archivo y ser libre.

## 2 · Candidatas libres (todas sin atribución)

Mixkit: [Stock Music Free License](https://mixkit.co/license/#musicFree): uso comercial en redes y anuncios online, sin
crédito; excluye CD/DVD, videojuegos y TV/radio; prohíbe registrar la pista en Content ID. **Content ID: no consta**
ninguna pista registrada (Mixkit no lo marca; si llega una reclamación: team@mixkit.co). Mixkit no tiene página por
pista: el enlace es la página de etiqueta donde sale + el MP3 directo. Se bajaron **una a una, con pausa**, solo las
elegidas (la licencia prohíbe la descarga masiva).

Medidas con ffmpeg sobre el archivo completo (BPM por autocorrelación de ataques, aproximado; sonoridad `ebur128`). Los
«golpes» son los saltos de energía medidos cada 0,5 s.

| # | Título | Autor | Fuente y enlace | Licencia | Atrib. | Content ID | BPM | Dur. | Momento que encaja con el arco | Bajada |
|---|---|---|---|---|---|---|---|---|---|---|
| c1 | **Ramp It Up** | Ahjay Stelino | Mixkit, [etiqueta technology](https://mixkit.co/free-stock-music/tag/technology/) · [MP3](https://assets.mixkit.co/music/69/69.mp3) | Mixkit Free | No | No consta | ~96 | 1:42 | **Arco entero en una pista:** 0-15 s pulso fino sin graves (tensión), subida 15,0-15,9 s, **golpe con bajo a 16,0 s**, segunda subida a 32,0 s. Montaje: 0-9 s del vídeo = 0-9 s de la pista; silencio; retomar en 13 s → golpe a 16 s = revelado de Nokfi; calma con 16-28 s. −10,4 LUFS, pico +0,5 dBTP | Sí |
| c2 | **Uplifting Bass** | Lily J | Mixkit, [etiqueta technology](https://mixkit.co/free-stock-music/tag/technology/) · [MP3](https://assets.mixkit.co/music/726/726.mp3) | Mixkit Free | No | No consta | ~136 | 1:36 | Intro de pads graves y oscuros 0-14 s (tensión ambiental), **golpe a 14,0 s**, luego positivo y estable. Más electrónico/moderno que c1. −11,8 LUFS, pico +0,6 dBTP | Sí |
| c3 | **Motivating Mornings** | Ahjay Stelino | Mixkit, [etiqueta motivational](https://mixkit.co/free-stock-music/tag/motivational/) · [MP3](https://assets.mixkit.co/music/33/33.mp3) | Mixkit Free | No | No consta | ~123 | 1:36 | Intro 0-12 s contenida, **entra entera a 12,0 s** (bajo y metales, «propulsive»). Para un final con más empuje que calma. −9,9 LUFS, pico +0,3 dBTP | Sí |
| c4 | **I Won't Surrender** | Michael Ramir C. | Mixkit, [etiqueta cinematic](https://mixkit.co/free-stock-music/tag/cinematic/) · [MP3](https://assets.mixkit.co/music/846/846.mp3) | Mixkit Free | No | No consta | ~112 | 1:54 | **Solo la tensión:** tráiler serio con metales y percusión desde el segundo 0 (golpes en 4,0 y 10,5-11 s). Usar 0-9 s para el agobio y cortar a silencio; el final, con c5 o c6. −14,4 LUFS, pico −4,7 dBTP | Sí |
| c5 | **Dreaming Big** | Ahjay Stelino | Mixkit, [etiqueta motivational](https://mixkit.co/free-stock-music/tag/motivational/) · [MP3](https://assets.mixkit.co/music/31/31.mp3) | Mixkit Free | No | No consta | ~89 | 1:50 | **Calma triunfal:** piano y cuerdas («uplifting, triumphant»). Crece despacio y **estalla a 73,0 s**: entrar a 70 s para que el clímax caiga 3 s después del golpe visual, o en 73 s exacto. −12,3 LUFS | Sí |
| c6 | **Driving Ambition** | Ahjay Stelino | Mixkit, [etiqueta motivational](https://mixkit.co/free-stock-music/tag/motivational/) · [MP3](https://assets.mixkit.co/music/32/32.mp3) | Mixkit Free | No | No consta | ~99 | 1:42 | Metales y batería «hopeful»; **golpe fuerte a 38,5 s** (subida 36,5-38,5 s). Alternativa a c5 si se quiere el final más épico. −11,0 LUFS, pico +0,2 dBTP | Sí |
| p1 | Time_is_Ticking_138 | ChaoticWinds | Pixabay, [página](https://pixabay.com/music/upbeat-time-is-ticking-138-242522/) | Pixabay Content License | No | **No** (sin la etiqueta el 2026-12-13) | ~138 | 1:22 | Tensión con tic-tac (reloj = plazos de facturas). Para 0-9 s en lugar de c4 | No: Pixabay da 403 sin navegador |
| p2 | Clock Tower | DSTechnician | Pixabay, [página](https://pixabay.com/music/main-title-clock-tower-114282/) | Pixabay Content License | No | **No** (2026-12-13) | ? | 1:22 | Tensión oscura con tic-tac, más lenta que p1 | No: a mano |
| p3 | Tech | Kulakovka | Pixabay, [página](https://pixabay.com/music/ambient-tech-620590/) | Pixabay Content License | No | **No** (2026-12-13), sin «AI generated» | ? | 2:15 | Electrónica tecnológica para la calma final (sin escuchar el tramo exacto) | No: a mano |

Ya en la carpeta `musica/` y válidas como final: **5-technology-synthpop** (MiroMaxMusic) y **3-music-promotion**.

**Descartadas por Content ID** (las páginas llevan «Content ID Registered» el 2026-12-13): *Build Up* (Monume),
*Build Up Riser Music* (HitsLab), *Beat Drop* (JonasBlakewood), *Epic - Epic Music* build-up (MaksymMalko),
*Chasing Success* (JoyInSound), *Sad to Inspiring* (Music_For_Videos), *Dark Trailer (Jump to Lightspeed)*
(AlexGrohl), *How To Build It* (PaoloArgento). Descartada por IA: *Trouble in action* (Playlistsons, «AI generated»).
Fuentes descartadas (YouTube Audio Library, Uppbeat, Incompetech, Scott Buckley, White Bat): ver `musica-01.md`.

## 3 · Recomendación (top 3)

1. **c1 · Ramp It Up**: la única que ya trae el arco completo (intro fina sin graves → subida → golpe con bajo a 16 s
   → segunda subida a 32 s). Con un corte a silencio y un riser del banco de efectos queda el arco exacto en 26 s.
2. **c4 + c5 · I Won't Surrender → Dreaming Big**: la versión más «de cine». Tensión de tráiler 0-9 s, silencio,
   riser, y piano/cuerdas desde 70 s de *Dreaming Big* (clímax a 73 s) para la calma triunfal.
3. **c2 · Uplifting Bass**: la más moderna (136 BPM); intro oscura de pads 0-14 s y golpe a 14 s. Buena si el vídeo
   tiene cortes rápidos.

Antes de publicar: **escucharlas** (aquí solo se han medido) y normalizar a −14 LUFS / pico ≤ −1 dBTP en la mezcla (todas
salen cerca o por encima de 0 dBTP salvo c4).

## 4 · Commercial Music Library: qué puede elegir Mario en la app

La lista de la CML en el [Creative Center](https://ads.tiktok.com/business/creativecenter/music/pc/en) se carga con
JavaScript y no se puede leer sin entrar, así que **no hay lista verificada** de pistas concretas. Lo que sí se puede hacer
en la app al publicar (cuenta de empresa, «Añadir sonido» ya filtra solo la CML):

- Buscar por estas palabras y escuchar los 26 s: **«build up»**, **«epic inspiring»**, **«corporate uplifting»**,
  **«tech»**, **«cinematic rise»**, **«suspense»**, **«beat drop»**. Elegir una con intro contenida y golpe claro.
- Fijarse en la marca de comercial / «Approved for business use» antes de montar nada encima.
- Pistas que blogs de 2026 dan como aprobadas para empresa (comprobar en la app, pueden variar por país):
  *Where I'm Going* (Thundercat) y *Riptide* (Vance Joy) ([Dash Social](https://www.dashsocial.com/blog/tiktok-sounds));
  *Self Aware* (Temper City) y *POP OUT* (InntRaw, Lil Pump, Kabu) para cortes enérgicos (guía de TikAdSuite, vista solo en el buscador). Ninguna tiene el
  arco tensión→golpe→calma; encajan peor que c1.
- **Ojo:** si se usa una pista de la CML, el vídeo debe exportarse **sin** nuestra música y añadirla en TikTok; esa
  versión no sirve para Instagram ni YouTube. Recomendación: publicar con c1 pegada al vídeo (vale en todas las redes).

## 5 · Qué bajar a mano (Pixabay bloquea la descarga sin navegador)

Comprobar el mismo día que la página **no** dice «Content ID Registered», hacer captura y apuntarlo en
`musica-licencias.md`:
- p1 Time_is_Ticking_138: https://pixabay.com/music/upbeat-time-is-ticking-138-242522/
- p2 Clock Tower: https://pixabay.com/music/main-title-clock-tower-114282/
- p3 Tech (Kulakovka): https://pixabay.com/music/ambient-tech-620590/

## Archivos descargados

En `marketing/fabrica/recursos/musica/candidatas/` (fuera de git: `.gitignore` ignora `marketing/fabrica/recursos/musica/`):
`c1-ramp-it-up.mp3`, `c2-uplifting-bass.mp3`, `c3-motivating-mornings.mp3`, `c4-i-wont-surrender.mp3`,
`c5-dreaming-big.mp3`, `c6-driving-ambition.mp3`. Si se elige una, pasarla a `musica/` con su número siguiente y
apuntarla en `musica-licencias.md`.
