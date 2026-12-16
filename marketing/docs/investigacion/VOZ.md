# Voz

> **Para qué lo usa el workflow:** elegir y usar el motor de la **voz local** (opción «Local» de «Nuevo vídeo»), gratis y
> en este ordenador, y saber qué voces hay. La de ElevenLabs la locuta Mario fuera (`docs/FABRICA.md` §5). El paso
> «Voz» (`workflow/pasos/voz.mjs`) lanza `fabrica/voz/decir.py` y luego `fabrica/voz/partir_audio.py`.
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean
> archivos sueltos por ronda o por encargo.

## Índice

- Motor de la voz local: Qwen3-TTS (2026-12-15)

## Motor de la voz local: Qwen3-TTS (2026-12-15)

### Lo que hace falta

- Licencia que permita el uso comercial, también de lo que genera.
- Español de España e inglés, con voz natural de anuncio (no de lector de textos).
- La **misma voz en todos los vídeos**, sin clonar a nadie real (ni al locutor de ElevenLabs).
- Que funcione en este ordenador: RTX 5060 de 8 GB, Python 3.14.

### Candidatos (licencias leídas el 2026-12-15)

| Motor | Licencia de los pesos | Español | Veredicto |
|---|---|---|---|
| [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Alibaba, 1.7B) | Apache-2.0 | sí (10 idiomas) | **elegido**: diseña una voz con una descripción y la clona igual en cada vídeo |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Apache-2.0 | 3 voces (`ef_dora`, `em_alex`, `em_santa`), por espeak-ng | rápido y pequeño, pero solo 3 voces en español, sin nota de calidad en su lista, y en Python 3.14 no se instala (`spacy` no compila) |
| [XTTS-v2](https://huggingface.co/coqui/XTTS-v2) (Coqui) | Coqui Public Model License: solo uso no comercial | sí | descartado por la licencia |
| [F5-TTS](https://github.com/SWivid/F5-TTS) | CC-BY-NC (el código es MIT) | sí | descartado por la licencia |

### Cómo se usa

- **Voz de referencia por idioma** (`fabrica/voz/voces/<idioma>.wav` y `.json`): se crea una vez con el modelo
  VoiceDesign a partir de una descripción («hombre de unos treinta, de España, cálido y cercano, voz de anuncio…») y una
  frase fija (`decir.py --disena es`). Es una voz inventada: no es de nadie.
- **Cada vídeo** (`decir.py <número>`): el modelo Base la clona con `create_voice_clone_prompt` y dice cada línea de
  `textos-voz/<id>/<id>.txt` por separado, con la misma semilla; las une con 0,4 s de pausa en `textos-voz/<id>/<id>.wav` y
  `partir_audio.py` la alinea y la corta como la de ElevenLabs.
- Modelos (Hugging Face, en `~/.cache/huggingface/`): `Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`,
  `Qwen/Qwen3-TTS-12Hz-1.7B-Base` y `Qwen/Qwen3-TTS-Tokenizer-12Hz`.
- Instalación: `docs/FABRICA.md` §5 y `fabrica/voz/requirements.txt`.

### Prueba en este ordenador (2026-12-15)

- Instalación: torch 2.11.0+cu128, qwen-tts 0.1.1 y transformers 4.57.3 en Python 3.14, sin FlashAttention (va con la
  atención por defecto). Modelos: 3,9 GB cada uno de los dos 1.7B y 0,7 GB el tokenizador.
- `decir.py --disena es`: 32 s en total (carga incluida); 5,7 s de voz. Whisper la transcribe entera.
- `decir.py --disena en`: 6,2 s de voz, transcrita entera.
- `decir.py 60` (texto de `060-iva-incluido`, 7 líneas con cifras dichas en palabras): 38 s en total, 31,8 s de voz,
  −16,9 LUFS y pico −0,8 dBFS. Whisper oye todas las frases y todas las cifras («826,45», «173,55»).
- `partir_audio.py 60 … --prueba`: **OK**, peor frase 0,83 (el mismo umbral que la de ElevenLabs).
- Las voces de referencia (`voces/es.wav` y `voces/en.wav`, con su `.json`) van en git: así la voz es la misma en
  cualquier ordenador.
- **Veredicto de Mario (2026-12-15):** la de **inglés le gusta**; la de **español no**: pronuncia mal algunas palabras.
  En español se sigue con ElevenLabs, y el formulario no deja elegir «Local» con «Español» (`workflow/pasos/nuevo.mjs`).

### Fuentes consultadas (2026-12-15)

- [QwenLM/Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS): modelos, idiomas, API (`generate_voice_design`,
  `create_voice_clone_prompt`, `generate_voice_clone`) y licencia Apache-2.0.
- [hexgrad/Kokoro-82M, VOICES.md](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md): voces en español.
- [coqui/XTTS-v2](https://huggingface.co/coqui/XTTS-v2): Coqui Public Model License.
- [SWivid/F5-TTS](https://github.com/SWivid/F5-TTS): pesos CC-BY-NC por los datos de entrenamiento (Emilia).
