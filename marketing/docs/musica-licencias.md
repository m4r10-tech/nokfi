# Música de los vídeos (archivos en musica/, no se versionan)

Todas de Pixabay Music, con la [licencia de contenido de Pixabay](https://pixabay.com/service/license-summary/):
uso comercial en redes sin atribución. Comprobado el 2026-10-11 que **no** están
registradas en Content ID (para evitar reclamaciones automáticas).

| Archivo | Pista | Autor | Página |
|---|---|---|---|
| 1-chill-lofi-theme.mp3 | Chill LoFi Theme | Howling_Hound_Music | https://pixabay.com/music/beats-chill-lofi-theme-188421/ |
| 2-bit-shift.mp3 | Bit Shift | Turning_Pages | https://pixabay.com/music/beats-bit-shift-607367/ |
| 3-music-promotion.mp3 | Music Promotion | MiroMaxMusic | https://pixabay.com/music/corporate-music-promotion-513944/ |

## Pistas añadidas el 2026-12-06 (investigador de música, [`musica-01.md`](investigacion/musica-01.md))

| Archivo | Pista | Autor | Licencia | Página | Para |
|---|---|---|---|---|---|
| 4-tokyo-sunset.mp3 | Tokyo Sunset (Lofi, Peaceful, Soft) | HoliznaCC0 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (dominio público; comprobado en la página de la pista el 2026-12-06) | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/tokyo-sunset-lofi-peaceful-soft/ | M4 y escenas S |
| 5-technology-synthpop.mp3 | Technology Synthpop No Copyright | MiroMaxMusic | [Pixabay Content License](https://pixabay.com/service/license-summary/) | https://pixabay.com/music/synth-pop-technology-synthpop-no-copyright-633148/ | modelos A |
| 6-dark-synthwave.mp3 | Dark Synthwave | Kulakovka | [Pixabay Content License](https://pixabay.com/service/license-summary/) | https://pixabay.com/music/synthwave-dark-synthwave-624644/ | A1, A2 |

Las dos de Pixabay se comprobaron el 2026-12-06 antes de descargarlas: su página **no** lleva la etiqueta «Content ID
Registered» (MiroMaxMusic figura en BMI como compositor, igual que nuestra pista 3; eso no es Content ID).

Content ID de Tokyo Sunset: Free Music Archive no lo indica; riesgo bajo (CC0, pero un tercero podría registrarla).

**Pendientes de descargar** (serán la 7, la 8 y la 9): Business Technology No Copyright (MiroMaxMusic), Pizzicato
Flow (VitMatNotes) y Time_is_Ticking_138 (ChaoticWinds); enlaces en `musica-01.md`. El día de la descarga: comprobar que su
página NO dice «Content ID Registered», nombrarlas `7-…`, `8-…`, `9-…` y apuntar aquí el enlace y la fecha de la comprobación.

## Efectos de sonido (banco, `fabrica/recursos/sfx/banco/`, descargado el 2026-12-13)

El audio no se versiona; en git solo está `banco/indice.json`, que apunta la fuente y la licencia **de cada archivo**.
Uso en el montaje: [`FABRICA.md`](FABRICA.md) §7. Investigación: [`efectos-de-sonido.md`](investigacion/efectos-de-sonido.md).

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
