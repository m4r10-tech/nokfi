// Paso «Montar»: renderiza el vídeo con su montador (sin-voz.mjs o con-voz.mjs, según el guion) y deja la hoja de
// contactos en pruebas/hoja.jpg.
// Uso: node workflow/pasos/montar.mjs <número> borrador|final [--abrir]
//   borrador: rápido, sin acabado («--borrador»), para revisar; final: con el acabado «pro» (lo normal), para publicar.
//   --abrir: al terminar, abre el vídeo en el reproductor y avisa en el escritorio.
// El borrador se trabaja en 2-preparados: si el vídeo está en otra etapa (p. ej. 3-montados, al corregir la versión
// final), pasa allí antes de montar. Un vídeo aprobado no se vuelve a montar (tiene que salir idéntico). Con voz, antes
// comprueba que la voz corresponde a su texto (voz.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, buscaVideo, pasaA, leeGuion, montadorDe, opciones, MARKETING, ejecuta, apunta, avisa, abre, rel, aHtml, ultimoResumen } from './comun.mjs';

paso(() => {
  const a = argumentos(), [clave, modo] = a._;
  if (!['borrador', 'final'].includes(modo)) throw new Error('modo: borrador o final');
  let v = buscaVideo(clave);
  if (v.etapa === '4-aprobados') throw new Error(`${v.id} está aprobado: no se vuelve a montar, para que salga idéntico`);
  const g = leeGuion(v.carpeta);
  if (!g) throw new Error(`${v.id} no tiene guion.json todavía`);
  let movido = '';
  if (modo === 'borrador' && v.etapa !== '2-preparados') { const de = v.etapa; v = pasaA(v, '2-preparados'); movido = `Pasa de ${de} a 2-preparados (el borrador se trabaja ahí).`; }
  // Con voz (opción de «Nuevo vídeo»), que sea la del texto de ahora: si una corrección lo ha cambiado, voz.mjs la rehace
  // (voz local) o dice qué falta (ElevenLabs); con la voz vieja, la escena iría a destiempo.
  if (opciones(v.carpeta).voz !== 'sin') {
    const rv = ejecuta('node', [path.join(MARKETING, 'workflow/pasos/voz.mjs'), v.numero]);
    let jv = null; try { jv = JSON.parse(rv.salida.split('\n').filter((l) => l.startsWith('{')).at(-1)); } catch {}
    if (!jv?.ok) throw new Error(`antes de montar, la voz: ${jv?.error || rv.salida.split('\n').slice(-10).join('\n')}`);
    if (!jv.lista) throw new Error(`antes de montar, la voz no está lista. ${jv.mensaje}\nCuando la tengas, elige «Reintentar».`);
  }
  const montador = montadorDe(g);
  apunta(v.carpeta, `montaje ${modo} con ${path.basename(montador)}`);
  const t0 = Date.now();
  const r = ejecuta('node', [montador, v.carpeta, ...(modo === 'borrador' ? ['--borrador'] : [])]);
  if (!r.ok) {
    apunta(v.carpeta, `el montaje ${modo} falla`);
    throw new Error(`el montaje ${modo} de ${v.id} ha fallado:\n${r.salida.split('\n').slice(-25).join('\n')}`);
  }
  const video = path.join(v.carpeta, 'entrega/video.mp4');
  if (!fs.existsSync(video)) throw new Error(`el montador no ha dejado ${rel(video)}`);
  // hoja de contactos: un fotograma por segundo, 6 por fila
  const dur = +ejecuta('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).salida;
  const filas = Math.max(1, Math.ceil(dur / 6));
  fs.mkdirSync(path.join(v.carpeta, 'pruebas'), { recursive: true });
  const hoja = path.join(v.carpeta, 'pruebas/hoja.jpg');
  ejecuta('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `fps=1,scale=216:384,tile=6x${filas}:padding=6:color=0x0B1A33`, '-frames:v', '1', '-q:v', '3', hoja]);
  const min = ((Date.now() - t0) / 60000).toFixed(1);
  apunta(v.carpeta, `montaje ${modo} hecho en ${min} min: ${rel(video)} (${dur.toFixed(1)} s)`);
  if (a.abrir) { abre(video); avisa(`Vídeo ${v.numero}: ${modo} listo`, 'Revísalo y contesta en el formulario'); }
  const ultimo = ultimoResumen(v.carpeta);
  const html = `<b>${modo === 'borrador' ? 'Borrador' : 'Versión final'} de ${v.id}</b> (${dur.toFixed(1)} s, montado en ${min} min)${a.abrir ? ', abierto en tu reproductor' : ''}.${movido ? `\n${movido}` : ''}
Vídeo: <code>marketing/${rel(video)}</code>
Hoja de contactos (un fotograma por segundo): <code>marketing/${rel(hoja)}</code>${ultimo ? `\n\n<b>Lo último que ha contado Claude («${ultimo.encargo}»):</b>\n${aHtml(ultimo.resumen)}` : ''}`;
  return { video: rel(video), hoja: rel(hoja), carpeta: rel(v.carpeta), etapa: v.etapa, duracion: +dur.toFixed(2), minutos: +min, montador: path.basename(montador), mensaje: `${modo === 'borrador' ? 'Borrador' : 'Versión final'} de ${v.id}: ${rel(video)} (${dur.toFixed(1)} s, ${min} min)`, html };
});
