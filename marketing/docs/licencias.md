# Licencias de la música y los efectos de sonido

> Lo que se descarga para la fábrica, con su licencia y la fecha en que se comprobó. El audio está en `biblioteca/`
> (fuera de git); los índices (`biblioteca/musica/indice.json`, `biblioteca/sfx/indice.json`) llevan lo mismo por
> archivo. Cada vez que se descarga algo, se apunta aquí.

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
