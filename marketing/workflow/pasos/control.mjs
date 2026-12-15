// Paso «Control de calidad» del vídeo montado (entrega/video.mp4). Lo que se mide con números; lo que se ve (recortes
// con hueco, letras enteras) lo revisan Claude, a tamaño real, y Mario.
// Uso: node workflow/pasos/control.mjs <número> [--abrir]
//   --abrir: si no pasa, abre el vídeo y avisa en el escritorio (si pasa, lo abre «mover» ya en 3-montados).
// Fallos (el vídeo no sale así): medidas, fps, códec, sonoridad, pico, música con Content ID o sin licencia apuntada.
// Avisos (mirar): negros, duración distinta del guion, música repetida en los tres vídeos anteriores, portada o texto.
// Deja pruebas/control.json y devuelve { aprobado, fallos, avisos, medidas, mensaje, html }.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { argumentos, paso, buscaVideo, leeGuion, opciones, ETAPAS, VIDEOS, BIBLIOTECA, apunta, avisa, abre, rel, aHtml } from './comun.mjs';

const LUFS = [-15, -13], PICO = -1.0;

paso(() => {
  const a = argumentos(), [clave] = a._;
  const v = buscaVideo(clave), g = leeGuion(v.carpeta) || {};
  const video = path.join(v.carpeta, 'entrega/video.mp4');
  if (!fs.existsSync(video)) throw new Error(`${v.id}: no hay ${rel(video)}; primero hay que montarlo`);
  const fallos = [], avisos = [];

  // ── Imagen ──
  const p = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration', '-of', 'json', video], { encoding: 'utf8' }).stdout);
  const iv = p.streams.find(s => s.codec_type === 'video'), ia = p.streams.find(s => s.codec_type === 'audio');
  const [fn, fd] = iv.r_frame_rate.split('/').map(Number), fps = fn / fd, dur = +p.format.duration;
  if (iv.width !== 1080 || iv.height !== 1920) fallos.push(`medidas ${iv.width}×${iv.height} (tienen que ser 1080×1920)`);
  if (Math.abs(fps - 30) > 0.01) fallos.push(`${fps.toFixed(2)} fps (tienen que ser 30)`);
  if (iv.codec_name !== 'h264' || iv.pix_fmt !== 'yuv420p') fallos.push(`vídeo ${iv.codec_name}/${iv.pix_fmt} (tiene que ser h264/yuv420p)`);
  if (!ia) fallos.push('no tiene sonido');
  if (g.total && !g.voz && !g.elementos && Math.abs(dur - g.total) > 0.15) avisos.push(`dura ${dur.toFixed(2)} s y el guion dice ${g.total} s`);
  // ── Opciones de «Nuevo vídeo»: que el guion las cumpla ──
  const op = opciones(v.carpeta);
  if (op.guardadas) {
    if (op.voz !== 'sin' && !g.voz) fallos.push('Mario eligió voz y el guion no la lleva ("voz": true)');
    if (op.voz === 'sin' && g.voz) fallos.push('Mario eligió «sin voz» y el guion lleva "voz": true');
    if (!op.musica && g.musica) fallos.push(`Mario eligió sin música y el guion lleva «${g.musica}»`);
    if (op.musica && !g.musica) avisos.push('Mario eligió música de fondo y el guion no lleva');
  }

  // ── Sonido: sonoridad integrada y pico verdadero (EBU R128) ──
  const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', video, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const resumen = e.slice(e.lastIndexOf('Summary:'));
  const lufs = +(/I:\s+(-?[\d.]+) LUFS/.exec(resumen)?.[1] ?? NaN), pico = +(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(resumen)?.[1] ?? NaN);
  if (!(lufs >= LUFS[0] && lufs <= LUFS[1])) fallos.push(`sonoridad ${lufs} LUFS (tiene que estar entre ${LUFS[0]} y ${LUFS[1]}; objetivo −14)`);
  if (!(pico <= PICO)) fallos.push(`pico ${pico} dBTP (como mucho ${PICO})`);

  // ── Negros de más de 0,4 s ──
  const b = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', video, '-vf', 'blackdetect=d=0.4:pix_th=0.08', '-an', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  for (const m of b.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)) avisos.push(`negro de ${m[1]} s a ${m[2]} s`);

  // ── Música: licencia y que no se repita en los tres vídeos anteriores ──
  const indice = path.join(BIBLIOTECA, 'musica/indice.json');
  if (g.musica) {
    const pistas = fs.existsSync(indice) ? JSON.parse(fs.readFileSync(indice, 'utf8')).pistas : [];
    const pista = pistas.find(x => x.archivo === g.musica);
    if (!pista) fallos.push(`la música «${g.musica}» no está en biblioteca/musica/indice.json (sin licencia apuntada)`);
    else {
      if (pista.contentId === true) fallos.push(`la música «${g.musica}» tiene Content ID registrado`);
      if (pista.estado === 'descartada') fallos.push(`la música «${g.musica}» está descartada: ${pista.nota || ''}`);
    }
    const anteriores = [];
    for (const et of ETAPAS) for (const id of fs.existsSync(path.join(VIDEOS, et)) ? fs.readdirSync(path.join(VIDEOS, et)) : []) {
      if (/^\d{3}-/.test(id) && id.slice(0, 3) < v.numero) { const gg = leeGuion(path.join(VIDEOS, et, id)); if (gg?.musica) anteriores.push([id, gg.musica]); }
    }
    const repetida = anteriores.sort().slice(-3).filter(([, m]) => m === g.musica).map(([id]) => id);
    if (repetida.length) avisos.push(`la música se repite con ${repetida.join(', ')} (no más de una vez en tres vídeos seguidos)`);
  }
  for (const f of ['portada.png', 'texto.txt']) if (!fs.existsSync(path.join(v.carpeta, 'entrega', f))) avisos.push(`falta entrega/${f}`);

  const medidas = { duracion: +dur.toFixed(2), medidas: `${iv.width}×${iv.height}`, fps: +fps.toFixed(2), lufs, pico };
  const informe = { video: v.id, fecha: new Date().toISOString(), aprobado: !fallos.length, fallos, avisos, medidas };
  fs.mkdirSync(path.join(v.carpeta, 'pruebas'), { recursive: true });
  fs.writeFileSync(path.join(v.carpeta, 'pruebas/control.json'), JSON.stringify(informe, null, 1));
  apunta(v.carpeta, `control: ${fallos.length ? `${fallos.length} fallos` : 'bien'}, ${avisos.length} avisos (${lufs} LUFS, pico ${pico} dBTP)`);
  const lineas = [...fallos.map(x => `✗ ${x}`), ...avisos.map(x => `! ${x}`)];
  const mensaje = `${fallos.length ? 'NO PASA' : 'PASA'} · ${dur.toFixed(1)} s · ${lufs} LUFS · pico ${pico} dBTP${lineas.length ? '\n' + lineas.join('\n') : ''}`;
  const html = `<b>Control de calidad: ${fallos.length ? 'no pasa' : 'pasa'}</b> · ${dur.toFixed(1)} s · ${lufs} LUFS · pico ${pico} dBTP`
    + (fallos.length ? `\n\n<b>Fallos</b> (así no sale):\n${fallos.map(x => `✗ ${aHtml(x)}`).join('\n')}` : '')
    + (avisos.length ? `\n\n<b>Avisos</b> (míralos):\n${avisos.map(x => `! ${aHtml(x)}`).join('\n')}` : '');
  if (fallos.length && a.abrir) { abre(video); avisa(`Vídeo ${v.numero}: no pasa el control`, 'Revísalo y contesta en el formulario'); }
  return { ...informe, mensaje, html };
});
