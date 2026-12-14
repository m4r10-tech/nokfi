// marketing/fabrica/montar/acabado.mjs — acabado común de los montadores (sin-voz.mjs y con-voz.mjs), todo opt-in por guion.
// Si el guion no lleva ninguno de estos campos, los montadores no llaman a nada de aquí y el vídeo sale idéntico.
//
//   "desenfoque": N          desenfoque de movimiento real: N subfotogramas por fotograma (2-16), promediados.
//                            El obturador abre medio fotograma ("obturador": 0.5, como una cámara a 180°): lo quieto
//                            queda idéntico y lo que se mueve deja estela.
//   "acabado": "pro" | {…}   imagen y exportación. "pro" = desenfoque 8 + captura PNG + gradación suave + viñeta
//                            ligera + nitidez para el texto + exportación para TikTok/Reels. Por partes:
//                            { preset, desenfoque, obturador, captura: "png"|"jpeg", calidad (JPEG), gradacion:
//                            { contraste: 0-0.1 (curva que abre las luces sin tocar los negros), saturacion } | false, vineta: 0-1,
//                            nitidez: 0-1, crf }
//   "sfx": [{ t, s, vol, cada, hasta }]   efectos de biblioteca/sfx/ (índice: biblioteca/sfx/indice.json). «t» es el instante
//                            del GOLPE del efecto (el centro de un whoosh, el final de un riser), no su comienzo.
//                            Con «cada» y «hasta» se repite (tic de contador). En con-voz.mjs, «t» admite anclas de la voz.
//                            «s» también vale un efecto del banco grabado: "whoosh-corto-1" o "transicion/whoosh-corto-1".
//   "sfxAuto": true | {…}    (sin-voz.mjs) efectos automáticos por evento de escena: transicion, titular, salto, golpe, contador.
//   "sfxBiblioteca": true    los efectos de siempre (zas, pop, clic, golpe…) suenan con la biblioteca nueva.
//   "ducking": true | {…}    la música se aparta debajo de la voz y de los efectos (compresor con llave).
//   "techoSfx": -9           (sin-voz.mjs) los picos de los efectos se limitan 9 dB por debajo del más alto antes de
//                            mezclar: el limitador final ya no hunde la música en cada golpe.
//
// Biblioteca de efectos (sintetizados aquí con ffmpeg, licencia propia): node fabrica/montar/acabado.mjs sfx
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const SFX_RAIZ = path.resolve(AQUI, '../../biblioteca/sfx');   // indice.json · propios/ (sintetizados aquí) · banco/ (grabados)
export const SFX_DIR = path.join(SFX_RAIZ, 'propios');

// ── Imagen ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export const PRESETS = {
  pro: { desenfoque: 8, obturador: 0.5, captura: 'png', gradacion: { contraste: 0.03, saturacion: 1.06 }, vineta: 0.2, nitidez: 0.35, crf: 15 }
};

/** Opciones de imagen del guion, o null si no pide nada (entonces el montador sigue por el camino de siempre). */
export function leeAcabado(g, claro = g.tema === 'claro') {
  // Desde 2026-12-13 el acabado «pro» es el normal: sin campo, «pro»; "acabado": false lo quita (los aprobados lo llevan).
  if (g.acabado === false && g.desenfoque == null) return null;
  const a = g.acabado === false ? null : (g.acabado ?? 'pro');
  const base = typeof a === 'string' ? a : a?.preset;
  if (base && !PRESETS[base]) throw new Error(`acabado: no existe el preset «${base}» (hay: ${Object.keys(PRESETS).join(', ')})`);
  const o = { ...(base ? PRESETS[base] : {}), ...(typeof a === 'object' && a ? a : {}) };
  if (g.desenfoque != null) o.desenfoque = g.desenfoque;
  if (g.obturador != null) o.obturador = g.obturador;
  // en temas claros, la viñeta del preset ensucia el blanco de los bordes: solo si el guion la pide
  if (claro && base && !(typeof a === 'object' && a?.vineta != null)) o.vineta = 0;
  o.desenfoque = Math.max(1, Math.min(16, Math.round(o.desenfoque ?? 1)));
  o.obturador = Math.max(0.05, Math.min(1, o.obturador ?? 0.5));
  o.captura = o.captura === 'png' ? 'png' : 'jpeg';
  o.calidad = o.calidad ?? 95;
  o.exportar = !!(base || o.gradacion || o.vineta || o.nitidez || o.crf);   // con solo "desenfoque", la exportación de siempre
  return o;
}

/** Instantes de los subfotogramas del fotograma n (el primero, el instante exacto del fotograma). */
export const instantes = (o, n, fps) => Array.from({ length: o.desenfoque }, (_, k) => n / fps + k * o.obturador / (o.desenfoque * fps));

export const opcionesCaptura = (o) => o.captura === 'png' ? { format: 'png', optimizeForSpeed: true } : { format: 'jpeg', quality: o.calidad, optimizeForSpeed: true };

/**
 * Máster sin pérdidas: los subfotogramas entran por una tubería a ffmpeg, que los promedia (tmix) y guarda un fotograma
 * de cada N en FFV1 (RGB). Nada de miles de imágenes en /tmp, que es memoria.
 */
export function abreMaster(o, fps, salida) {
  const N = o.desenfoque;
  const vf = N > 1 ? `format=gbrp,tmix=frames=${N},select='eq(mod(n\\,${N})\\,${N - 1})',setpts=N/(${fps}*TB)` : 'format=gbrp';
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', o.captura === 'png' ? 'png' : 'mjpeg', '-framerate', String(fps * N), '-i', '-',
    '-vf', vf, '-r', String(fps), '-c:v', 'ffv1', '-level', '3', '-threads', '0', salida], { stdio: ['pipe', 'ignore', 'inherit'] });
  const fin = new Promise((ok, mal) => p.on('close', (c) => c === 0 ? ok() : mal(new Error(`ffmpeg (máster) salió con ${c}`))));
  return {
    escribe: (buf) => new Promise((ok) => (p.stdin.write(buf) ? ok() : p.stdin.once('drain', ok))),
    cierra: () => { p.stdin.end(); return fin; }
  };
}

/** Cadena de filtros del máster a yuv420p: color BT.709 bien convertido, nitidez, gradación, viñeta y antibandas. */
export function filtroImagen(o) {
  // La gradación va en RGB, antes de pasar a YUV: curva que solo abre las luces (sombras y medios intactos: los azules noche no se hunden;
  // un «eq=contrast» gira en torno al gris medio y aplastaba los fondos oscuros) y algo de saturación.
  const q = o.gradacion ? { contraste: 0.03, saturacion: 1.06, ...(o.gradacion === true ? {} : o.gradacion) } : null, c = q ? +q.contraste : 0;
  const f = q && c ? [`curves=all='0/0 0.25/0.25 0.5/0.5 0.75/${(0.75 + c).toFixed(3)} 1/1'`] : [];
  // viñeta también en RGB: en YUV el filtro escala el croma en torno a 127 y tiñe de verde los bordes claros
  if (o.vineta) f.push(`vignette=angle=${(0.1 + 0.4 * o.vineta).toFixed(3)}:mode=forward:eval=init`);   // 0,2 → esquinas −7 %
  f.push('scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int', 'format=yuv444p',
    'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv');
  if (o.nitidez) f.push(`cas=strength=${(+o.nitidez).toFixed(2)}:planes=1`);   // solo la luma: bordes de letra, sin halos de color
  if (q && q.saturacion !== 1) f.push(`hue=s=${q.saturacion}`);   // solo croma («eq=saturation» centra en 127 y tiñe de verde el blanco)
  f.push('gradfun=1.5:16', 'format=yuv420p');
  return f.join(',');
}

/**
 * Exportación para TikTok/Reels (las dos recomprimen todo lo que reciben): 1080×1920, H.264 High 4.1, yuv420p 8 bits
 * con etiquetas BT.709 de rango limitado, GOP de 2 s con 2 B-frames, CRF bajo con tope de 16 Mb/s (por encima de
 * 10-15 Mb/s TikTok no gana nada), aq-mode 3 contra las bandas de los degradados oscuros y +faststart.
 */
export const x264Redes = (o) => ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level:v', '4.1', '-crf', String(o.crf ?? 15),
  '-maxrate', '16M', '-bufsize', '32M', '-g', '60', '-keyint_min', '30', '-bf', '2', '-x264-params', 'aq-mode=3:aq-strength=0.9',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart'];
export const AUDIO_REDES = ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'];

// ── Sonido ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Cada efecto: grafo de ffmpeg (fuentes sintéticas, salida [o]), «pico» = segundo del golpe dentro del archivo (el
// montador lo coloca ahí) y «vol» = volumen por defecto en la mezcla. Todos se guardan con el pico a −1 dBFS.
const barrido = (dur, puntos) => {   // órdenes para mover la frecuencia de un bandpass cada 10 ms (interpolación exponencial)
  const c = [];
  for (let t = 0; t <= dur + 1e-9; t += 0.01) {
    let k = puntos.findIndex(([pt]) => pt >= t); if (k <= 0) k = 1;
    const [t0, f0] = puntos[k - 1], [t1, f1] = puntos[Math.min(k, puntos.length - 1)], p = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1;
    c.push(`${t.toFixed(2)} bandpass f ${Math.round(f0 * (f1 / f0) ** p)}`);
  }
  return c.join(';');
};
const ESTEREO = 'pan=stereo|c0=c0|c1=c0';
export const SFX = {
  // soplo que pasa: ruido rosa estéreo (dos semillas), banda que sube y baja, golpe en el centro
  whoosh: { pico: 0.42, vol: 0.32, grafo: `anoisesrc=d=0.75:c=pink:a=0.9:seed=11:n=64[l];anoisesrc=d=0.75:c=pink:a=0.9:seed=23:n=64[r];[l][r]amerge=inputs=2,asendcmd=c='${barrido(0.75, [[0, 260], [0.42, 2600], [0.75, 700]])}',bandpass=f=260:width_type=q:w=1.1,volume='if(lt(t,0.42),pow(t/0.42,2.2),exp(-(t-0.42)*9))':eval=frame,lowpass=f=9000[o]` },
  // burbuja: chirrido corto que sube, con su armónico
  pop: { pico: 0.004, vol: 0.3, grafo: `aevalsrc='0.8*sin(2*PI*(300*t+3000*t*t))*exp(-32*t)+0.25*sin(2*PI*(600*t+6000*t*t))*exp(-50*t)':d=0.16:s=48000,afade=t=in:d=0.002,${ESTEREO}[o]` },
  // clic de ratón: dos transitorios a 28 ms
  clic: { pico: 0, vol: 0.32, grafo: `aevalsrc='0.9*(random(0)-0.5)*exp(-900*t)+0.5*sin(2*PI*4200*t)*exp(-400*t)+0.6*gt(t,0.028)*(random(1)-0.5)*exp(-1100*(t-0.028))':d=0.08:s=48000,highpass=f=1200,${ESTEREO}[o]` },
  // golpe grave: caída de 66 Hz con su ataque, saturado suave para que se oiga también en el altavoz del móvil
  golpe: { pico: 0, vol: 0.55, grafo: `aevalsrc='0.9*sin(2*PI*(66*t-24*t*t))*exp(-4.2*t)+0.5*(random(0)-0.5)*exp(-70*t)':d=1.0:s=48000,volume=2.2,asoftclip=type=tanh,lowpass=f=5000,afade=t=out:st=0.85:d=0.15,${ESTEREO}[o]` },
  // subida: ruido que se abre y un tono que sube, en crescendo; acaba en seco en el pico
  riser: { pico: 1.8, vol: 0.26, grafo: `anoisesrc=d=1.8:c=pink:a=0.8:seed=5:n=64[l];anoisesrc=d=1.8:c=pink:a=0.8:seed=9:n=64[r];[l][r]amerge=inputs=2,asendcmd=c='${barrido(1.8, [[0, 400], [1.8, 7000]])}',bandpass=f=400:width_type=q:w=1.4[ns];aevalsrc='0.35*sin(2*PI*(180*t+200*t*t))':d=1.8:s=48000,${ESTEREO}[tn];[ns][tn]amix=inputs=2:normalize=0,volume='pow(t/1.8,2.5)':eval=frame,afade=t=out:st=1.785:d=0.015[o]` },
  // tic de contador: nota seca y aguda
  tic: { pico: 0, vol: 0.22, grafo: `aevalsrc='0.6*sin(2*PI*3400*t)*exp(-170*t)+0.35*sin(2*PI*1700*t)*exp(-110*t)+0.3*(random(0)-0.5)*exp(-600*t)':d=0.05:s=48000,${ESTEREO}[o]` }
};
// Equivalencias de los efectos de siempre (sin-voz.mjs y con-voz.mjs) con la biblioteca ("sfxBiblioteca": true).
export const EQUIVALE = { zas: 'whoosh', paso: 'whoosh', corte: 'whoosh', barrido: 'whoosh', vuelo: 'whoosh', pop: 'pop', clic: 'clic', tecla: 'clic', tic: 'tic', tictac: 'tic', golpe: 'golpe', impacto: 'golpe', thud: 'golpe', subida: 'riser' };

export const rutaSfx = (s) => {
  if (!SFX[s]) throw new Error(`sfx: no existe «${s}» (hay: ${Object.keys(SFX).join(', ')})`);
  const f = path.join(SFX_DIR, `${s}.wav`);
  if (!fs.existsSync(f)) throw new Error(`falta ${f}: node fabrica/montar/acabado.mjs sfx`);
  return f;
};

// Banco de efectos grabados (biblioteca/sfx/banco/<familia>/, audio fuera de git; índice en biblioteca/sfx/indice.json,
// con «archivo» relativo a biblioteca/sfx/).
// En "sfx", «s» vale el nombre ("whoosh-corto-1") o familia/nombre ("transicion/whoosh-corto-1").
export const BANCO_DIR = path.join(SFX_RAIZ, 'banco');
let banco = null;
const leeBanco = () => {
  if (banco) return banco;
  banco = {};
  const f = path.join(SFX_RAIZ, 'indice.json');
  if (fs.existsSync(f)) for (const e of JSON.parse(fs.readFileSync(f, 'utf8')).efectos) banco[e.nombre] = banco[`${e.familia}/${e.nombre}`] = e;
  return banco;
};
/** { pico, vol, ruta() } de un efecto: los 6 sintetizados (SFX) o uno del banco. */
export function datosSfx(s) {
  if (SFX[s]) return { pico: SFX[s].pico, vol: SFX[s].vol, ruta: () => rutaSfx(s) };
  const e = leeBanco()[s];
  if (!e) throw new Error(`sfx: no existe «${s}» (sintetizados: ${Object.keys(SFX).join(', ')}; banco: ${path.join(SFX_RAIZ, 'indice.json')})`);
  return { pico: e.pico, vol: e.vol, ruta: () => {
    const f = path.join(SFX_RAIZ, e.archivo);
    if (!fs.existsSync(f)) throw new Error(`sfx: falta el archivo del banco ${f} («${s}»); el audio no está en git: ver FABRICA.md §7`);
    return f;
  } };
}

/** Genera los efectos propios en biblioteca/sfx/propios/ (WAV 48 kHz estéreo, 16 bits, pico a −1 dBFS). Determinista. */
export function generaSfx() {
  fs.mkdirSync(SFX_DIR, { recursive: true });
  for (const [n, { grafo }] of Object.entries(SFX)) {
    const crudo = path.join(SFX_DIR, `.${n}.wav`), fin = path.join(SFX_DIR, `${n}.wav`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-filter_complex', grafo, '-map', '[o]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le', crudo]);
    const m = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', crudo, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/max_volume:\s*(-?[\d.]+) dB/);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', crudo, '-af', `volume=${(-1 - +m[1]).toFixed(2)}dB`, '-c:a', 'pcm_s16le', '-bitexact', '-map_metadata', '-1', fin]);
    fs.rmSync(crudo);
    console.log('✓', path.relative(process.cwd(), fin), `${fs.statSync(fin).size >> 10} KB`);
  }
}

/** Despliega «cada»/«hasta» y deja una lista plana de { t, s, vol }. */
export function eventosSfx(lista) {
  const r = [];
  for (const e of lista || []) {
    datosSfx(e.s).ruta();   // falla aquí, antes de pintar, si el nombre no existe o falta el archivo
    if (e.cada && e.hasta != null) for (let t = e.t; t <= e.hasta + 1e-6; t += e.cada) r.push({ t: +t.toFixed(3), s: e.s, vol: e.vol });
    else r.push({ t: e.t, s: e.s, vol: e.vol });
  }
  return r;
}

/** Pista de efectos de la biblioteca (WAV), con cada golpe en su instante. Devuelve la ruta, o null si no hay ninguno.
 *  «techo» (dB, p. ej. −9): limita los picos a ese nivel bajo el más alto, sin tocar el cuerpo de cada efecto. */
export function pistaSfx(lista, total, destino, techo) {
  // el mismo efecto dos veces a menos de 30 ms (p. ej. «golpe» + «impacto» viejos, que ahora son el mismo) suena una vez
  const eventos = [...lista].sort((a, b) => a.t - b.t).filter((e, i, v) => !v.slice(0, i).some(x => x.s === e.s && Math.abs(x.t - e.t) < 0.03));
  if (!eventos.length) return null;
  const ent = [], fil = [];
  eventos.forEach((e, i) => {
    const x = datosSfx(e.s), d = e.t - x.pico, ms = Math.max(0, Math.round(d * 1000));
    ent.push('-i', x.ruta());
    fil.push(`[${i}:a]${d < 0 ? `atrim=start=${(-d).toFixed(3)},asetpts=PTS-STARTPTS,` : ''}volume=${(e.vol ?? x.vol).toFixed(3)},adelay=${ms}|${ms}[s${i}]`);
  });
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...ent, '-filter_complex', `${fil.join(';')};${eventos.map((_, i) => `[s${i}]`).join('')}amix=inputs=${eventos.length}:normalize=0,apad[o]`,
    '-map', '[o]', '-t', String(total), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le', destino]);
  if (techo) {
    const pico = +spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', destino, '-af', 'astats=measure_overall=Peak_level:measure_perchannel=none', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/Peak level dB:\s*(-?[\d.]+)/)[1];
    const crudo = destino.replace(/\.wav$/, '-crudo.wav'), limite = Math.max(0.0625, 10 ** ((pico - Math.abs(techo)) / 20));
    fs.renameSync(destino, crudo);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', crudo, '-af', `alimiter=limit=${limite.toFixed(4)}:attack=1:release=30:level=false:latency=true`, '-c:a', 'pcm_f32le', destino]);
    fs.rmSync(crudo);
  }
  return destino;
}

/** Ducking: la música [m] baja cuando suena la llave [k] (voz y/o efectos). Devuelve el trozo de filtro que deja [salida]. */
export function filtroDucking(d, m, k, salida) {
  const o = { umbral: 0.03, ratio: 4, ataque: 15, suelta: 300, ...(typeof d === 'object' ? d : {}) };
  return `[${m}][${k}]sidechaincompress=threshold=${o.umbral}:ratio=${o.ratio}:attack=${o.ataque}:release=${o.suelta}:knee=3:detection=rms[${salida}]`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'sfx') generaSfx();
  else console.log('Uso: node fabrica/montar/acabado.mjs sfx   (genera los efectos propios en biblioteca/sfx/propios/)');
}
