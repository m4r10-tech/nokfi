// marketing/fabrica/montar/sin-voz.mjs — montador de los vídeos SIN VOZ (modelos A): tiempos al ritmo de la música.
// También monta los anuncios ("estilo": "anuncio", piezas/sin-voz/v4.js), con voz en off opcional ("voz": true) y ganancia
// fija, y los vídeos a medida ("pagina": "escena.html", con medida.js).
// Uso (desde marketing/): node fabrica/montar/sin-voz.mjs videos/<paso>/<id> [--borrador] [--foto t1 t2 …]   (vale también la ruta del guion.json)
// Grabaciones: biblioteca/grabaciones/<biblio>/<clip>.mp4 + .json (fabrica/grabar/grabar-clips-hd.js).
// Salida: <carpeta del vídeo>/entrega/video.mp4 (con música) y video-sin-musica.mp4 (solo efectos, para poner un sonido
// de TikTok); --foto → <carpeta del vídeo>/pruebas/fotos/.
// --voz: la versión con la voz en off (voz/voz.wav de partir_audio.py) aunque el guion no lleve "voz": true; dura lo que
// la voz ("totalVoz" en el guion si hace falta otro) y deja SOLO entrega/video-con-voz.mp4 (voz, música y efectos), sin
// tocar video.mp4 ni video-sin-musica.mp4: así la entrega tiene las tres versiones.
// Sin límites de rendimiento (PC nuevo, 2026-12-10): ffmpeg usa todos los núcleos.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
// Acabado (acabado.mjs): «pro» por defecto ("acabado": false lo quita); efectos de la biblioteca y ducking, opt-in.
import { leeAcabado, instantes, opcionesCaptura, abreMaster, filtroImagen, x264Redes, AUDIO_REDES, eventosSfx, pistaSfx, filtroDucking, EQUIVALE } from './acabado.mjs';

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RECURSOS = path.resolve(AQUI, '../../biblioteca');   // fuentes, texturas, grabaciones, música y efectos
const args = process.argv.slice(2);
if (!args[0]) { console.error('Uso: node fabrica/montar/sin-voz.mjs videos/<paso>/<id> [--borrador] [--foto t…]'); process.exit(1); }
const GUION = fs.statSync(args[0]).isDirectory() ? path.join(args[0], 'guion.json') : args[0];
const CARPETA = path.resolve(path.dirname(GUION));   // la carpeta del vídeo: guion, entrega/, pruebas/
const g = JSON.parse(fs.readFileSync(GUION, 'utf8'));
const CON_VOZ = args.includes('--voz');
if (CON_VOZ) { g.voz = true; if (g.totalVoz) g.total = g.totalVoz; else delete g.total; if (g.portadaVoz) g.portada = g.portadaVoz; }
// Vídeo «a medida» ("pagina": "escena.html"): la página es del propio vídeo y define window.pinta(t) con las utilidades
// de medida.js (window.NK). Sin escenas de piezas ni efectos automáticos; sonido con ganancia fija; "clips" opcionales.
const MEDIDA = !!g.pagina;
if (MEDIDA) { g.escenas ??= []; g.estilo ??= 'medida'; }
const FPS = 30;
const BIBLIO = g.biblio ? path.join(RECURSOS, 'grabaciones', g.biblio) : null;
const SALIDA = path.join(CARPETA, 'entrega');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sin-voz-'));
const sh = (c, a) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 });
const ff = (a) => sh('ffmpeg', ['-v', 'error', '-y', ...a]);

const temperatura = () => Math.max(0, ...fs.readdirSync('/sys/class/thermal').map(z => { try { return +fs.readFileSync(`/sys/class/thermal/${z}/temp`, 'utf8') / 1000; } catch { return 0; } }));
const espera = (ms) => new Promise(r => setTimeout(r, ms));

// ── Voz en off (opcional, "voz": true): lee <carpeta>/voz/voz.wav y voz/tiempos.json (fabrica/voz/partir_audio.py).
// Con voz, una escena con "frase": N (1 = la primera) empieza "antes" s (0,3) antes de que suene esa frase y acaba
// donde empieza la siguiente; el vídeo dura hasta el final de la voz + "cola" (3 s). Todos los tiempos de dentro de las
// escenas son relativos a su inicio, así que el montaje se ajusta solo a la voz que llegue.
// A medida: la página recibe la voz en DATA.voz (frases, tiempos y palabras ya en el tiempo del vídeo; NK.frase y
// NK.subtitulo de medida.js) y el vídeo dura "total" o, si el guion no lo pone, hasta el final de la voz + "cola" (1,5 s).
let VOZ = null;
if (g.voz) {
  const T = JSON.parse(fs.readFileSync(path.join(CARPETA, 'voz', 'tiempos.json'), 'utf8'));
  const OFF = g.vozDesde ?? 0.3, tiempos = T.tiempos.map(([a, b]) => [a + OFF, b + OFF]);
  VOZ = { wav: path.join(CARPETA, 'voz', 'voz.wav'), OFF };
  if (MEDIDA) {
    const fin = tiempos.at(-1)[1], r3 = (x) => +x.toFixed(3);
    VOZ.datos = { frases: T.frases, tiempos: tiempos.map(([a, b]) => [r3(a), r3(b)]), palabras: (T.palabras || []).map((fr) => fr.map(([a, b, w]) => [r3(a + OFF), r3(b + OFF), w])) };
    g.total ??= r3(fin + (g.cola ?? 1.5));
    if (g.total < fin + 0.3) throw new Error(`"total" (${g.total} s) corta la voz, que acaba en ${fin.toFixed(2)} s: súbelo o quítalo del guion (entonces se calcula con la voz)`);
  } else {
  for (const e of g.escenas) if (e.frase) {
    if (!tiempos[e.frase - 1]) throw new Error(`escena ${e.tipo}: no hay frase ${e.frase}`);
    e.ini = +Math.max(0, tiempos[e.frase - 1][0] - (e.antes ?? 0.3)).toFixed(3);
  }
  g.escenas[0].ini = 0;
  g.total = +(tiempos.at(-1)[1] + (g.cola ?? 3)).toFixed(3);
  g.escenas.forEach((e, i) => { e.fin = i + 1 < g.escenas.length ? g.escenas[i + 1].ini : g.total; });
  }
}
const ACAB = args.includes('--borrador') ? null : leeAcabado(g);   // --borrador: sin acabado, para ir rápido
const SON = !!(MEDIDA || g.sfx || g.sfxAuto || g.sfxBiblioteca || g.ducking);   // sonido «pro»: biblioteca, ducking y ganancia fija
// "entraMusica": true en una escena → la música empieza con ella (antes, solo los efectos).
const musicaEn = g.escenas.find(e => e.entraMusica)?.ini ?? 0;

// ── Fotogramas de las grabaciones que usa el guion ──
const usados = new Set(MEDIDA ? g.clips || [] : []);
for (const e of g.escenas) { if (e.clip) usados.add(e.clip); for (const c of e.clips || []) usados.add(c); if (e.fondo) usados.add(e.fondo.clip); if (e.tarjeta?.clip) usados.add(e.tarjeta.clip); }
const clips = {};
for (const c of usados) {
  // un clip con «/» es una ruta dentro de biblioteca/grabaciones/ ("agentes/oscuro/agentes"): así un vídeo mezcla bibliotecas
  const fuente = c.includes('/') ? path.join(RECURSOS, 'grabaciones', c) : path.join(BIBLIO, c);
  const meta = JSON.parse(fs.readFileSync(`${fuente}.json`, 'utf8'));
  const dir = path.join(tmp, 'clips', c.replaceAll('/', '__')); fs.mkdirSync(dir, { recursive: true });
  ff(['-i', `${fuente}.mp4`, '-vf', `fps=${FPS}`, '-q:v', '2', path.join(dir, '%05d.jpg')]);
  const vp = /^(\d+)x(\d+)@([\d.]+)$/.exec(meta.viewport || '');   // medidas en píxeles de la grabación (v4.js)
  clips[c] = { dir: `file://${dir}`, n: fs.readdirSync(dir).length, marcas: meta.marcas, fin: meta.fin, ...(vp ? { rec: [Math.round(vp[1] * vp[3]), Math.round(vp[2] * vp[3])] } : {}) };
}
// En las escenas de ventana, «desde» puede ser una marca de la grabación.
for (const e of g.escenas) if (e.v && typeof e.v.desde === 'string') {
  const [m, mas] = e.v.desde.split(/(?=[+-])/); e.v.desde = clips[e.clip].marcas[m] + (+mas || 0);
}
// Igual en las tarjetas del mapa (A2) que llevan grabación.
for (const e of g.escenas) if (e.tarjeta?.clip && typeof e.tarjeta.desde === 'string') {
  const [m, mas] = e.tarjeta.desde.split(/(?=[+-])/); e.tarjeta.desde = clips[e.tarjeta.clip].marcas[m] + (+mas || 0);
}

// En las escenas del estilo «anuncio», «desde» también puede ser una marca de la grabación.
for (const e of g.escenas) if (e.clip && !e.v && typeof e.desde === 'string') {
  const [m, mas] = e.desde.split(/(?=[+-])/); e.desde = clips[e.clip].marcas[m] + (+mas || 0);
}
// ── Fondo 3D de los vídeos cinematográficos ("cine": "escena3d.py", solo a medida): fabrica/cine/render.py lo renderiza
// con Blender en la GPU. Se guarda en pruebas/cine/<borrador|final>-<huella>/ y se reutiliza mientras no cambien la
// escena, cine.py ni la duración; con --foto solo se renderizan los fotogramas de las fotos. La página lo pone de fondo
// con NK.cine(t) (medida.js).
let CINE = null;
if (MEDIDA && g.cine) {
  const BLENDER = process.env.BLENDER || path.join(os.homedir(), 'Aplicaciones/blender/blender');
  if (!fs.existsSync(BLENDER)) throw new Error(`"cine" necesita Blender en ${BLENDER} (o BLENDER=<ruta>): ver docs/FABRICA.md`);
  const CINE_DIR = path.resolve(AQUI, '../cine'), escena = path.join(CARPETA, g.cine);
  if (!g.total) throw new Error('"cine" necesita "total" en el guion (o la voz, que lo calcula)');
  const calidad = args.includes('--borrador') ? 'borrador' : 'final';
  const fotos = args.includes('--foto') ? args.slice(args.indexOf('--foto') + 1).map(Number).filter(x => !Number.isNaN(x)) : null;
  const huella = createHash('sha1').update(fs.readFileSync(escena)).update(fs.readFileSync(path.join(CINE_DIR, 'cine.py'))).update(String(g.total)).digest('hex').slice(0, 10);
  const raizCine = path.join(CARPETA, 'pruebas', 'cine'), dirCine = path.join(raizCine, `${calidad}-${huella}`);
  const NC = Math.round(g.total * FPS), nombre = (f) => path.join(dirCine, `${String(f).padStart(5, '0')}.jpg`);
  const quiero = fotos ? [...new Set(fotos.map(t => Math.min(NC, Math.floor(t * FPS + 1e-6) + 1)))] : Array.from({ length: NC }, (_, i) => i + 1);
  const falta = quiero.filter(f => !fs.existsSync(nombre(f)));
  if (falta.length) {
    if (!fotos && fs.existsSync(raizCine)) for (const d of fs.readdirSync(raizCine)) if (d.startsWith(`${calidad}-`) && d !== path.basename(dirCine)) fs.rmSync(path.join(raizCine, d), { recursive: true, force: true });
    console.log(`cine: Blender renderiza ${fotos ? falta.length : NC} fotogramas (${calidad}) en ${path.relative(process.cwd(), dirCine)}…`);
    const r = spawnSync(BLENDER, ['-b', '--factory-startup', '-P', path.join(CINE_DIR, 'render.py'), '--', CARPETA, g.cine, dirCine, String(g.total), calidad, ...(fotos ? [falta.join(',')] : [])], { encoding: 'utf8', maxBuffer: 1 << 28 });
    const malos = quiero.filter(f => !fs.existsSync(nombre(f)));
    if (r.status !== 0 || malos.length) throw new Error(`cine: Blender ha fallado (${malos.length} fotogramas sin hacer):\n${(r.stdout + r.stderr).split('\n').filter(l => /Error|Traceback|File "|raise|exit/.test(l)).slice(-20).join('\n')}`);
  }
  CINE = { dir: `file://${dirCine}`, fps: FPS, n: NC };
}
fs.writeFileSync(path.join(tmp, 'data.js'), `window.DATA = ${JSON.stringify({ fps: FPS, guion: g, clips, recursos: `file://${RECURSOS}`, ...(MEDIDA ? { carpeta: `file://${CARPETA}`, fuentes: `file://${path.join(RECURSOS, 'fuentes')}`, voz: VOZ?.datos ?? null, cine: CINE } : {}) })};`);
// Piezas por versión (piezas/sin-voz/v1-v4.js): cada versión se añadió sin tocar la anterior, para que los vídeos aprobados
// salgan idénticos. La página las carga con sus nombres de siempre (piezas.js, piezas2.js…).
fs.copyFileSync(path.join(AQUI, 'piezas/sin-voz/v1.js'), path.join(tmp, 'piezas.js'));
// Escenas de los A5-A10 (2026-12-06): solo se usan si el guion las pide; no cambian A1-A4.
fs.copyFileSync(path.join(AQUI, 'piezas/sin-voz/v2.js'), path.join(tmp, 'piezas2.js'));
// Escenas de los A11-A14 (2026-12-08, estilos no futuristas): solo actúan si el guion lleva "estilo".
fs.copyFileSync(path.join(AQUI, 'piezas/sin-voz/v3.js'), path.join(tmp, 'piezas3.js'));
// Estilo «anuncio» (2026-12-10, réplicas de anuncio): solo actúa con "estilo": "anuncio".
fs.copyFileSync(path.join(AQUI, 'piezas/sin-voz/v4.js'), path.join(tmp, 'piezas4.js'));
if (MEDIDA) {   // la página del vídeo, con data.js y medida.js delante de todo
  fs.copyFileSync(path.join(AQUI, 'medida.js'), path.join(tmp, 'medida.js'));
  const pag = fs.readFileSync(path.join(CARPETA, g.pagina), 'utf8');
  fs.writeFileSync(path.join(tmp, 'index.html'), pag.replace(/<head[^>]*>/i, (h) => `${h}<script src="data.js"></script><script src="medida.js"></script>`));
} else fs.writeFileSync(path.join(tmp, 'index.html'), fs.readFileSync(path.join(AQUI, 'piezas/sin-voz/pagina.html'), 'utf8').replaceAll('FUENTES', `file://${path.join(RECURSOS, 'fuentes')}`));

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const raiz = path.join(os.homedir(), '.cache/ms-playwright');
const chrome = fs.readdirSync(raiz).filter(n => /^chromium-\d+$/.test(n)).sort().at(-1);
const browser = await chromium.launch({ timeout: 180000, executablePath: path.join(raiz, chrome, fs.existsSync(path.join(raiz, chrome, 'chrome-linux64')) ? 'chrome-linux64/chrome' : 'chrome-linux/chrome'), args: ['--allow-file-access-from-files', '--disable-web-security'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('Error en la página:', e.message));
await page.goto(`file://${path.join(tmp, 'index.html')}`);
await page.evaluate(async () => { await Promise.all([document.fonts.load('800 96px J'), document.fonts.load('600 30px J')]); await document.fonts.ready; });
const cdp = await page.context().newCDPSession(page);
const captura = async (f) => { const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); };

if (ACAB && args.includes('--foto')) {   // fotos con desenfoque y acabado: pasan por el mismo máster que el vídeo
  const fotos = args.slice(args.indexOf('--foto') + 1).map(Number).filter(x => !Number.isNaN(x));
  fs.mkdirSync(path.join(CARPETA, 'pruebas/fotos'), { recursive: true });
  for (const t of fotos) {
    const m = abreMaster(ACAB, FPS, path.join(tmp, 'foto.mkv'));
    for (const x of instantes(ACAB, t * FPS, FPS)) { await page.evaluate((y) => window.pinta(y), x); await m.escribe(Buffer.from((await cdp.send('Page.captureScreenshot', opcionesCaptura(ACAB))).data, 'base64')); }
    await m.cierra();
    const f = path.join(CARPETA, 'pruebas/fotos', `${t.toFixed(2)}.png`);
    ff(['-i', path.join(tmp, 'foto.mkv'), '-vf', ACAB.exportar ? `${filtroImagen(ACAB)},scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24` : 'null', '-frames:v', '1', f]);
    console.log('✓', f);
  }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}
if (args.includes('--foto')) {
  const fotos = args.slice(args.indexOf('--foto') + 1).map(Number).filter(x => !Number.isNaN(x));
  fs.mkdirSync(path.join(CARPETA, 'pruebas/fotos'), { recursive: true });
  for (const t of fotos) { await page.evaluate((x) => window.pinta(x), t); const f = path.join(CARPETA, 'pruebas/fotos', `${t.toFixed(2)}.jpg`); await captura(f); console.log('✓', f); }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}

const cuadros = path.join(tmp, 'cuadros'); fs.mkdirSync(cuadros);
const N = Math.round(g.total * FPS), t0 = Date.now();
// Con acabado, los fotogramas (o sus subfotogramas) van por tubería a un máster sin pérdidas (acabado.mjs).
const master = ACAB && abreMaster(ACAB, FPS, path.join(tmp, 'master.mkv'));
for (let n = 0; n < N; n++) {
  if (master) for (const x of instantes(ACAB, n, FPS)) { await page.evaluate((y) => window.pinta(y), x); await master.escribe(Buffer.from((await cdp.send('Page.captureScreenshot', opcionesCaptura(ACAB))).data, 'base64')); }
  else {
  await page.evaluate((x) => window.pinta(x), n / FPS);
  await captura(path.join(cuadros, `${String(n + 1).padStart(5, '0')}.jpg`));
  }
  if (n % 30 === 0) { if (n % 150 === 0) console.log(`  ${(n / FPS).toFixed(0)} / ${g.total} s · ${temperatura().toFixed(0)} °C · ${((Date.now() - t0) / 60000).toFixed(1)} min`); }
}
await browser.close();
if (master) await master.cierra();

// ── Sonido: música desde el «drop» y efectos sintetizados al compás de las escenas ──
const FX = {
  subida: ['aevalsrc=0.5*sin(2*PI*(120*t+260*t*t/2))*(t/3.1):d=3.15:s=48000', 'volume=0.35,afade=t=out:st=3.0:d=0.15'],
  ruido: ['anoisesrc=d=3.15:c=pink:a=0.8', 'highpass=f=800,afade=t=in:d=3.0:curve=exp,afade=t=out:st=3.05:d=0.1,volume=0.25'],
  impacto: ['aevalsrc=0.9*sin(2*PI*(55*t))*exp(-4*t):d=1.2:s=48000', 'volume=1.0'],
  zas: ['anoisesrc=d=0.45:c=pink:a=0.9', 'bandpass=f=1800:w=2400,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.27,volume=0.5'],
  glitch: ['anoisesrc=d=0.12:c=white:a=0.7', 'highpass=f=3000,tremolo=f=60:d=1,afade=t=out:st=0.04:d=0.08,volume=0.22'],
  blip: ['sine=f=1480:d=0.07', 'afade=t=out:st=0.01:d=0.06,volume=0.16'],
  ping: ['sine=f=1975:d=0.5', 'afade=t=out:st=0.02:d=0.48,volume=0.22'],
  tecla: ['anoisesrc=d=0.03:c=white:a=0.6', 'highpass=f=2500,afade=t=out:st=0.005:d=0.025,volume=0.18'],
  suave: ['aevalsrc=0.9*sin(2*PI*(70*t))*exp(-6*t):d=0.8:s=48000', 'volume=0.45'],
  tic: ['sine=f=2400:d=0.04', 'afade=t=out:st=0.005:d=0.035,volume=0.14'],
  // A5-A10 (2026-12-06)
  ding: ['aevalsrc=0.5*sin(2*PI*1320*t)*exp(-5*t)+0.3*sin(2*PI*1980*t)*exp(-7*t):d=0.8:s=48000', 'volume=0.5'],
  zumbido: ['aevalsrc=0.5*sin(2*PI*92*t)+0.25*sin(2*PI*184*t+1)+0.12*sin(2*PI*276*t):d=0.38:s=48000', 'afade=t=in:d=0.02,afade=t=out:st=0.25:d=0.13,volume=0.45'],
  clic: ['anoisesrc=d=0.025:c=white:a=0.8', 'bandpass=f=3200:w=2600,afade=t=out:st=0.004:d=0.021,volume=0.32'],
  timbre: ['aevalsrc=0.4*sin(2*PI*1400*t)*(0.5+0.5*sin(2*PI*22*t)):d=0.7:s=48000', 'afade=t=out:st=0.55:d=0.15,volume=0.35'],
  golpe: ['aevalsrc=0.9*sin(2*PI*(80*t))*exp(-9*t):d=0.5:s=48000', 'volume=0.8'],
  // A11-A14 (2026-12-08): sonidos más suaves para los estilos no futuristas
  pop: ['aevalsrc=0.6*sin(2*PI*(520+900*t)*t)*exp(-28*t):d=0.18:s=48000', 'volume=0.7'],
  trazo: ['anoisesrc=d=0.45:c=pink:a=0.9', 'bandpass=f=3000:width_type=h:w=2400,tremolo=f=16:d=0.7,afade=t=in:d=0.04,afade=t=out:st=0.3:d=0.15,volume=1.4'],
  zip: ['aevalsrc=0.4*sin(2*PI*(300*t+900*t*t)):d=0.35:s=48000', 'afade=t=in:d=0.05,afade=t=out:st=0.2:d=0.15,volume=0.5'],
  acorde: ['aevalsrc=0.22*sin(2*PI*523*t)*exp(-2.2*t)+0.18*sin(2*PI*659*t)*exp(-2.2*t)+0.16*sin(2*PI*784*t)*exp(-2.2*t):d=1.6:s=48000', 'afade=t=in:d=0.02,volume=0.9'],
  pulso: ['aevalsrc=0.8*sin(2*PI*58*t)*exp(-5*t):d=0.8:s=48000', 'volume=0.8'],
  tictac: ['aevalsrc=0.6*sin(2*PI*2100*t)*exp(-130*t)+0.35*sin(2*PI*900*t)*exp(-90*t):d=0.07:s=48000', 'volume=0.5']
};
for (const [n, [src, fil]] of Object.entries(FX)) ff(['-f', 'lavfi', '-i', src, '-af', fil, '-ar', '48000', '-ac', '2', path.join(tmp, `${n}.wav`)]);
// En bucle (A3) no hay subida de entrada: el vídeo empieza ya «en marcha».
// Con "estilo" (A11-A14) no hay subida, ruido, glitch ni «zas» automáticos: solo los efectos que pone el guion.
const ev = g.bucle || g.estilo ? [] : [['subida', 0], ['ruido', 0], ['impacto', g.primerTiempo]];
for (const e of g.escenas) {
  if (!g.estilo) ev.push(['glitch', e.ini + 0.1]);
  if (e.ini > g.primerTiempo && !g.estilo) ev.push(['zas', Math.max(0, e.ini - 0.05)]);
  if (e.tipo === 'chips') e.zonas.forEach((_, i) => ev.push(['ping', e.ini + 0.15 + i * 0.4]));
  if (e.tipo === 'codigo') for (let k = 0; k < 8; k++) ev.push(['tecla', e.ini + 0.35 + k * 0.144]);
  if (e.tipo === 'codigo') ev.push(['ping', e.ini + 1.7]);
  if (e.tipo === 'ventana' && e.v) ev.push(['ping', e.ini + e.v.lupa]);
  if (e.tipo === 'cierre') ev.push(['impacto', e.ini]);
  for (const [n, dt] of e.fx || []) ev.push([n, e.ini + dt]);   // efectos puestos a mano en el guion (A2, A3)
}
for (const [n, t] of g.fx || []) ev.push([n, t]);   // efectos con tiempo absoluto (A11-A14)
// ── Efectos de la biblioteca (acabado.mjs): "sfx" a mano, "sfxAuto" por escena y "sfxBiblioteca" (los de siempre, con la nueva)
// "t" y "hasta" admiten anclas de frase, como en con-voz.mjs: "3" es el comienzo de la frase 3 (con voz, cuando suena; sin
// ella, "marcas"[2]) y "3+0.4" / "3-0.08", un poco después o antes; así el efecto cae en su sitio en las dos versiones.
function anclaFrase(a) {
  if (a == null || typeof a === 'number') return a;
  const m = String(a).match(/^(\d+)([+-][\d.]+)?$/);
  if (!m) throw new Error(`"sfx": ancla mal escrita: ${a} (vale "3", "3+0.4" o "3-0.1")`);
  const n = +m[1] - 1, base = VOZ?.datos ? VOZ.datos.tiempos[n]?.[0] : g.marcas?.[n];
  if (base == null) throw new Error(`"sfx": ancla ${a}: no hay frase ${n + 1} ${VOZ?.datos ? 'en la voz' : 'en "marcas"'}`);
  return +(base + (m[2] ? +m[2] : 0)).toFixed(3);
}
// "tVoz" / "hastaVoz": el instante en la versión con voz, cuando el golpe va a una palabra que no cae donde en la de música
const conVoz = (e, k) => (VOZ?.datos && e[`${k}Voz`] != null ? e[`${k}Voz`] : e[k]);
const sfxEv = eventosSfx((g.sfx || []).map((e) => ({ ...e, t: anclaFrase(conVoz(e, 't')), hasta: anclaFrase(conVoz(e, 'hasta')) })));
if (g.sfxAuto) sfxEv.push(...sfxAutoA1(g, g.sfxAuto));
if (g.sfxBiblioteca) for (let i = ev.length - 1; i >= 0; i--) {
  const nuevo = EQUIVALE[ev[i][0]]; if (!nuevo) continue;
  // los viejos colocan su comienzo; los nuevos, su golpe: el «zas» llega a su máximo a 0,18 s y la «subida» a 3,1 s
  sfxEv.push({ t: ev[i][1] + ({ zas: 0.18, subida: 3.1 }[ev[i][0]] ?? 0), s: nuevo }); ev.splice(i, 1);
}
const sfxw = SON ? pistaSfx(sfxEv, g.total, path.join(tmp, 'sfx.wav'), g.techoSfx) : null;
const ent = [], fil = [];
ev.forEach(([n, t], i) => { ent.push('-i', path.join(tmp, `${n}.wav`)); fil.push(`[${i}:a]adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)}[e${i}]`); });
const mezclaFx = `${fil.join(';')};${ev.map((_, i) => `[e${i}]`).join('')}amix=inputs=${ev.length}:normalize=0[fx]`;
const fx = path.join(tmp, 'fx.wav');
if (!ev.length) ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(g.total), fx]);   // todo pasó a la biblioteca
else ff([...ent, '-filter_complex', mezclaFx, '-map', '[fx]', '-t', String(g.total), '-ar', '48000', '-ac', '2', fx]);
// "silencios": [[a, b], …] → todo el sonido (música y efectos) fuera en ese tramo, con rampas de 15 ms (A11: corte en seco).
const silencio = (g.silencios || []).map(([a, b]) => `,volume='clip((abs(t-${((a + b) / 2).toFixed(3)})-${((b - a) / 2).toFixed(3)})/0.015,0,1)':eval=frame`).join('');
// Sin "musica" (o "musica": null): en su lugar suena silencio y el resto de la mezcla no cambia.
const musica = g.musica ? path.join(RECURSOS, 'musica', 'pistas', g.musica) : null;
const entradaMusica = (desde, dur) => musica ? ['-ss', String(desde), '-t', String(dur), '-i', musica] : ['-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo'];
const conMusica = path.join(tmp, 'audio.wav'), sinMusica = path.join(tmp, 'audio-fx.wav');
// Volumen integrado (LUFS) de un audio, para aplicar una ganancia FIJA (sin normalización dinámica: lección V3).
const lufsDe = (f) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); return +[...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1]; };   // el último «I:» es el del resumen
const fija = (crudo, destino, objetivo) => {   // ganancia fija + limitador; segunda pasada si el limitador la ha bajado
  let gan = objetivo - lufsDe(crudo);
  for (let i = 0; i < 2; i++) {
    ff(['-i', crudo, '-af', `volume=${gan.toFixed(2)}dB,alimiter=limit=${g.limite ?? 0.84}:attack=2:release=60:level=false${silencio}`, '-ar', '48000', destino]);
    const d = objetivo - lufsDe(destino); if (Math.abs(d) < 0.3) break; gan += d;
  }
};
if (SON) {
  // Sonido «pro» (acabado.mjs): efectos de siempre + biblioteca + voz por encima de la música, que se aparta (ducking)
  // debajo de todo lo demás; ganancia FIJA al final (lección V3), con los mismos fundidos de música que el camino de siempre.
  const anuncio = g.estilo === 'anuncio', antes = anuncio && g.musicaAntes != null;
  const crudo = path.join(tmp, 'crudo.wav'), ms = anuncio && !antes ? Math.round(musicaEn * 1000) : 0;
  const desde = antes ? Math.max(0, g.musicaDesde - musicaEn) : g.musicaDesde ?? 0, dur = anuncio && !antes ? g.total - musicaEn : g.total;
  const off = VOZ ? Math.round(VOZ.OFF * 1000) : 0;
  let vm = VOZ ? (g.volMusica ?? 0.22) : (g.volMusica ?? 1);
  // "mezcla": "efectos" (Mario, 2026-12-14: «la música de fondo y en bajito; que predominen los efectos»): la música
  // queda "bajoMusica" dB por debajo del primer plano (efectos y voz; 12 dB sin voz, 16 con voz), medidos los dos en
  // LUFS integrados, así no depende de lo fuerte que venga cada pista. Sin efectos ni voz, la música va tal cual.
  if (g.mezcla === 'efectos' && musica) {
    const frente = path.join(tmp, 'frente.wav'), trozo = path.join(tmp, 'trozo-musica.wav');
    const e0 = ['-i', fx, ...(sfxw ? ['-i', sfxw] : []), ...(VOZ ? ['-i', VOZ.wav] : [])], n0 = e0.length / 2;
    const f0 = [`[0:a]volume=${g.volFx ?? 0.8}[a0]`, ...(sfxw ? [`[1:a]volume=${g.volSfx ?? 1}[a1]`] : []),
      ...(VOZ ? [`[${n0 - 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${off}|${off},volume=${g.volVoz ?? 1}[a${n0 - 1}]`] : [])];
    ff([...e0, '-filter_complex', `${f0.join(';')};${f0.map((_, i) => `[a${i}]`).join('')}amix=inputs=${n0}:normalize=0,apad[a]`, '-map', '[a]', '-t', String(g.total), '-ar', '48000', '-ac', '2', frente]);
    ff([...entradaMusica(desde, dur), '-ar', '48000', '-ac', '2', trozo]);
    const lf = lufsDe(frente), lm = lufsDe(trozo), bajo = g.bajoMusica ?? (VOZ ? 16 : 12);
    if (lf > -60 && lm > -60) vm = +(10 ** ((lf - bajo - lm) / 20)).toFixed(4);
    console.log(`  mezcla «efectos»: primer plano ${lf.toFixed(1)} LUFS · música ${lm.toFixed(1)} LUFS → volumen ${vm} (${bajo} dB por debajo)`);
  }
  const apagada = antes ? `,lowpass=f=420:enable='lt(t,${musicaEn})',volume='if(lt(t,${musicaEn}),${g.musicaAntes},1)':eval=frame` : '';
  const fades = anuncio ? `afade=t=in:d=${antes ? 0.6 : 0.25},afade=t=out:st=${(dur - 1.6).toFixed(2)}:d=1.6` : g.bucle ? `afade=t=in:d=0.06,afade=t=out:st=${g.total - 0.06}:d=0.06` : `afade=t=out:st=${g.total - 1.3}:d=1.3`;
  const ent = [...entradaMusica(desde, dur), '-i', fx, ...(sfxw ? ['-i', sfxw] : []), ...(VOZ ? ['-i', VOZ.wav] : [])];
  const iv = 2 + (sfxw ? 1 : 0);
  const resto = ['[f]', ...(sfxw ? ['[s]'] : []), ...(VOZ ? ['[v]'] : [])];
  // la llave del ducking: todo lo que no es música
  const llave = g.ducking ? `;${resto.map(x => x.replace(']', '0]')).join('')}amix=inputs=${resto.length}:normalize=0[k];${filtroDucking(g.ducking, 'm0', 'k', 'm')}` : '';
  const parte = (x) => g.ducking ? `asplit=2[${x}][${x}0]` : `anull[${x}]`;
  const tr = (x) => (g.ducking ? x.replace('[m]', '[m0]') : x);
  const fg = [tr(`[0:a]aresample=48000${apagada},volume=${vm},${fades},adelay=${ms}|${ms}[m]`), `[1:a]volume=${g.volFx ?? 0.8},${parte('f')}`,
    ...(sfxw ? [`[2:a]volume=${g.volSfx ?? 1},${parte('s')}`] : []),
    ...(VOZ ? [`[${iv}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${off}|${off},volume=${g.volVoz ?? 1},${parte('v')}`] : [])];
  ff([...ent, '-filter_complex', `${fg.join(';')}${llave};[m]${resto.join('')}amix=inputs=${resto.length + 1}:normalize=0,apad[a]`, '-map', '[a]', '-t', String(g.total), '-ar', '48000', '-ac', '2', crudo]);
  fija(crudo, conMusica, g.lufs ?? -14);
  const crudoFx = path.join(tmp, 'crudo-fx.wav'), e2 = ['-i', fx, ...(sfxw ? ['-i', sfxw] : []), ...(VOZ ? ['-i', VOZ.wav] : [])];
  const f2 = [`[0:a]volume=${g.volFx ?? 0.8}[f]`, ...(sfxw ? [`[1:a]volume=${g.volSfx ?? 1}[s]`] : []), ...(VOZ ? [`[${iv - 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${off}|${off}[v]`] : [])];
  ff([...e2, '-filter_complex', `${f2.join(';')};${resto.join('')}amix=inputs=${resto.length}:normalize=0,apad[a]`, '-map', '[a]', '-t', String(g.total), '-ar', '48000', '-ac', '2', crudoFx]);
  fija(crudoFx, sinMusica, -16);
} else if (g.estilo === 'anuncio') {
  // música desde «entraMusica» (con fundido de entrada corto) y, con voz, por debajo de la voz ("volMusica", 0,22)
  // "musicaAntes": v → antes de «entraMusica» la música ya suena, apagada (paso bajo) y a volumen v; se abre de golpe al entrar.
  const crudo = path.join(tmp, 'crudo.wav'), antes = g.musicaAntes != null, ms = antes ? 0 : Math.round(musicaEn * 1000), vm = VOZ ? (g.volMusica ?? 0.22) : (g.volMusica ?? 1);
  const desde = antes ? Math.max(0, g.musicaDesde - musicaEn) : g.musicaDesde, dur = antes ? g.total : g.total - musicaEn;
  const ent = [...entradaMusica(desde, dur), '-i', fx, ...(VOZ ? ['-i', VOZ.wav] : [])];
  const apagada = antes ? `,lowpass=f=420:enable='lt(t,${musicaEn})',volume='if(lt(t,${musicaEn}),${g.musicaAntes},1)':eval=frame` : '';
  const vz = VOZ ? `;[2:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(VOZ.OFF * 1000)}|${Math.round(VOZ.OFF * 1000)},volume=${g.volVoz ?? 1}[v]` : '';
  ff([...ent, '-filter_complex', `[0:a]aresample=48000${apagada},volume=${vm},afade=t=in:d=${antes ? 0.6 : 0.25},afade=t=out:st=${(dur - 1.6).toFixed(2)}:d=1.6,adelay=${ms}|${ms}[m];[1:a]volume=${g.volFx ?? 0.8}[f]${vz};[m][f]${VOZ ? '[v]' : ''}amix=inputs=${VOZ ? 3 : 2}:normalize=0,apad[a]`,
    '-map', '[a]', '-t', String(g.total), '-ar', '48000', '-ac', '2', crudo]);
  fija(crudo, conMusica, g.lufs ?? -14);
  const crudoFx = path.join(tmp, 'crudo-fx.wav');
  ff(['-i', fx, ...(VOZ ? ['-i', VOZ.wav] : []), '-filter_complex', VOZ ? `[1:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(VOZ.OFF * 1000)}|${Math.round(VOZ.OFF * 1000)}[v];[0:a][v]amix=inputs=2:normalize=0,apad[a]` : '[0:a]apad[a]', '-map', '[a]', '-t', String(g.total), '-ar', '48000', '-ac', '2', crudoFx]);
  fija(crudoFx, sinMusica, -16);
} else {
ff([...entradaMusica(g.musicaDesde, g.total), '-i', fx, '-filter_complex',
  `[0:a]aresample=48000,volume=1.0,${g.bucle ? `afade=t=in:d=0.06,afade=t=out:st=${g.total - 0.06}:d=0.06` : `afade=t=out:st=${g.total - 1.3}:d=1.3`}[m];[1:a]volume=0.8[f];[m][f]amix=inputs=2:normalize=0,loudnorm=I=${g.lufs ?? -14}:TP=-1.5:LRA=11${silencio}[a]`, '-map', '[a]', '-ar', '48000', conMusica]);
ff(['-i', fx, '-af', `apad,loudnorm=I=-16:TP=-1.5${silencio}`, '-t', String(g.total), '-ar', '48000', sinMusica]);
}

const video = path.join(tmp, 'v.mp4');
const X264 = ['-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-tune', 'animation', '-movflags', '+faststart'];
if (ACAB) ff(['-i', path.join(tmp, 'master.mkv'), '-vf', ACAB.exportar ? filtroImagen(ACAB) : 'gradfun=1.5:16,format=yuv420p', ...(ACAB.exportar ? x264Redes(ACAB) : X264), video]);
// los JPG son de rango completo: se pasan a rango de TV para que el borrador salga yuv420p (no yuvj420p), como el final
else ff(['-framerate', String(FPS), '-i', path.join(cuadros, '%05d.jpg'), '-vf', 'gradfun=1.5:16,scale=out_range=tv,format=yuv420p', '-color_range', 'tv', ...X264, video]);
fs.mkdirSync(SALIDA, { recursive: true });
const AUDIO = ACAB?.exportar || SON ? [...AUDIO_REDES, '-movflags', '+faststart'] : ['-c:a', 'aac', '-b:a', '192k'];
if (CON_VOZ) ff(['-i', video, '-i', conMusica, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AUDIO, '-shortest', path.join(SALIDA, 'video-con-voz.mp4')]);
else {
ff(['-i', video, '-i', conMusica, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AUDIO, '-shortest', path.join(SALIDA, 'video.mp4')]);
ff(['-i', video, '-i', sinMusica, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AUDIO, '-shortest', path.join(SALIDA, 'video-sin-musica.mp4')]);
ff(['-ss', String(g.portada ?? 4.6), '-i', path.join(SALIDA, 'video.mp4'), '-frames:v', '1', path.join(SALIDA, 'portada.png')]);
fs.writeFileSync(path.join(SALIDA, 'texto.txt'), g.texto + '\n');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('✓', path.relative(process.cwd(), SALIDA), `· ${((Date.now() - t0) / 60000).toFixed(1)} min`);

// "sfxAuto": efectos de la biblioteca por evento de escena. true = todos; o { transicion, titular, salto, golpe, contador }
// con el nombre del efecto (o false para quitarlo). Tiempos de escena ya resueltos (también con voz).
function sfxAutoA1(g, op) {
  const o = { transicion: 'whoosh', titular: 'pop', salto: 'whoosh', golpe: 'golpe', contador: 'tic', ...(op === true ? {} : op) }, r = [];
  g.escenas.forEach((e, i) => {
    if (o.transicion && i > 0 && e.tipo !== 'blanco') r.push({ t: e.ini, s: o.transicion });
    if (o.titular) for (const ln of [...(e.lineas || []), ...(e.lineasAbajo || [])]) if (ln && typeof ln === 'object' && ln.en != null && ln.en > 0.05) r.push({ t: e.ini + ln.en, s: o.titular, vol: 0.16 });
    if (o.golpe) for (const x of [e.palabra, ...(e.grande || [])]) if (x?.en != null) r.push({ t: e.ini + x.en, s: o.golpe });
    if (o.golpe && ['cta', 'cierre', 'cierre3'].includes(e.tipo)) r.push({ t: e.ini, s: o.golpe, vol: 0.4 });
    if (o.salto) for (const c of e.saca || []) r.push({ t: e.ini + c.en + 0.12, s: o.salto, vol: 0.2 });
    if (o.contador) for (const ln of e.lineas || []) if (ln?.cuenta) {   // el número cambia a k cuando lerp pasa de k − 0,5
      const [a, b, ini, dur] = ln.cuenta;
      for (let k = a + 1; k <= b; k++) r.push({ t: +(e.ini + ini + dur * (k - 0.5 - a) / (b - a)).toFixed(3), s: o.contador });
    }
  });
  return r;
}
