"""marketing/fabrica/voz/decir.py — voz local, gratis y en este ordenador: lee textos-voz/<id>/<id>.txt y deja textos-voz/<id>/<id>.wav.

Motor: Qwen3-TTS (Apache-2.0, https://github.com/QwenLM/Qwen3-TTS), en la GPU. La voz es siempre la misma: una voz de
referencia por idioma (fabrica/voz/voces/<idioma>.wav, con su texto y su descripción en <idioma>.json), diseñada una
vez a partir de una descripción (--disena) y clonada después en cada vídeo con el modelo Base. Cada línea del texto se
dice por separado y se une con una pausa; luego fabrica/voz/partir_audio.py la alinea y la corta como la de ElevenLabs.
Lo lanza el paso «Voz» del workflow (workflow/pasos/voz.mjs) cuando el vídeo lleva «voz local». Motor y voces:
docs/investigacion/VOZ.md.

Uso (desde marketing/; el vídeo, por su número o por su carpeta):
  fabrica/voz/.venv/bin/python fabrica/voz/decir.py <vídeo> [--idioma es|en]
  fabrica/voz/.venv/bin/python fabrica/voz/decir.py --disena es|en ["descripción de la voz, en inglés"]   # rehace la voz de referencia
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from partir_audio import AUDIOS, frases_de, id_de, textos_de  # el mismo texto y los mismos audios que lee partir_audio

VOCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voces')
LENGUAS = {'es': 'Spanish', 'en': 'English'}
MODELO = 'Qwen/Qwen3-TTS-12Hz-1.7B-{}'
SEMILLA = 7             # misma semilla, misma voz
PAUSA = 0.40            # silencio entre frases (partir_audio.py lo respeta entre 0,28 y 0,50 s)
LOTE = 6                # frases por pasada en la GPU (8 GB de VRAM)
# Lo que dice la voz de referencia y cómo es (la descripción va en inglés: el modelo la entiende mejor).
REFERENCIA = {
    'es': 'Hola, soy la voz de Nokfi. En un minuto te enseño cómo llevar tus facturas sin perder la tarde con el Excel.',
    'en': "Hi, I'm the voice of Nokfi. In one minute I'll show you how to handle your invoices without losing your afternoon.",
}
DESCRIPCION = {
    'es': 'A man in his thirties from Spain speaking Castilian Spanish: warm, confident and close, like a friendly social '
          'media ad voice-over. Clear diction, medium-fast pace, natural intonation, never exaggerated.',
    'en': 'An American man in his thirties: warm, confident and close, like a friendly social media ad voice-over. '
          'Clear diction, medium-fast pace, natural intonation, never exaggerated.',
}


def modelo(tipo):
    return Qwen3TTSModel.from_pretrained(MODELO.format(tipo), device_map='cuda:0', dtype=torch.bfloat16)


def a_pico(audio, db=-1.0):
    """Pico a −1 dBFS, como los efectos de la biblioteca (la sonoridad final la pone el montador)."""
    pico = float(np.abs(audio).max())
    return audio * (10 ** (db / 20) / pico) if pico > 0 else audio


def disena(idioma, descripcion):
    torch.manual_seed(SEMILLA)
    wavs, sr = modelo('VoiceDesign').generate_voice_design(text=REFERENCIA[idioma], language=LENGUAS[idioma], instruct=descripcion)
    os.makedirs(VOCES, exist_ok=True)
    sf.write(os.path.join(VOCES, f'{idioma}.wav'), a_pico(np.asarray(wavs[0], dtype=np.float32)), sr, subtype='PCM_16')
    json.dump({'texto': REFERENCIA[idioma], 'descripcion': descripcion, 'semilla': SEMILLA, 'modelo': MODELO.format('VoiceDesign')},
              open(os.path.join(VOCES, f'{idioma}.json'), 'w'), ensure_ascii=False, indent=1)
    print(f'voz de referencia ({idioma}): fabrica/voz/voces/{idioma}.wav · {len(wavs[0]) / sr:.1f} s')


def decir(vid, idioma):
    d = textos_de(vid)
    otros = [f for f in (os.listdir(d) if os.path.isdir(d) else []) if os.path.splitext(f)[0] == vid and f.lower().endswith(AUDIOS) and f != f'{vid}.wav']
    if otros: sys.exit(f'Ya hay otro audio para {vid} en textos-voz/{vid}/ ({", ".join(otros)}): la voz local no lo sustituye.')
    ref = os.path.join(VOCES, f'{idioma}.wav')
    if not os.path.exists(ref): sys.exit(f'Falta la voz de referencia {ref}: fabrica/voz/.venv/bin/python fabrica/voz/decir.py --disena {idioma}')
    meta = json.load(open(os.path.join(VOCES, f'{idioma}.json')))
    frases = frases_de(vid)
    m = modelo('Base')
    prompt = m.create_voice_clone_prompt(ref_audio=ref, ref_text=meta['texto'])
    torch.manual_seed(SEMILLA)
    dichas, sr = [], None
    for i in range(0, len(frases), LOTE):
        trozo = frases[i:i + LOTE]
        wavs, sr = m.generate_voice_clone(text=trozo, language=[LENGUAS[idioma]] * len(trozo), voice_clone_prompt=prompt)
        dichas += [np.asarray(w, dtype=np.float32) for w in wavs]
    silencio = np.zeros(int(PAUSA * sr), dtype=np.float32)
    audio = np.concatenate([x for w in dichas for x in (w, silencio)][:-1])
    sf.write(os.path.join(d, f'{vid}.wav'), a_pico(audio), sr, subtype='PCM_16')
    print(f'{vid}: {len(frases)} frases · {len(audio) / sr:.1f} s → textos-voz/{vid}/{vid}.wav', flush=True)


def main():
    idioma = sys.argv[sys.argv.index('--idioma') + 1] if '--idioma' in sys.argv else 'es'
    if '--disena' in sys.argv:
        idioma = sys.argv[sys.argv.index('--disena') + 1]
        resto = sys.argv[sys.argv.index('--disena') + 2:]
        if idioma not in LENGUAS: sys.exit(f'--disena {idioma}: tiene que ser es o en')
        return disena(idioma, resto[0] if resto else DESCRIPCION[idioma])
    if idioma not in LENGUAS: sys.exit(f'--idioma {idioma}: tiene que ser es o en')
    if len(sys.argv) < 2 or sys.argv[1].startswith('--'): sys.exit(__doc__)
    decir(id_de(sys.argv[1]), idioma)


if __name__ == '__main__':
    main()
