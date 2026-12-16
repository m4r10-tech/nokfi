// Paso «Voz»: deja lista la voz en off del vídeo ANTES de programar la escena (la escena se sincroniza con ella).
// Uso: node workflow/pasos/voz.mjs <número>
// Según la opción «Voz» de «Nuevo vídeo» (entrada.md):
//   - sin: nada que hacer;
//   - local: fabrica/voz/decir.py lee textos-voz/<id>/<id>.txt y deja textos-voz/<id>/<id>.wav (se rehace si el texto cambia);
//   - elevenlabs: espera a que Mario deje el audio como textos-voz/<id>/<id>.mp3 (o .wav, .m4a…): formulario «Falta la voz».
// Con el audio, fabrica/voz/partir_audio.py lo alinea con el texto y deja voz/voz.wav y voz/tiempos.json en la carpeta.
// Los vídeos de antes (sin opciones en entrada.md) siguen como siempre: si su guion lleva voz, esperan esos dos archivos.
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, buscaVideo, leeGuion, opciones, MARKETING, textosVoz, ejecuta, apunta, avisa, rel } from './comun.mjs';

const PY = path.join(MARKETING, 'fabrica/voz/.venv/bin/python');
const AUDIOS = ['.mp3', '.wav', '.m4a', '.mpeg', '.ogg', '.flac'];   // los mismos que partir_audio.py
const sinEtiquetas = (l) => l.replace(/^(\[[^\]]*\]\s*)+/, '');   // «[calm] Hola.» → «Hola.» (la etiqueta no se dice)

paso(() => {
  const [num] = argumentos()._;
  const v = buscaVideo(num), op = opciones(v.carpeta);
  const wav = path.join(v.carpeta, 'voz/voz.wav'), tiempos = path.join(v.carpeta, 'voz/tiempos.json');
  const hecha = () => fs.existsSync(wav) && fs.existsSync(tiempos);

  if (!op.guardadas) {   // vídeo de antes de las opciones
    const g = leeGuion(v.carpeta) || {};
    if (!(g.elementos || g.voz)) return { necesita: false, lista: true, mensaje: 'Vídeo sin voz: nada que hacer' };
    return { necesita: true, lista: hecha(), mensaje: hecha() ? `Voz lista: ${rel(wav)}`
      : `Falta la voz de ${v.id}: deja voz/voz.wav y voz/tiempos.json en ${rel(v.carpeta)} (fabrica/voz/partir_audio.py) y pulsa «Ya está».` };
  }
  if (op.voz === 'sin') return { necesita: false, lista: true, mensaje: 'Vídeo sin voz: nada que hacer' };

  const dir = textosVoz(v.id), txt = path.join(dir, `${v.id}.txt`);
  if (!fs.existsSync(txt)) throw new Error(`falta el texto de la voz, ${rel(txt)} (una frase por línea): lo escribe el brief. Elige «Arreglar» o escríbelo y «Reintentar».`);
  const frases = fs.readFileSync(txt, 'utf8').split('\n').map((l) => sinEtiquetas(l.trim())).filter(Boolean);
  if (hecha() && JSON.stringify(JSON.parse(fs.readFileSync(tiempos, 'utf8')).frases) === JSON.stringify(frases))
    return { necesita: true, lista: true, mensaje: `Voz lista: ${rel(wav)}` };

  const audios = () => (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => path.parse(f).name === v.id && AUDIOS.includes(path.extname(f).toLowerCase()));
  const hay = audios();
  if (hay.length > 1) throw new Error(`para ${v.id} hay ${hay.length} audios en textos-voz/${v.id}/ (${hay.join(', ')}): deja solo uno.`);
  let audio = hay[0] ? path.join(dir, hay[0]) : null;
  const viejo = audio && fs.statSync(audio).mtimeMs < fs.statSync(txt).mtimeMs;   // el texto ha cambiado después del audio
  const lengua = op.idioma === 'en' ? ['--idioma', 'en'] : [];

  if (op.voz === 'local' && (!audio || viejo)) {
    if (audio && path.basename(audio) !== `${v.id}.wav`) throw new Error(`el texto ha cambiado después de ${rel(audio)}, que no lo ha hecho la voz local: bórralo tú (o vuelve a locutarlo) y reintenta.`);
    const r = ejecuta(PY, [path.join(MARKETING, 'fabrica/voz/decir.py'), v.id, ...lengua]);
    apunta(v.carpeta, r.ok ? 'voz local generada' : 'la voz local ha fallado');
    if (!r.ok) throw new Error(`la voz local ha fallado:\n${r.salida.split('\n').slice(-15).join('\n')}`);
    audio = path.join(dir, `${v.id}.wav`);
  }
  if (!audio || (viejo && op.voz === 'elevenlabs')) {
    const mensaje = `${viejo ? `El texto de la voz ha cambiado después de grabar ${path.basename(audio)}: vuelve a locutarlo. ` : ''}Falta la voz de ${v.id}.
1. Abre ${txt} y pega su texto en ElevenLabs (una frase por línea; lo que va entre corchetes al principio, como [calm], es una indicación para la voz).
2. Descarga el audio y guárdalo como ${path.join(dir, `${v.id}.mp3`)}${viejo ? ` (en lugar de ${path.basename(audio)})` : ''}.
3. Pulsa «Ya está».`;
    avisa(`Falta la voz de ${v.id}`, `Locútala en ElevenLabs y déjala en textos-voz/${v.id}/`);
    return { necesita: true, lista: false, mensaje };
  }

  const r = ejecuta(PY, [path.join(MARKETING, 'fabrica/voz/partir_audio.py'), v.id, audio, ...lengua]);
  const ultima = r.salida.split('\n').filter(Boolean).at(-1) || '';
  if (!r.ok || !hecha() || !/ (OK|DUDOSO) /.test(ultima)) throw new Error(`no se ha podido alinear la voz con el texto (fabrica/voz/partir_audio.py):\n${r.salida.split('\n').slice(-15).join('\n')}`);
  apunta(v.carpeta, `voz alineada: ${ultima}`);
  if (/ DUDOSO /.test(ultima)) avisa(`Voz dudosa en ${v.id}`, 'Alguna frase no se entiende bien: escúchala en el borrador');
  return { necesita: true, lista: true, mensaje: `Voz lista: ${ultima}` };
});
