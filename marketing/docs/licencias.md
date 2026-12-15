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

### Biblioteca ampliada: 60 pistas modernas de Mixkit (2026-12-14, investigador de música, [`MUSICA.md`](investigacion/MUSICA.md))

Licencia: [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree), leída en su web el **2026-12-14**:
uso comercial gratis «on any web or social media platform, including internet-based video on demand services, podcasts
and advertisements» (permitidos: vídeos en redes, anuncios online y YouTube) y **sin atribución** («no attribution or
sign up required», en la [portada de la música](https://mixkit.co/free-stock-music/)). No se permite: CD o DVD, TV o
radio, videojuegos, remezclarlas o meterlas en una pista solo de música, hacerlas pasar por propias ni registrarlas en
ningún servicio de gestión de derechos.

**Content ID:** Mixkit no dice si sus pistas están registradas; ninguna lo indica y su licencia prohíbe registrarlas.
Por eso van con `contentId: null` («la fuente no lo dice»). Las 6 de Mixkit del 2026-12-13, igual
(antes decían `false` con el mismo dato; Mario, 2026-12-15). Si llega una reclamación: team@mixkit.co (lo pide la licencia).

Descarga: las [condiciones de uso](https://mixkit.co/terms/) (revisadas el 2025-10-02) prohíben bajar en masa con
scripts o bots; se bajaron solo las elegidas, de una en una, con `curl` y 15 s de pausa (65; 5 se descartaron tras
medirlas y se borraron, ver `MUSICA.md`). El MP3 es el mismo de la descarga oficial. El audio no se versiona. Todas en
estado «revisada» desde el 2026-12-15 (medidas, sin letra ni cortes; `MUSICA.md`): falta el gusto de Mario.

| Archivo | Pista | Autor | Enlace |
|---|---|---|---|
| epical-drums-03.mp3 | Epical Drums 03 | Grigoriy Nuzhny | https://assets.mixkit.co/music/678/678.mp3 |
| epical-drums-05.mp3 | Epical Drums 05 | Grigoriy Nuzhny | https://assets.mixkit.co/music/680/680.mp3 |
| training.mp3 | Training | Ahjay Stelino | https://assets.mixkit.co/music/53/53.mp3 |
| almost-game-time.mp3 | Almost Game Time | Ahjay Stelino | https://assets.mixkit.co/music/75/75.mp3 |
| epic-games.mp3 | Epic Games | Ahjay Stelino | https://assets.mixkit.co/music/76/76.mp3 |
| a-new-life.mp3 | A New Life | Eugenio Mininni | https://assets.mixkit.co/music/543/543.mp3 |
| masking-the-masters.mp3 | Masking the Masters | Eugenio Mininni | https://assets.mixkit.co/music/552/552.mp3 |
| lifes-a-movie.mp3 | Life's a Movie | Arulo | https://assets.mixkit.co/music/322/322.mp3 |
| the-3rd-day.mp3 | The 3rd Day | Eugenio Mininni | https://assets.mixkit.co/music/557/557.mp3 |
| epical-drums-01.mp3 | Epical Drums 01 | Grigoriy Nuzhny | https://assets.mixkit.co/music/676/676.mp3 |
| epical-drums-02.mp3 | Epical Drums 02 | Grigoriy Nuzhny | https://assets.mixkit.co/music/677/677.mp3 |
| epical-drums-06.mp3 | Epical Drums 06 | Grigoriy Nuzhny | https://assets.mixkit.co/music/686/686.mp3 |
| percussions-04.mp3 | Percussions 04 | Lily J | https://assets.mixkit.co/music/736/736.mp3 |
| beating-break.mp3 | Beating Break | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/174/174.mp3 |
| the-greatest-comeback.mp3 | The Greatest Comeback | Michael Ramir C. | https://assets.mixkit.co/music/1079/1079.mp3 |
| cant-get-you-off-my-mind.mp3 | Can't Get You Off My Mind | Michael Ramir C. | https://assets.mixkit.co/music/1210/1210.mp3 |
| sun-in-your-eyes.mp3 | Sun in Your Eyes | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/131/131.mp3 |
| lonerism.mp3 | Lonerism | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/159/159.mp3 |
| better-times-are-coming.mp3 | Better Times are Coming | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/173/173.mp3 |
| south-waves.mp3 | South Waves | Eugenio Mininni | https://assets.mixkit.co/music/555/555.mp3 |
| on-a-breezy-day.mp3 | On a Breezy Day | Michael Ramir C. | https://assets.mixkit.co/music/931/931.mp3 |
| house-02.mp3 | House 02 | Lily J | https://assets.mixkit.co/music/744/744.mp3 |
| slow-trance-morning.mp3 | Slow Trance Morning | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/123/123.mp3 |
| expressive-courage.mp3 | Expressive Courage | Diego Nava | https://assets.mixkit.co/music/468/468.mp3 |
| anthem-01.mp3 | Anthem #01 | Eugenio Mininni | https://assets.mixkit.co/music/567/567.mp3 |
| drum-and-bass-vibes.mp3 | Drum and Bass Vibes | Lily J | https://assets.mixkit.co/music/719/719.mp3 |
| friday-routine.mp3 | Friday Routine | Michael Ramir C. | https://assets.mixkit.co/music/1062/1062.mp3 |
| astro.mp3 | Astro | Arulo | https://assets.mixkit.co/music/255/255.mp3 |
| try-me.mp3 | Try Me | Arulo | https://assets.mixkit.co/music/235/235.mp3 |
| complicated.mp3 | Complicated | Arulo | https://assets.mixkit.co/music/281/281.mp3 |
| future-heartbreak-city.mp3 | Future Heartbreak City | Arulo | https://assets.mixkit.co/music/296/296.mp3 |
| its-legal-now.mp3 | It's Legal Now | Arulo | https://assets.mixkit.co/music/406/406.mp3 |
| complex-desire.mp3 | Complex Desire | Michael Ramir C. | https://assets.mixkit.co/music/1093/1093.mp3 |
| war-cry.mp3 | War Cry | Michael Ramir C. | https://assets.mixkit.co/music/1122/1122.mp3 |
| head-shot.mp3 | Head Shot | Michael Ramir C. | https://assets.mixkit.co/music/995/995.mp3 |
| till-the-end.mp3 | Till The End | Michael Ramir C. | https://assets.mixkit.co/music/1158/1158.mp3 |
| sweet-september.mp3 | Sweet September | Arulo | https://assets.mixkit.co/music/282/282.mp3 |
| lo-fi-02.mp3 | Lo-Fi 02 | Lily J | https://assets.mixkit.co/music/764/764.mp3 |
| lo-fi-04.mp3 | Lo-Fi 04 | Lily J | https://assets.mixkit.co/music/766/766.mp3 |
| serene-view.mp3 | Serene View | Arulo | https://assets.mixkit.co/music/443/443.mp3 |
| these-nights.mp3 | These Nights | Ahjay Stelino | https://assets.mixkit.co/music/104/104.mp3 |
| curiosity.mp3 | Curiosity | Diego Nava | https://assets.mixkit.co/music/480/480.mp3 |
| nav-type-3.mp3 | Nav Type 3 | Arulo | https://assets.mixkit.co/music/261/261.mp3 |
| run-away.mp3 | Run Away | Arulo | https://assets.mixkit.co/music/263/263.mp3 |
| close-up.mp3 | Close Up | Michael Ramir C. | https://assets.mixkit.co/music/1167/1167.mp3 |
| new-bass-01.mp3 | New Bass 01 | Lily J | https://assets.mixkit.co/music/720/720.mp3 |
| pop-track-01.mp3 | Pop Track 01 | Lily J | https://assets.mixkit.co/music/727/727.mp3 |
| pop-track-06.mp3 | Pop Track 06 | Lily J | https://assets.mixkit.co/music/732/732.mp3 |
| stylz.mp3 | Stylz | Ahjay Stelino | https://assets.mixkit.co/music/102/102.mp3 |
| im-under-the-radar.mp3 | I'm Under The Radar | Michael Ramir C. | https://assets.mixkit.co/music/933/933.mp3 |
| crumpled-letters.mp3 | Crumpled Letters | Michael Ramir C. | https://assets.mixkit.co/music/1170/1170.mp3 |
| digital-clouds.mp3 | Digital Clouds | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/175/175.mp3 |
| valley-sunset.mp3 | Valley Sunset | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/127/127.mp3 |
| pondering.mp3 | Pondering | Arulo | https://assets.mixkit.co/music/383/383.mp3 |
| ambient.mp3 | Ambient | Arulo | https://assets.mixkit.co/music/251/251.mp3 |
| feedback-dreams.mp3 | Feedback Dreams | Eugenio Mininni | https://assets.mixkit.co/music/588/588.mp3 |
| voxscape.mp3 | Voxscape | Eugenio Mininni | https://assets.mixkit.co/music/571/571.mp3 |
| sonor-2.mp3 | Sonor #2 | Eugenio Mininni | https://assets.mixkit.co/music/570/570.mp3 |
| red-lights-adhafera.mp3 | Red Lights Adhafera | Eugenio Mininni | https://assets.mixkit.co/music/563/563.mp3 |
| vastness.mp3 | Vastness | Andrew Ev | https://assets.mixkit.co/music/184/184.mp3 |

## Efectos de sonido (`biblioteca/sfx/`)

Los 6 de `propios/` los sintetiza la fábrica (`node fabrica/montar/acabado.mjs sfx`): licencia propia. El banco grabado
(`banco/<familia>/`) se descargó el 2026-12-13 y se amplió el 2026-12-14 (licencias comprobadas ese día; descargas del 14 y el 15); el audio no se versiona y en git solo está `biblioteca/sfx/indice.json`,
que apunta la fuente y la licencia **de cada archivo**.
Uso en el montaje: [`FABRICA.md`](FABRICA.md) §7. Investigación: [`EFECTOS.md`](investigacion/EFECTOS.md).

| Fuente | Archivos | Licencia | Atribución | Notas |
|---|---|---|---|---|
| [Kenney](https://kenney.nl): Interface Sounds, UI SFX Set, Casino Audio y RPG Audio, bajados de las páginas que Kenney subió a OpenGameArt ([1](https://opengameart.org/content/interface-sounds), [2](https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks), [3](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips), [4](https://opengameart.org/content/50-rpg-sound-effects)) | 31 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (dominio público; lo dice el `License.txt` de cada paquete) | no hace falta | uso comercial libre |
| [Mixkit](https://mixkit.co/free-sound-effects/) (Envato) | 533 (105 del 2026-12-13 + 428 del 2026-12-14) | [Mixkit Sound Effects Free License](https://mixkit.co/license/#sfxFree) | no hace falta | uso comercial en vídeos, redes y anuncios; **no se pueden redistribuir sueltos** (por eso el audio va fuera de git). Prohíbe la descarga masiva o automatizada: se bajaron uno a uno, solo los elegidos, con pausa entre archivos. URL de cada archivo en `indice.json` |
| [Kenney](https://kenney.nl) (2026-12-14): [Impact Sounds](https://kenney.nl/assets/impact-sounds), [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds), [Digital Audio](https://kenney.nl/assets/digital-audio), [Interface Sounds](https://kenney.nl/assets/interface-sounds), [UI Audio](https://kenney.nl/assets/ui-audio), [Casino Audio](https://kenney.nl/assets/casino-audio) y [RPG Audio](https://kenney.nl/assets/rpg-audio), bajados de kenney.nl | 119 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (lo dice el `License.txt` de cada paquete; comprobado el 2026-12-14) | no hace falta | uso comercial libre; sin repetir los 31 de arriba (comprobado por huella) |
| [OpenGameArt](https://opengameart.org): [Keyboard Soundpack 1](https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes) (Unicae Games) | 9 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (única licencia de la página, comprobada el 2026-12-14) | no hace falta | tecleo real y teclas sueltas; el autor pide, sin obligar, apoyo en Patreon |
| [OpenGameArt](https://opengameart.org): [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) (artisticdude) | 4 | CC0 1.0 (comprobada el 2026-12-14) | no hace falta | swish mínimos |
| [OpenGameArt](https://opengameart.org): [UI Sound Effects](https://opengameart.org/content/ui-sound-effects-button-clicks-user-feedback-notifications) (Robin Lamb, con muestras de las bibliotecas de dominio público VCSL y VSCO 2 CE) | 12 | CC0 1.0 (comprobada el 2026-12-14) | no hace falta | clics y avisos con notas de instrumentos |
| [OpenGameArt](https://opengameart.org): [Air Whoosh](https://opengameart.org/content/air-whoosh) (pyranostudios) | 1 | CC0 1.0 (comprobada el 2026-12-14) | no hace falta | se usa un tramo de 1 s del bucle |

Fuentes miradas y no usadas:
- **Sonniss GDC 2026** (royalty-free, sin atribución): la descarga directa pide superar un desafío de Cloudflare
  y el espejo de Google Drive daba «cuota superada». No se forzó.
- **Pixabay** (efectos): la web devuelve 403 (desafío de Cloudflare) a la descarga sin navegador.
- **Freesound CC0**: descargar el original pide cuenta.
- **99Sounds** ([licencia](https://99sounds.org/license/): libre de derechos, sin atribución; no se puede redistribuir):
  la descarga pasa por Gumroad y pide un correo. No se usó.
- **Mixkit, 6 efectos elegidos** (546, 788, 1144, 2155, 2354, 2523): su WAV da 403 (la ventana de descarga de 546 da un MP3). No se bajaron.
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
