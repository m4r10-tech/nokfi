# Licencias de la música, los efectos de sonido y las fuentes

> Lo que se descarga para la fábrica, con su licencia y la fecha en que se comprobó. El audio y las fuentes nuevas
> están en `biblioteca/` (fuera de git); los índices (`biblioteca/musica/indice.json`, `biblioteca/sfx/indice.json`,
> `biblioteca/fuentes/indice.json`) llevan lo mismo por archivo. Cada vez que se descarga algo, se apunta aquí.

## Música (`biblioteca/musica/pistas/`)

Las tres primeras, de Pixabay Music, con la [licencia de contenido de Pixabay](https://pixabay.com/service/license-summary/):
uso comercial en redes sin atribución. Comprobado el 2026-10-11 que **no** están
registradas en Content ID (para evitar reclamaciones automáticas).

| Archivo | Pista | Autor | Página |
|---|---|---|---|
| chill-lofi-theme.mp3 | Chill LoFi Theme | Howling_Hound_Music | https://pixabay.com/music/beats-chill-lofi-theme-188421/ |
| bit-shift.mp3 | Bit Shift | Turning_Pages | https://pixabay.com/music/beats-bit-shift-607367/ |
| music-promotion.mp3 | Music Promotion | MiroMaxMusic | https://pixabay.com/music/corporate-music-promotion-513944/ |

### Pistas añadidas el 2026-12-06 (investigador de música, [`MUSICA.md`](investigacion/MUSICA.md))

| Archivo | Pista | Autor | Licencia | Página | Para |
|---|---|---|---|---|---|
| tokyo-sunset.mp3 | Tokyo Sunset (Lofi, Peaceful, Soft) | HoliznaCC0 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (dominio público; comprobado en la página de la pista el 2026-12-06) | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/tokyo-sunset-lofi-peaceful-soft/ | M4 y escenas S |
| technology-synthpop.mp3 | Technology Synthpop No Copyright | MiroMaxMusic | [Pixabay Content License](https://pixabay.com/service/license-summary/) | https://pixabay.com/music/synth-pop-technology-synthpop-no-copyright-633148/ | modelos A |
| dark-synthwave.mp3 | Dark Synthwave | Kulakovka | [Pixabay Content License](https://pixabay.com/service/license-summary/) | https://pixabay.com/music/synthwave-dark-synthwave-624644/ | A1, A2 |

Las dos de Pixabay se comprobaron el 2026-12-06 antes de descargarlas: su página **no** lleva la etiqueta «Content ID
Registered» (MiroMaxMusic figura en BMI como compositor, igual que nuestra pista 3; eso no es Content ID).

Content ID de Tokyo Sunset: Free Music Archive no lo indica; riesgo bajo (CC0, pero un tercero podría registrarla).

**Pendientes de descargar:** Business Technology No Copyright (MiroMaxMusic), Pizzicato Flow (VitMatNotes) y
Time_is_Ticking_138 (ChaoticWinds); enlaces en `MUSICA.md`. El día de la descarga: comprobar que su página NO dice
«Content ID Registered», nombrarlas por su título (`time-is-ticking.mp3`), apuntarlas aquí con la fecha de la
comprobación y añadirlas a `biblioteca/musica/indice.json`.

### Candidatas de Mixkit (2026-12-13, investigación «música para TikTok de producto SaaS», [`MUSICA.md`](investigacion/MUSICA.md))

Licencia: [Mixkit Stock Music Free License](https://mixkit.co/license/), uso comercial en redes y anuncios sin
atribución. Ninguna consta registrada en Content ID; si llega una reclamación, se escribe a team@mixkit.co. Bajadas una
a una, con pausa, como pide su licencia. Pendientes de escuchar y de que Mario las apruebe.

| Archivo | Pista | Autor | MP3 |
|---|---|---|---|
| ramp-it-up.mp3 | Ramp It Up | Ahjay Stelino | https://assets.mixkit.co/music/69/69.mp3 |
| uplifting-bass.mp3 | Uplifting Bass | Lily J | https://assets.mixkit.co/music/726/726.mp3 |
| motivating-mornings.mp3 | Motivating Mornings | Ahjay Stelino | https://assets.mixkit.co/music/33/33.mp3 |
| i-wont-surrender.mp3 | I Won't Surrender | Michael Ramir C. | https://assets.mixkit.co/music/846/846.mp3 |
| dreaming-big.mp3 | Dreaming Big | Ahjay Stelino | https://assets.mixkit.co/music/31/31.mp3 |
| driving-ambition.mp3 | Driving Ambition | Ahjay Stelino | https://assets.mixkit.co/music/32/32.mp3 |

## Efectos de sonido (`biblioteca/sfx/`)

Los 6 de `propios/` los sintetiza la fábrica (`node fabrica/montar/acabado.mjs sfx`): licencia propia. El banco grabado
(`banco/<familia>/`) se descargó el 2026-12-13; el audio no se versiona y en git solo está `biblioteca/sfx/indice.json`,
que apunta la fuente y la licencia **de cada archivo**.
Uso en el montaje: [`FABRICA.md`](FABRICA.md) §7. Investigación: [`EFECTOS.md`](investigacion/EFECTOS.md).

| Fuente | Archivos | Licencia | Atribución | Notas |
|---|---|---|---|---|
| [Kenney](https://kenney.nl): Interface Sounds, UI SFX Set, Casino Audio y RPG Audio, bajados de las páginas que Kenney subió a OpenGameArt ([1](https://opengameart.org/content/interface-sounds), [2](https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks), [3](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips), [4](https://opengameart.org/content/50-rpg-sound-effects)) | 31 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (dominio público; lo dice el `License.txt` de cada paquete) | no hace falta | uso comercial libre |
| [Mixkit](https://mixkit.co/free-sound-effects/) (Envato) | 105 | [Mixkit Sound Effects Free License](https://mixkit.co/license/#sfxFree) | no hace falta | uso comercial en vídeos, redes y anuncios; **no se pueden redistribuir sueltos** (por eso el audio va fuera de git). Prohíbe la descarga masiva o automatizada: se bajaron uno a uno, solo los elegidos, con pausa entre archivos. URL de cada archivo en `indice.json` |

Fuentes miradas y no usadas:
- **Sonniss GDC 2026** (royalty-free, sin atribución): la descarga directa pide superar un desafío de Cloudflare
  y el espejo de Google Drive daba «cuota superada». No se forzó.
- **Pixabay** (efectos): la web devuelve 403 (desafío de Cloudflare) a la descarga sin navegador.
- **Freesound CC0**: descargar el original pide cuenta.
- **Descartadas por licencia**: BBC Sound Effects (no comercial), Zapsplat gratis (atribución obligatoria),
  videoeditingsfx.com (certificado HTTPS no válido: licencia sin comprobar) y los paquetes de Sascha Ende (atribución).

## Fuentes (`biblioteca/fuentes/`)

El 2026-12-14 se añadieron 32 familias. El índice [`biblioteca/fuentes/indice.json`](../biblioteca/fuentes/indice.json)
lleva el uso, los pesos y las cifras tabulares de cada una; cómo se combinan y se cargan está en
[`EDICION.md`](investigacion/EDICION.md), «Tipografía». Las 4 fuentes de siempre, sueltas en `biblioteca/fuentes/`,
siguen en git. Las nuevas van en una carpeta por familia (`biblioteca/fuentes/<familia>/`) y **fuera de git**, porque el
repositorio es público y la licencia de Fontshare prohíbe redistribuir los archivos. En git solo van `indice.json` y el
`LICENCIA.txt` de cada carpeta. En un PC nuevo, copiar `biblioteca/fuentes/` del anterior o volver a bajarlas de la
«fuente» del índice.

Hay dos licencias, leídas el 2026-12-14:

- **SIL Open Font License 1.1** ([texto oficial](https://openfontlicense.org/open-font-license-official-text/)): uso,
  copia y redistribución libres, también comerciales; solo prohíbe vender la fuente sola. Lo que se hace con ella
  (vídeos, anuncios) no queda sujeto a la licencia ni pide atribución. Se bajaron con curl del repositorio oficial de
  Google Fonts ([github.com/google/fonts](https://github.com/google/fonts), `ofl/<familia>/`), y su `OFL.txt` es el
  `LICENCIA.txt`. Allí los archivos variables llevan los ejes entre corchetes (`Inter[opsz,wght].ttf`); aquí se llaman
  `Inter-Variable.ttf` e `Inter-VariableItalic.ttf`. Solo cambia el nombre del archivo: la fuente no se toca. Los
  nombres reservados («Mona», «Hubot», «Source», «Playfair Display») solo cuentan si se modifica la fuente.
- **ITF Free Font License (FFL) 2.0, del 17-08-2026** ([fontshare.com/licenses/itf-ffl](https://www.fontshare.com/licenses/itf-ffl);
  el mismo texto viene en el `License/FFL.txt` del zip): uso personal y comercial gratis en cualquier medio, sin
  atribución; nombra expresamente el vídeo, la publicidad digital y las redes sociales. Prohíbe redistribuir los archivos
  (también en repositorios y servidores públicos), dárselos a terceros (un editor o una agencia tendría que bajarse su
  propia copia), modificarlos, recortarlos, cambiarlos de formato y ofrecerlos a otros dentro de un servicio o
  herramienta. Se bajaron sin cuenta de la API pública de Fontshare, la misma URL que usa el botón de descarga de la web,
  y los archivos están tal cual vienen en el zip.

| Familia | Licencia | Fuente | Fecha |
|---|---|---|---|
| Plus Jakarta Sans (la de la marca; suelta) | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/plusjakartasans | 2026-12-14 |
| Patrick Hand (suelta) | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/patrickhand | 2026-12-14 |
| Playfair Display (suelta) | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/playfairdisplay | 2026-12-14 |
| Inter | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/inter | 2026-12-14 |
| Manrope | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/manrope | 2026-12-14 |
| Space Grotesk | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/spacegrotesk | 2026-12-14 |
| Sora | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/sora | 2026-12-14 |
| Outfit | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/outfit | 2026-12-14 |
| Geist | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/geist | 2026-12-14 |
| Bricolage Grotesque | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque | 2026-12-14 |
| Schibsted Grotesk | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/schibstedgrotesk | 2026-12-14 |
| Onest | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/onest | 2026-12-14 |
| Mona Sans | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/monasans | 2026-12-14 |
| Hubot Sans | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/hubotsans | 2026-12-14 |
| Instrument Sans | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/instrumentsans | 2026-12-14 |
| Clash Display | ITF FFL 2.0 | https://api.fontshare.com/v2/fonts/download/clash-display | 2026-12-14 |
| Cabinet Grotesk | ITF FFL 2.0 | https://api.fontshare.com/v2/fonts/download/cabinet-grotesk | 2026-12-14 |
| General Sans | ITF FFL 2.0 | https://api.fontshare.com/v2/fonts/download/general-sans | 2026-12-14 |
| Satoshi | ITF FFL 2.0 | https://api.fontshare.com/v2/fonts/download/satoshi | 2026-12-14 |
| Unbounded | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/unbounded | 2026-12-14 |
| Syne | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/syne | 2026-12-14 |
| Archivo | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/archivo | 2026-12-14 |
| Bebas Neue | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/bebasneue | 2026-12-14 |
| Anton | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/anton | 2026-12-14 |
| Oswald | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/oswald | 2026-12-14 |
| Big Shoulders | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/bigshoulders | 2026-12-14 |
| Sofia Sans Extra Condensed | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/sofiasansextracondensed | 2026-12-14 |
| Instrument Serif | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/instrumentserif | 2026-12-14 |
| Fraunces | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/fraunces | 2026-12-14 |
| DM Serif Display | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/dmserifdisplay | 2026-12-14 |
| Newsreader | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/newsreader | 2026-12-14 |
| JetBrains Mono | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/jetbrainsmono | 2026-12-14 |
| Geist Mono | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/geistmono | 2026-12-14 |
| Caveat | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/caveat | 2026-12-14 |
| Shantell Sans | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/shantellsans | 2026-12-14 |

Avisos:
- Las 4 de Fontshare nunca se convierten a woff2 ni se recortan (la FFL lo prohíbe); el montador ya lee .ttf.
- Si algún día la fábrica se ofreciera como servicio a otros, las 4 de Fontshare tendrían que salir: la FFL no deja
  ponerlas a disposición de terceros dentro de una herramienta.
