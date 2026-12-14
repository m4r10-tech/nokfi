// Paso «Voz»: mira si el vídeo lleva voz y si ya está lista (voz/voz.wav + voz/tiempos.json).
// Uso: node workflow/pasos/voz.mjs <número>
// Hoy la voz se pone a mano (fabrica/voz/partir_audio.py); cuando esté el motor de voz local (fabrica/voz/decir.py,
// ver docs/investigacion/VOZ.md), este paso la generará solo a partir de voz/texto.txt.
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, buscaVideo, leeGuion, MARKETING, ejecuta, apunta, rel } from './comun.mjs';

paso(() => {
  const [clave] = argumentos()._;
  const v = buscaVideo(clave), g = leeGuion(v.carpeta) || {};
  const necesita = !!(g.elementos || g.voz);
  if (!necesita) return { necesita: false, lista: true, mensaje: 'Vídeo sin voz: nada que hacer' };
  const wav = path.join(v.carpeta, 'voz/voz.wav'), tiempos = path.join(v.carpeta, 'voz/tiempos.json');
  const motor = path.join(MARKETING, 'fabrica/voz/decir.py'), texto = path.join(v.carpeta, 'voz/texto.txt');
  if (!(fs.existsSync(wav) && fs.existsSync(tiempos)) && fs.existsSync(motor) && fs.existsSync(texto)) {
    const r = ejecuta(path.join(MARKETING, 'fabrica/voz/.venv/bin/python'), [motor, v.carpeta]);
    apunta(v.carpeta, r.ok ? 'voz generada con el motor local' : 'el motor de voz local ha fallado');
    if (!r.ok) throw new Error(`el motor de voz ha fallado:\n${r.salida.split('\n').slice(-15).join('\n')}`);
  }
  const lista = fs.existsSync(wav) && fs.existsSync(tiempos);
  return {
    necesita: true, lista,
    mensaje: lista ? `Voz lista: ${rel(wav)}`
      : `Falta la voz de ${v.id}: deja voz/voz.wav y voz/tiempos.json en ${rel(v.carpeta)} (fabrica/voz/partir_audio.py) y pulsa «Ya está».`
  };
});
