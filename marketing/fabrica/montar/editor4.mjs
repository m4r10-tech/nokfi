#!/usr/bin/env node
/**
 * marketing/fabrica/montar/editor4.mjs — montador de los vídeos CON VOZ (M1-M5, S, V, G): «explicador animado».
 *
 * Sobre editor3: mascota animada (silueta de avatar con gestos), iconos dibujados, partículas, golpes y temblores de
 * cámara, fondos de color con transiciones (círculo, barrido), subtítulos ARRIBA con contorno, y la app solo en
 * tarjetas con margen. Lo de editor3 sigue valiendo (se documenta abajo).
 *
 * (Texto original de editor3:) montador con la app A SANGRE.
 *
 * Diferencias con editor.mjs (etapa 2, teléfono enmarcado al 70 %): la app llena la pantalla (o va en una caja
 * ampliada al dato), fondos lisos, cifras y textos grandes (nada por debajo de 30 px, lo clave ≥ 47 px), cortes
 * secos con un pequeño golpe de zoom, y elementos por formato (cascada, sello, chat, buscador, hoja de cálculo,
 * barra de progreso, recorte de documento, resaltado sobre la app). Grabaciones de fabrica/recursos/grabaciones/<biblio>/<tema>/.
 *
 * Uso (desde marketing/, con la voz ya cortada por fabrica/voz/partir_audio.py en videos/…/<id>/voz/):
 *   node fabrica/montar/editor4.mjs videos/<paso>/<id> [--foto 1 5.5 …] [--solapes] [--rehacer-sonido] [--tiempo]
 *   (vale también la ruta del guion.json). --solapes avisa de texto que pisa texto u objetos, que se sale o que
 *   contrasta poco. Paso a paso: docs/FABRICA.md
 * Entrada: <carpeta del vídeo>/guion.json · voz/voz.wav · voz/tiempos.json
 * Salida: <carpeta del vídeo>/entrega/ video.mp4 · portada.png · texto.txt · titulo.txt · portada-ms.txt; --foto → pruebas/fotos/
 *
 * Guion: { id, titulo, texto, tema: "oscuro|claro", biblio: "lote06", musica, acento, subtitulos: { "n": "texto leído" },
 *   subsY, cierre: { linea, pie }, elementos: [ { tipo, id?, ini, fin?, … } ] }
 * Tiempos («ancla»): número (s) o texto "<frase>[/<palabra>[#n]][$][±s]": "3" = empieza la frase 3; "3$" = acaba;
 *   "4/doscientos" = cuando suena esa palabra en la frase 4; "4/doscientos$" = cuando acaba; "2+0.4" = 0,4 s después.
 * Tipos: app · fondo · texto · cifra · sello · tacha · cascada · chat · busca · hoja · barra · doc · resalta · pasos.
 * Con "piezas": "v3" se cargan también editor4-piezas.js, -piezas2.js, -piezas3.js y -piezas4.js (opciones · linea · plano · objeto · apunte;
 *   tacha con «rect»; palito con «lleva» y el casco) y -piezas5.js (lote 11: opciones con activa/golpe, hojaCalculo, objeto calculadora,
 *   mesa con papel, movil con pantallas y notis con ✓) y -piezas6.js (lote 12, G1-G3: poses grita · cortocircuito · respira · duerme,
 *   delantal; efectos flash · apagon · cortocircuito · lluvia · reloj · bucle · foco · grano · acerca · hincha · diagonal).
 *   Un «apagon» deja en silencio TODO el sonido (voz, música y efectos) durante su «dur».
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
// Acabado opt-in (desenfoque, imagen, exportación, efectos de la biblioteca, ducking): sin sus campos, nada cambia.
import { leeAcabado, instantes, opcionesCaptura, abreMaster, filtroImagen, x264Redes, AUDIO_REDES, eventosSfx, pistaSfx, filtroDucking, EQUIVALE } from './acabado.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RECURSOS = path.resolve(AQUI, '../recursos');
const FPS = 30, OFFSET = 0.3, COLA = 2.0;
const sh = (c, a, o = {}) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...o });
const dur = (f) => parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const espera = (ms) => new Promise(r => setTimeout(r, ms));
const temperatura = () => Math.max(0, ...fs.readdirSync('/sys/class/thermal').map(z => { try { return +fs.readFileSync(`/sys/class/thermal/${z}/temp`, 'utf8') / 1000; } catch { return 0; } }));

const args = process.argv.slice(2);
if (!args[0]) { console.error('Uso: node fabrica/montar/editor4.mjs videos/<paso>/<id> [--foto t…] [--solapes] [--rehacer-sonido]'); process.exit(1); }
const GUION = fs.statSync(args[0]).isDirectory() ? path.join(args[0], 'guion.json') : args[0];
const CARPETA = path.resolve(path.dirname(GUION));   // la carpeta del vídeo: guion, voz/, entrega/, pruebas/
const g = JSON.parse(fs.readFileSync(GUION, 'utf8'));
const TEMA = g.tema || 'oscuro';
const ACAB = leeAcabado(g, TEMA === 'claro');
const BIBLIO = path.join(RECURSOS, 'grabaciones', g.biblio || 'lote06', TEMA);
const voz = path.join(CARPETA, 'voz', 'voz.wav');
const T = JSON.parse(fs.readFileSync(path.join(CARPETA, 'voz', 'tiempos.json'), 'utf8'));
const tiempos = T.tiempos.map(([a, b]) => [a + OFFSET, b + OFFSET]);
const finVoz = tiempos.at(-1)[1];
const iniCierre = +(finVoz + 0.25).toFixed(3);
const total = finVoz + COLA;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'editor4-'));

// ── Anclas de tiempo ──
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');
function ancla(a, def) {
  if (a == null) return def;
  if (typeof a === 'number') return a;
  const m = String(a).match(/^(\d+)(?:\/([^$#+-]+)(?:#(\d+))?)?(\$)?([+-][\d.]+)?$/);
  if (!m) throw new Error(`ancla mal escrita: ${a}`);
  const f = +m[1] - 1, fin = !!m[4], mas = m[5] ? +m[5] : 0;
  if (!tiempos[f]) throw new Error(`ancla ${a}: no hay frase ${f + 1}`);
  if (!m[2]) return +((fin ? tiempos[f][1] : tiempos[f][0]) + mas).toFixed(3);
  const busc = norm(m[2]), n = m[3] ? +m[3] : 1;
  const pal = (T.palabras[f] || []).filter(([, , w]) => norm(w).startsWith(busc));
  if (!pal[n - 1]) throw new Error(`ancla ${a}: no se oye «${m[2]}» en la frase ${f + 1} (${(T.palabras[f] || []).map(p => p[2]).join(' ')})`);
  return +((fin ? pal[n - 1][1] : pal[n - 1][0]) + OFFSET + mas).toFixed(3);
}
const finFrase = (t) => { const k = tiempos.findIndex(([a, b]) => t >= a - 0.2 && t < b + 0.05); return k < 0 ? t + 2 : tiempos[k][1] + 0.25; };

// ── Elementos con sus tiempos ──
const els = g.elementos.map((e, i) => ({ ...e, id: e.id || `e${i}`, ini: ancla(e.ini, 0) }));
els.forEach((e, i) => {
  if (e.fin != null) e.fin = ancla(e.fin);
  else if (e.tipo === 'app' || e.tipo === 'fondo') { const sig = els.slice(i + 1).find(x => x.tipo === e.tipo && !x.caja === !e.caja); e.fin = sig ? sig.ini + (e.tipo === 'fondo' && sig.trans ? (sig.durTrans ?? 0.42) + 0.05 : 0) : iniCierre; }
  else if (e.tipo === 'mascota') e.fin = iniCierre + 0.3;
  else if (e.tipo === 'flash') e.fin = e.ini + 0.35;   // piezas6
  else if (e.tipo === 'apagon') e.fin = e.ini + (e.dur ?? 0.5);
  else if (e.tipo === 'particulas') e.fin = e.ini + (e.dura ?? 1.4);
  else if (e.tipo === 'onda') e.fin = e.ini + 0.6;
  else e.fin = Math.min(iniCierre, finFrase(e.ini));
  for (const k of ['para', 'cambia', 'apagaEn']) if (e[k] != null) e[k] = ancla(e[k]);
  for (const lista of ['pasos', 'mensajes', 'lineas', 'luego', 'subraya', 'camaras', 'filas', 'poses']) for (const p of e[lista] || []) if (p && p.en != null) p.en = ancla(p.en);
  if (e.tramos) e.tramos = e.tramos.map(x => ancla(x));
  if (e.vuela?.en != null) e.vuela.en = ancla(e.vuela.en);
  for (const mk of e.marcas || []) { mk.en = ancla(mk.en); if (mk.quita != null) mk.quita = ancla(mk.quita); }
  if (e.parte != null) e.parte = ancla(e.parte);
  for (const k of ['arranca', 'hablaDe', 'hablaA']) if (e[k] != null) e[k] = ancla(e[k]);
  for (const P of e.pilas || []) if (P.de != null) P.de = ancla(P.de);
  for (const c of [e, ...(e.estados || [])]) for (const m of c.cal?.marcas || []) m.en = ancla(m.en);
  for (const n of e.notis || []) { n.en = ancla(n.en); if (n.quita != null) n.quita = ancla(n.quita); if (n.ok != null) n.ok = ancla(n.ok); }
  for (const c of e.pantallas || []) { c.en = ancla(c.en); for (const k of c.cuenta || []) k.en = ancla(k.en); }   // piezas5: móvil
  for (const c of e.estados || []) c.en = ancla(c.en);
  if (e.tipo === 'hincha') { for (const it of e.items || []) it.en = ancla(it.en); if (e.explota != null) e.explota = ancla(e.explota); }   // piezas6
  if (e.tipo === 'foco' && e.enciende != null) e.enciende = ancla(e.enciende);
  if (e.vibra) e.vibra = e.vibra.map(x => ancla(x));
  for (const P of e.pilas || []) { for (const k of [...(P.cambios || []), ...(P.mueve || []), ...(P.etiquetas || []), ...(P.grises || [])]) k.en = ancla(k.en); if (P.cae != null) P.cae = ancla(P.cae); if (P.etiquetaEn != null) P.etiquetaEn = ancla(P.etiquetaEn); }
  for (const v of e.vuelan || []) if (v) v.en = ancla(v.en);
  if (e.tipo === 'doc') e.src = `file://${path.resolve(path.dirname(BIBLIO), e.src)}`;
  // Las calculadoras de la web pública no llevan datos de la cuenta de ejemplo.
  if (e.tipo === 'app' && e.ejemplo == null) e.ejemplo = !['irpf1000', 'cuota1200_200', 'pago_pro'].includes(e.clip);
});
const efectos = [];
els.forEach((e, i) => {
  if (e.tipo === 'app') {
    const meta = JSON.parse(fs.readFileSync(path.join(BIBLIO, `${e.clip}.json`), 'utf8'));
    const desde = typeof e.desde === 'string' ? meta.marcas[e.desde] : typeof e.desde === 'object' && e.desde ? meta.marcas[e.desde.marca] + (e.desde.mas || 0) : (e.desde ?? meta.inicio);
    if (desde == null || Number.isNaN(desde)) throw new Error(`${e.clip}: marca desconocida ${JSON.stringify(e.desde)}`);
    // «juega»: segundos de grabación que se reproducen (a la velocidad «vel»); después se queda quieta en el último.
    const juega = Math.min(e.juega ?? 0, meta.fin - desde - 0.02), vel = e.vel || 1;
    e.dir = path.join(tmp, `a${i}`); fs.mkdirSync(e.dir);
    sh('ffmpeg', ['-v', 'error', '-y', '-ss', desde.toFixed(3), '-t', Math.max(0.05, juega + 0.05).toFixed(3), '-i', path.join(BIBLIO, `${e.clip}.mp4`),
      '-vf', `setpts=PTS/${vel},fps=${FPS}`, '-q:v', '1', '-qmin', '1', path.join(e.dir, '%05d.jpg')]);
    e.n = fs.readdirSync(e.dir).length;
    if (!e.n) throw new Error(`${e.clip}: sin fotogramas desde ${desde}`);
    e.dir = `file://${e.dir}`;
    const ant = els.slice(0, i).reverse().find(x => x.tipo === 'app' && !!x.caja === !!e.caja);
    if (i && !e.caja && !e.mudo) efectos.push([e.ini, ant && Math.abs(ant.fin - e.ini) < 0.05 ? 'corte' : 'paso']);
  } else if (['texto', 'cifra', 'resalta', 'ficha', 'marco'].includes(e.tipo) && !e.mudo) efectos.push([e.ini, 'pop']);
  else if (e.tipo === 'sello') efectos.push([e.ini, 'golpe']);
  else if (e.tipo === 'fondo' && !e.mudo) efectos.push([e.ini, 'barrido']);
  else if (e.tipo === 'chat') for (const m of e.mensajes) efectos.push([m.en, m.de === 'yo' ? 'envio' : 'mensaje']);
  else if (e.tipo === 'cascada') for (const p of e.pasos) efectos.push([p.en, 'pop']);
  else if (e.tipo === 'pasos') for (const p of e.pasos) efectos.push([p.en, 'hecho']);
  else if (e.tipo === 'barra') e.tramos.forEach((x, k) => k && efectos.push([x, 'pop']));
  else if (e.tipo === 'busca') { const n = e.txt.length, v = e.cps || 16; for (let k = 0; k < n; k += 2) efectos.push([e.ini + 0.3 + k / v, 'tecla']); }
});
for (const c of g.camara || []) { c.en = ancla(c.en); if (c.tipo === 'temblor') efectos.push([c.en, 'golpe']); }
els.forEach(e => {
  if (e.tipo === 'icono' && !e.mudo) efectos.push([e.ini, e.anim === 'cae' ? 'caida' : 'pop']);
  if (e.tipo === 'icono' && e.vuela) efectos.push([e.vuela.en, 'vuelo']);
  if (e.tipo === 'particulas') efectos.push([e.ini, e.sonido || 'brillo']);
  if (e.tipo === 'mesa') for (const P of e.pilas || []) { if (P.cae != null) efectos.push([P.cae + 0.42, 'caida']); for (const k of P.cambios || []) efectos.push([k.en, 'brillo']); }
  if (e.tipo === 'onda') efectos.push([e.ini, 'golpe']);
  if (e.tipo === 'hojaCal' && e.arranca != null) efectos.push([e.arranca, 'vuelo']);
  if (e.tipo === 'movil') { for (const n of e.notis || []) efectos.push([n.en, 'mensaje']); for (const v of e.vibra || []) efectos.push([v, 'zumbido']); }
  if (e.tipo === 'fondo' && e.trans && !e.mudo) efectos.push([e.ini, 'barrido']);
  if (e.tipo === 'mascota') for (const p of e.poses || []) if (['sorpresa', 'celebra'].includes(p.pose)) efectos.push([p.en, 'boing']);
});
els.forEach(e => {   // piezas2: cada paso puede llevar su sonido; los mensajes y las cuentas atrás suenan solos
  for (const p of e.pasos || []) { if (p.son) efectos.push([p.en, p.son]); else if (p.muerde || p.golpe) efectos.push([p.en, 'golpe']); else if (e.tipo === 'cuenta') efectos.push([p.en, 'hecho']); else if (p.hace === 'tacha') efectos.push([p.en, 'golpe']); else if (p.marca) efectos.push([p.en, 'brillo']); }
  if (e.tipo === 'chat2') for (const m of e.mensajes) efectos.push([m.en, m.de === 'yo' ? 'envio' : 'mensaje']);
  if (e.tipo === 'carta' || e.tipo === 'papel') efectos.push([e.ini, 'caida']);
});
els.forEach(e => {   // piezas4 (S1/S2): sonidos de las piezas nuevas; un paso con «son», «marca» o «golpe» ya suena arriba
  const libre = (p) => !p.son && !p.marca && !p.golpe;
  if (e.tipo === 'opciones') { e.items.forEach((_, k) => efectos.push([e.ini + k * 0.15, 'pop'])); for (const p of (e.pasos || []).filter(libre)) efectos.push([p.en, p.tacha != null ? 'golpe' : 'brillo']); }
  if (e.tipo === 'objeto') { if (e.anim === 'cae') efectos.push([e.ini + 0.3, 'caida']); for (const p of (e.pasos || []).filter(libre)) { const s = p.mueve ? 'vuelo' : p.rompe || p.tiembla ? 'golpe' : p.parte ? 'brillo' : p.oculta ? 'pop' : null; if (s) efectos.push([p.en, s]); } }
  if (e.tipo === 'apunte') for (const p of (e.pasos || []).filter(libre)) { const s = p.escribe != null ? 'paso' : p.tacha != null ? 'golpe' : p.limpia ? 'barrido' : p.rodea != null ? 'pop' : null; if (s) efectos.push([p.en, s]); }
  if (e.tipo === 'linea') for (const p of (e.pasos || []).filter(libre)) { const s = p.tramo ? 'subida' : p.candado != null ? 'clic' : null; if (s) efectos.push([p.en, s]); }
  if (e.tipo === 'plano') { efectos.push([e.ini, 'pop']); for (const p of (e.pasos || []).filter(p => p.zona && libre(p))) efectos.push([p.en, 'barrido']); }
});
els.forEach(e => {   // piezas6 (G1-G3): sonidos de los efectos de tensión y de las poses nuevas
  if (e.mudo) return;
  if (e.tipo === 'flash') efectos.push([e.ini, 'platillo']);
  if (e.tipo === 'cortocircuito') { efectos.push([e.ini, 'rotulador']); efectos.push([e.ini + 0.1, 'pitido']); }
  if (e.tipo === 'lluvia') { let ult = -1; const n = e.n || 12; for (let k = 0; k < n; k++) { const t = e.ini + k * (e.cada ?? 0.12) + (e.caida ?? 0.42); if (t - ult >= 0.09) { efectos.push([t, 'thud']); ult = t; } } }
  if (e.tipo === 'reloj') { let t = e.ini, iv = 0.5; while (t < e.ini + (e.dura ?? 3)) { efectos.push([t, 'tictac']); t += iv; iv = Math.max(0.1, iv * 0.86); } }
  if (e.tipo === 'bucle') { const n = e.vueltas ?? 3, ac = e.acelera ?? 0.7, d0 = (e.dura ?? 4.5) / ((1 - ac ** n) / (1 - ac)); let t = e.ini, dv = d0; for (let k = 0; k < n; k++) { efectos.push([t, 'vuelo']); t += dv; dv *= ac; } }
  if (e.tipo === 'foco' && e.enciende != null) efectos.push([e.enciende, 'interruptor']);
  if (e.tipo === 'hincha') { for (const it of e.items || []) efectos.push([it.en, 'boingGrave']); if (e.explota != null) efectos.push([e.explota, 'golpe']); }
  if (e.tipo === 'diagonal') efectos.push([e.ini + 0.15, 'rotulador']);
  if (e.tipo === 'palito') for (const p of e.poses || []) { if (p.mudo) continue; if (p.pose === 'grita') efectos.push([p.en, 'thud']); if (p.pose === 'cortocircuito') efectos.push([p.en + 0.1, 'olla']); }
});
const apagones = els.filter(e => e.tipo === 'apagon').map(e => [e.ini, e.fin]);
efectos.push([iniCierre + 0.1, 'campana']);
// ── Efectos de la biblioteca (acabado.mjs): "sfx" a mano (t admite anclas) y "sfxBiblioteca" (los de siempre, con la nueva)
const sfxEv = eventosSfx((g.sfx || []).map(e => ({ ...e, t: ancla(e.t), hasta: e.hasta != null ? ancla(e.hasta) : undefined })));
if (g.sfxBiblioteca) for (let i = efectos.length - 1; i >= 0; i--) {
  const [t, tipo] = efectos[i], nuevo = EQUIVALE[tipo]; if (!nuevo) continue;
  // los de siempre suenan desde t − 0,04; los nuevos se colocan por su golpe (máximo de los soplos viejos)
  sfxEv.push({ t: t - 0.04 + ({ paso: 0.12, corte: 0.05, barrido: 0.3, vuelo: 0.2, subida: 0.25 }[tipo] ?? 0.04), s: nuevo }); efectos.splice(i, 1);
}

// ── Subtítulos: trozos cortos con el tiempo de cada palabra ──
const subs = [];
T.frases.forEach((dicha, i) => {
  const frase = g.subtitulos?.[i + 1] ?? dicha;
  const [a, b] = tiempos[i];
  const pal = frase.split(/\s+/).filter(Boolean);
  const largo = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').length || 1;
  const sumaP = pal.reduce((s, w) => s + largo(w), 0);
  const oidas = (T.palabras?.[i] || []).map(([s, f, txt]) => ({ s: s + OFFSET, f: f + OFFSET, l: largo(txt) }));
  const puntos = [[0, a]];
  if (oidas.length > 1) { const tot = oidas.reduce((s, w) => s + w.l, 0); let c = 0; for (const w of oidas) { puntos.push([c / tot, Math.max(a, w.s)]); c += w.l; puntos.push([c / tot, Math.min(b, w.f)]); } }
  puntos.push([1, b]);
  puntos.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const enT = (f) => { for (let k = 1; k < puntos.length; k++) if (f <= puntos[k][0]) { const [f0, t0] = puntos[k - 1], [f1, t1] = puntos[k]; return f1 === f0 ? t1 : t0 + (t1 - t0) * (f - f0) / (f1 - f0); } return b; };
  let c = 0, trozo = [];
  const cerrar = () => { if (trozo.length) { subs.push({ ini: trozo[0].ini, fin: trozo.at(-1).fin, pal: trozo }); trozo = []; } };
  for (const w of pal) {
    const pre = puntos.filter(([f]) => Math.abs(f - c / sumaP) < 1e-6).at(-1), ini = pre ? pre[1] : enT(c / sumaP); c += largo(w); const fin = enT(c / sumaP);
    if (trozo.length && (trozo.length >= 3 || trozo.reduce((s, x) => s + x.txt.length + 1, 0) + w.length > 16)) cerrar();
    trozo.push({ txt: w, ini: +ini.toFixed(3), fin: +fin.toFixed(3) });
    if (/[.,:;?!»]$/.test(w)) cerrar();
  }
  cerrar();
});

fs.writeFileSync(path.join(tmp, 'data.js'), `window.DATA = ${JSON.stringify({ fps: FPS, total, iniCierre, tema: TEMA, acento: g.acento, camara: g.camara || [], subsY: g.subsY || 360, estiloSubs: g.estiloSubs || 'contorno', cierre: g.cierre || {}, els, subs })};`);
fs.writeFileSync(path.join(tmp, 'index.html'), fs.readFileSync(path.join(AQUI, 'editor4-pagina.html'), 'utf8').replace('/*PIEZAS*/', () => g.piezas === 'v3' ? fs.readFileSync(path.join(AQUI, 'editor4-piezas.js'), 'utf8') + fs.readFileSync(path.join(AQUI, 'editor4-piezas2.js'), 'utf8') + fs.readFileSync(path.join(AQUI, 'editor4-piezas3.js'), 'utf8') + fs.readFileSync(path.join(AQUI, 'editor4-piezas4.js'), 'utf8') + fs.readFileSync(path.join(AQUI, 'editor4-piezas5.js'), 'utf8') + fs.readFileSync(path.join(AQUI, 'editor4-piezas6.js'), 'utf8') : '').replaceAll('FUENTES', `file://${path.join(RECURSOS, 'fuentes')}`).replaceAll('RECURSOS', `file://${RECURSOS}`));

// ── Dibujo fotograma a fotograma ──
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const chrome = fs.readdirSync(path.join(process.env.HOME, '.cache/ms-playwright')).filter(n => /^chromium-\d+$/.test(n)).sort().at(-1);
const browser = await chromium.launch({ executablePath: path.join(process.env.HOME, '.cache/ms-playwright', chrome, fs.existsSync(path.join(process.env.HOME, '.cache/ms-playwright', chrome, 'chrome-linux64')) ? 'chrome-linux64/chrome' : 'chrome-linux/chrome'), args: ['--allow-file-access-from-files', '--disable-web-security'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error('Error en la página:', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.error('consola:', m.text()); });
await page.goto(`file://${path.join(tmp, 'index.html')}`);
await page.evaluate(() => document.fonts.ready);
const cdp = await page.context().newCDPSession(page);
const captura = async (destino) => { const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true }); fs.writeFileSync(destino, Buffer.from(r.data, 'base64')); };

if (ACAB && args.includes('--foto')) {   // fotos con desenfoque y acabado: pasan por el mismo máster que el vídeo
  const fotos = args.slice(args.indexOf('--foto') + 1).filter(x => /^[\d.]+$/.test(x)).map(Number);
  fs.mkdirSync(path.join(CARPETA, 'pruebas/fotos'), { recursive: true });
  for (const t of fotos) {
    const m = abreMaster(ACAB, FPS, path.join(tmp, 'foto.mkv'));
    for (const x of instantes(ACAB, t * FPS, FPS)) { await page.evaluate((y) => window.pinta(y), x); await m.escribe(Buffer.from((await cdp.send('Page.captureScreenshot', opcionesCaptura(ACAB))).data, 'base64')); }
    await m.cierra();
    const f = path.join(CARPETA, 'pruebas/fotos', `${t.toFixed(1)}.png`);
    sh('ffmpeg', ['-v', 'error', '-y', '-i', path.join(tmp, 'foto.mkv'), '-vf', ACAB.exportar ? `${filtroImagen(ACAB)},scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24` : 'null', '-frames:v', '1', f]);
    console.log('✓', path.relative(process.cwd(), f));
  }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}
if (args.includes('--foto')) {
  const fotos = args.slice(args.indexOf('--foto') + 1).filter(x => /^[\d.]+$/.test(x)).map(Number);
  for (const t of fotos) {
    await page.evaluate((x) => window.pinta(x), t);
    fs.mkdirSync(path.join(CARPETA, 'pruebas/fotos'), { recursive: true });
    const f = path.join(CARPETA, 'pruebas/fotos', `${t.toFixed(1)}.png`);
    await page.screenshot({ path: f });
    console.log('✓', path.relative(process.cwd(), f));
  }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}

if (args.includes('--tiempo')) { for (let t = 1; t < iniCierre; t += 5) { const a = Date.now(); for (let k = 0; k < 4; k++) { await page.evaluate((x) => window.pinta(x), t + k / 30); await captura(path.join(tmp, 'x.jpg')); } console.log(t, ((Date.now() - a) / 4).toFixed(0), 'ms'); } await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }

// --solapes: recorre el vídeo cada 0,2 s y avisa de texto que pisa texto u objetos, que se sale o que contrasta poco.
if (args.includes('--solapes')) {
  const avisos = new Map(), lum = (c) => { const f = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const apunta = (k, t) => { const v = avisos.get(k) || [t, t, 0]; v[1] = t; v[2]++; avisos.set(k, v); };
  for (let t = 0.1, vez = 0; t < iniCierre; t += 0.25, vez++) {
    await page.evaluate((x) => window.pinta(x), t);
    const R = await page.evaluate(() => window.cajas()), T2 = R.filter(r => !r.cuerpo);
    for (const a of T2) {
      if (a.x < 24 || a.x + a.w > 1056 || a.y < 0 || a.y + a.h > 1560) apunta(`FUERA  «${a.txt}» (${a.tipo}) x ${Math.round(a.x)}-${Math.round(a.x + a.w)} y ${Math.round(a.y)}-${Math.round(a.y + a.h)}`.replace(/x .*/, ''), t);
      for (const b of R) {
        if (a === b || a.dueno === b.dueno || (!b.cuerpo && a.dueno > b.dueno)) continue;
        const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ix > 8 && iy > 8) apunta(`SOLAPE «${a.txt}» (${a.tipo}) con «${b.txt}» (${b.tipo})`, t);
      }
    }
    if (vez % 3) continue;   // el contraste, cada 0,75 s
    await page.evaluate(() => window.sinTexto(true));
    const png = path.join(tmp, 'rev.jpg'); await captura(png); await page.evaluate(() => window.sinTexto(false));
    const raw = sh('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=270:480', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    for (const a of T2) {
      if (a.contorno) continue;
      const x0 = Math.max(0, a.x / 4 | 0), x1 = Math.min(269, (a.x + a.w) / 4 | 0), y0 = Math.max(0, a.y / 4 | 0), y1 = Math.min(479, (a.y + a.h) / 4 | 0); const L = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y * 270 + x) * 3; L.push(lum([raw[k], raw[k + 1], raw[k + 2]])); }
      if (!L.length) continue; L.sort((p, q) => p - q);
      const l = lum((a.color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number)), med = L[L.length >> 1], c = (Math.max(l, med) + 0.05) / (Math.min(l, med) + 0.05);
      if (c < 3.2) apunta(`CONTRASTE «${a.txt}» (${a.tipo})`, t);
    }
  }
  for (const [k, [a, b, n]] of [...avisos].sort((p, q) => p[1][0] - q[1][0])) if (n > 1 || k.startsWith('SOLAPE')) console.log(`${a.toFixed(1)}-${b.toFixed(1)} s  ${k}`);
  console.log(`== ${g.id}: ${[...avisos.values()].length} avisos`);
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}

const cuadros = path.join(tmp, 'cuadros'); fs.mkdirSync(cuadros);
const soloSonido = args.includes('--rehacer-sonido');
const nTotal = Math.round(total * FPS), t0 = Date.now();
// Con acabado, los fotogramas (o sus subfotogramas) van por tubería a un máster sin pérdidas (acabado.mjs).
const master = ACAB && !soloSonido && abreMaster(ACAB, FPS, path.join(tmp, 'master.mkv'));
for (let n = soloSonido ? nTotal : 0; n < nTotal; n++) {
  if (master) for (const x of instantes(ACAB, n, FPS)) { await page.evaluate((y) => window.pinta(y), x); await master.escribe(Buffer.from((await cdp.send('Page.captureScreenshot', opcionesCaptura(ACAB))).data, 'base64')); }
  else {
  await page.evaluate((x) => window.pinta(x), n / FPS);
  await captura(path.join(cuadros, `${String(n + 1).padStart(5, '0')}.jpg`));
  }
  if (n % 30 === 0) { if (n % 300 === 0) console.log(`  ${(n / FPS).toFixed(0)} / ${total.toFixed(0)} s · ${temperatura().toFixed(0)} °C · ${((Date.now() - t0) / 60000).toFixed(1)} min`); }
}
await browser.close();
if (master) await master.cierra();

// ── Sonido: voz (ganancia fija) + música baja + efectos sintetizados ──
const FX = {
  paso: ['anoisesrc=d=0.34:c=pink:a=0.9', 'bandpass=f=1500:w=1300,afade=t=in:d=0.12,afade=t=out:st=0.12:d=0.22,volume=0.42'],
  corte: ['anoisesrc=d=0.2:c=pink:a=0.9', 'bandpass=f=2200:w=1600,afade=t=in:d=0.05,afade=t=out:st=0.05:d=0.15,volume=0.3'],
  barrido: ['anoisesrc=d=0.6:c=pink:a=0.9', 'bandpass=f=700:w=900,afade=t=in:d=0.3,afade=t=out:st=0.3:d=0.3,volume=0.6'],
  pop: ['sine=f=920:d=0.11', 'afade=t=out:st=0.02:d=0.09,volume=0.3'],
  hecho: ['sine=f=1240:d=0.16', 'afade=t=out:st=0.03:d=0.13,volume=0.26'],
  golpe: ['sine=f=90:d=0.32', 'afade=t=out:st=0.02:d=0.3,volume=0.9'],
  tecla: ['anoisesrc=d=0.03:c=white:a=0.6', 'highpass=f=2500,afade=t=out:st=0.005:d=0.025,volume=0.22'],
  mensaje: ['sine=f=1046:d=0.09', 'afade=t=out:st=0.02:d=0.07,volume=0.26'],
  envio: ['sine=f=1568:d=0.07', 'afade=t=out:st=0.02:d=0.05,volume=0.2'],
  campana: ['sine=f=1318:d=0.7', 'afade=t=out:st=0.03:d=0.67,volume=0.24'],
  zumbido: ['sine=f=150:d=0.35', 'tremolo=f=30:d=0.9,afade=t=out:st=0.25:d=0.1,volume=0.6'],
  caida: ['sine=f=140:d=0.22', 'afade=t=out:st=0.02:d=0.2,volume=0.7'],
  vuelo: ['anoisesrc=d=0.45:c=pink:a=0.9', 'bandpass=f=2600:w=2000,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.25,volume=0.32'],
  brillo: ['sine=f=1760:d=0.35', 'vibrato=f=18:d=0.6,afade=t=out:st=0.05:d=0.3,volume=0.18'],
  boing: ['sine=f=330:d=0.3', 'vibrato=f=12:d=0.8,afade=t=out:st=0.05:d=0.25,volume=0.3'],
  clic: ['anoisesrc=d=0.06:c=white:a=0.8', 'highpass=f=3000,afade=t=out:st=0.01:d=0.05,volume=0.5'],
  subida: ['aevalsrc=sin(2*PI*(260+700*t)*t):d=0.45', 'afade=t=in:d=0.05,afade=t=out:st=0.25:d=0.2,volume=0.22'],
  // piezas6 (G1-G3): solo suenan si el guion usa los efectos nuevos
  thud: ['aevalsrc=0.95*sin(2*PI*(62-30*t)*t)*exp(-7*t)+0.25*sin(2*PI*31*t)*exp(-5*t):d=0.6:s=48000', 'volume=0.95'],
  platillo: ['anoisesrc=d=1.3:c=white:a=0.8', 'highpass=f=4500,afade=t=in:d=0.004,afade=t=out:st=0.02:d=1.25:curve=exp,volume=0.38'],
  rotulador: ['anoisesrc=d=0.8:c=pink:a=0.9', 'bandpass=f=3200:width_type=h:w=2600,tremolo=f=13:d=0.85,afade=t=in:d=0.05,afade=t=out:st=0.6:d=0.2,volume=1.6'],
  pitido: ['aevalsrc=0.35*sin(2*PI*(1100*t+700*t*t)):d=1.1:s=48000', 'afade=t=in:d=1.0:curve=exp,afade=t=out:st=1.06:d=0.04,volume=0.32'],
  interruptor: ['aevalsrc=0.9*sin(2*PI*140*t)*exp(-45*t)+0.5*(random(0)-0.5)*exp(-70*t):d=0.18:s=48000', 'volume=0.8'],
  olla: ['aevalsrc=0.3*sin(2*PI*(2300*t+40*sin(2*PI*7*t)))+0.12*(random(0)-0.5):d=1.0:s=48000', 'highpass=f=1200,afade=t=in:d=0.25,afade=t=out:st=0.7:d=0.3,volume=0.28'],
  tictac: ['aevalsrc=0.7*sin(2*PI*2100*t)*exp(-130*t)+0.4*sin(2*PI*900*t)*exp(-90*t):d=0.07:s=48000', 'volume=0.5'],
  boingGrave: ['sine=f=150:d=0.4', 'vibrato=f=9:d=0.9,afade=t=out:st=0.08:d=0.32,volume=1.3']
};
for (const [n, [fuente, filtro]] of Object.entries(FX)) sh('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', fuente, '-af', filtro, '-ar', '48000', '-ac', '2', path.join(tmp, `${n}.wav`)]);
const musica = path.join(RECURSOS, 'musica', g.musica || '1-chill-lofi-theme.mp3');
const ent = ['-i', voz, '-stream_loop', '-1', '-i', musica];
const medida = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', voz, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/"input_i"\s*:\s*"(-?[\d.]+)"/);
const GANANCIA = medida ? Math.max(-6, Math.min(10, -15 - parseFloat(medida[1]))) : 0;
const fil = [`[1:a]adelay=${OFFSET * 1000}:all=1,volume=${GANANCIA.toFixed(2)}dB,aresample=48000[v]`,
  `[2:a]atrim=0:${total.toFixed(2)},volume=${g.volMusica ?? 0.085},afade=t=in:d=0.8,afade=t=out:st=${(total - 1.4).toFixed(2)}:d=1.4,aresample=48000[m]`];
efectos.forEach(([t, tipo], i) => { ent.push('-i', path.join(tmp, `${tipo}.wav`)); fil.push(`[${i + 3}:a]adelay=${Math.max(0, Math.round((t - 0.04) * 1000))}:all=1[e${i}]`); });
// piezas6: «apagon» = silencio de TODO (voz, música y efectos) en su tramo, con rampas de 15 ms para que no chasque.
// Biblioteca: una pista con todos sus golpes, detrás de los efectos de siempre. "ducking": la música baja bajo voz y efectos.
const sfxw = pistaSfx(sfxEv, total, path.join(tmp, 'sfx.wav')), iS = efectos.length + 3;
if (sfxw) { ent.push('-i', sfxw); fil.push(`[${iS}:a]volume=${g.volSfx ?? 1}[s]`); }
if (g.ducking) {
  fil[0] = fil[0].replace(/\[v\]$/, ',asplit=2[v][vk]'); fil[1] = fil[1].replace(/\[m\]$/, '[m0]');
  if (sfxw) { fil[fil.length - 1] = fil.at(-1).replace(/\[s\]$/, ',asplit=2[s][sk]'); fil.push('[vk][sk]amix=inputs=2:normalize=0[k]'); } else fil.push('[vk]anull[k]');
  fil.push(filtroDucking(g.ducking, 'm0', 'k', 'm'));
}
const silencio = apagones.map(([a, b]) => `,volume='clip((abs(t-${((a + b) / 2).toFixed(3)})-${((b - a) / 2).toFixed(3)})/0.015,0,1)':eval=frame`).join('');
fil.push(`[v][m]${efectos.map((_, i) => `[e${i}]`).join('')}${sfxw ? '[s]' : ''}amix=inputs=${efectos.length + 2 + (sfxw ? 1 : 0)}:normalize=0:duration=longest,alimiter=limit=0.95,volume=-1.2dB${silencio}[a]`);

// Los pilotos van a salida/PILOTOS/ hasta que Mario los vea: PARA-SUBIR no se toca (decisión del 2026-11-30).
const carpeta = path.join(CARPETA, 'entrega');
fs.mkdirSync(carpeta, { recursive: true });
const video = path.join(carpeta, 'video.mp4');
// Exportación (informe técnico de la etapa 3): H.264 High 4.1, CRF 16, tope 12 Mb/s, aq-mode 3 y gradfun contra las franjas.
const X264 = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '4.1', '-crf', '16', '-maxrate', '12M', '-bufsize', '24M',
  '-x264-params', 'aq-mode=3:aq-strength=0.9', '-g', '60', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const AUDIO = ACAB?.exportar || sfxw || g.ducking ? AUDIO_REDES : ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000'];
if (soloSonido) {
  const nuevo = path.join(tmp, 'nuevo.mp4');
  sh('ffmpeg', ['-v', 'error', '-y', '-i', video, ...ent, '-filter_complex', fil.join(';'), '-map', '0:v', '-map', '[a]', '-t', total.toFixed(2),
    '-c:v', 'copy', ...AUDIO, '-movflags', '+faststart', nuevo]);
  fs.copyFileSync(nuevo, video);
} else {
  const imagen = ACAB ? ['-i', path.join(tmp, 'master.mkv')] : ['-framerate', String(FPS), '-i', path.join(cuadros, '%05d.jpg')];
  sh('ffmpeg', ['-v', 'error', '-y', ...imagen, ...ent, '-filter_complex', `[0:v]${ACAB?.exportar ? filtroImagen(ACAB) : 'gradfun=1.5:16,format=yuv420p'}[vv];${fil.join(';')}`,
    '-map', '[vv]', '-map', '[a]', '-t', total.toFixed(2), ...(ACAB?.exportar ? x264Redes(ACAB) : X264), ...AUDIO, '-movflags', '+faststart', video]);
  sh('ffmpeg', ['-v', 'error', '-y', '-ss', String(g.portada ?? 0.9), '-i', video, '-frames:v', '1', path.join(carpeta, 'portada.png')]);
  fs.writeFileSync(path.join(carpeta, 'texto.txt'), `${g.texto}\n`);
  fs.writeFileSync(path.join(carpeta, 'titulo.txt'), `${g.titulo}\n`);
  fs.writeFileSync(path.join(carpeta, 'portada-ms.txt'), `${Math.round((g.portada ?? 0.9) * 1000)}\n`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`✓ ${path.relative(process.cwd(), video)} · ${dur(video).toFixed(1)} s · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
