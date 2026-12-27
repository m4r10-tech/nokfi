/**
 * marketing/fabrica/grabar/demo-navegador.mjs — graba una demo real en el navegador, de una sola toma y en tiempo real, sin usar
 * el ratón ni el teclado del PC.
 *
 * Abre un Chromium propio y le manda los clics y las teclas por dentro (Playwright): el puntero del sistema no se mueve. La flecha
 * que se ve la dibuja la página, y los fotogramas los da el propio navegador, no la pantalla: no salen avisos ni otras ventanas.
 *
 * Cuándo: enseñar de principio a fin un programa o una web de verdad (n8n, un formulario, la app). Para clips de la app que luego
 * se montan, `grabar-clips-hd.js` (fotograma a fotograma, 60 fps, idéntico cada vez).
 *
 * Guía, ejemplo y lecciones: docs/FABRICA.md §6. Piezas:
 *   abrir({ visible, ancho, alto, escala, idioma, tema }) → { navegador, contexto, pagina }
 *   grabar(pagina, 'toma.mp4')                            → { marca('texto del paso'), parar() }
 *   manos(pagina, ritmo)                                  → pausa, ir, sobre, pulsar, pulsarHasta, arrastrar, escribir, tecla, rueda
 *   rotular('toma.mp4', 'final.mp4', 'nota')              → añade debajo una banda con el paso que se ve
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = path.join(os.homedir(), '.cache/ms-playwright');
const CHROME = path.join(RAIZ, fs.readdirSync(RAIZ).filter(n => /^chromium-\d+$/.test(n)).sort().at(-1), 'chrome-linux64/chrome');
const FUENTE = fileURLToPath(new URL('../../biblioteca/fuentes/Jakarta-SemiBold.ttf', import.meta.url));
const espera = (ms) => new Promise(r => setTimeout(r, ms));

/** Flecha que sigue al ratón simulado y aro al pulsar. Se ejecuta dentro de cada página. */
function cursor() {
  const poner = () => {
    if (document.getElementById('__cursor')) return;
    const c = document.createElement('div'); c.id = '__cursor';
    c.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;will-change:transform';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 2 L4 20.5 L9 16 L12.3 23.4 L15.6 22 L12.4 14.8 L19 14.6 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    const en = (x, y) => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; try { sessionStorage.setItem('__cursor', JSON.stringify([x, y])); } catch { /* sin almacén */ } };
    let antes = null; try { antes = JSON.parse(sessionStorage.getItem('__cursor')); } catch { /* sin almacén */ }
    en(...(antes || [innerWidth / 2, innerHeight / 2]));
    addEventListener('mousemove', e => en(e.clientX, e.clientY), true);
    addEventListener('mousedown', e => {
      const r = document.createElement('div');
      r.style.cssText = `position:fixed;left:${e.clientX - 16}px;top:${e.clientY - 16}px;width:32px;height:32px;box-sizing:border-box;border-radius:50%;border:2.5px solid #2F7FE0;z-index:2147483646;pointer-events:none`;
      document.documentElement.appendChild(r);
      r.animate([{ transform: 'scale(.35)', opacity: 1 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => r.remove();
    }, true);
  };
  if (document.documentElement) poner();
  addEventListener('DOMContentLoaded', poner);
}

/** Chromium propio. Vertical nítido (1080×1920): { ancho: 360, alto: 640, escala: 3 }. `visible`: ventana a pantalla completa, solo si alguien tiene que pegar algo en ella (una clave); si no, sin ventana. */
export async function abrir({ visible = false, ancho = 1600, alto = 900, escala = 1, idioma = 'es-ES', tema = 'light', ...mas } = {}) {
  const lengua = idioma.replace('-', '_'); // el propio Chrome en el idioma de la página: si no, ofrece traducirla y quita el foco
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: !visible, env: { ...process.env, LANGUAGE: lengua, LANG: `${lengua}.UTF-8` },
    args: ['--hide-scrollbars', `--window-size=${ancho},${alto}`, ...(escala === 1 ? [] : [`--force-device-scale-factor=${escala}`]), ...(visible ? ['--start-fullscreen'] : [])]
  });
  const contexto = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escala, locale: idioma, colorScheme: tema, timezoneId: 'Europe/Madrid', ...mas });
  await contexto.addInitScript(cursor);
  const pagina = await contexto.newPage();
  if (visible) {
    const cdp = await contexto.newCDPSession(pagina), { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } }); await pagina.bringToFront();
  }
  return { navegador, contexto, pagina };
}

/** Ancho y alto de un JPEG, leídos de su cabecera. */
function medidas(jpg) {
  for (let i = 2; i < jpg.length; i += 2 + jpg.readUInt16BE(i + 2)) if (jpg[i + 1] >= 0xC0 && jpg[i + 1] <= 0xC3) return [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)];
  return [0, 0];
}

/** Empieza a grabar: cada 1/fps s escribe el último fotograma que dio el navegador. Al parar deja `<salida>.json` con las marcas. */
export async function grabar(pagina, salida, { fps = 30 } = {}) {
  const v = pagina.viewportSize(), escala = await pagina.evaluate(() => devicePixelRatio), W = Math.round(v.width * escala), H = Math.round(v.height * escala);
  const cdp = await pagina.context().newCDPSession(pagina);
  let ultimo = null, escritos = 0, distintos = 0, hueco = 0; const marcas = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => { ultimo = Buffer.from(data, 'base64'); distintos++; cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  while (!ultimo) await espera(20);
  const real = medidas(ultimo); // si no mide justo lo que se graba, el texto saldría borroso o cortado
  if (real[0] !== W || real[1] !== H) throw new Error(`el navegador da fotogramas de ${real.join('×')} y hacen falta de ${W}×${H}`);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(fps), salida], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = performance.now(); let antes = t0;
  const segundo = () => (performance.now() - t0) / 1000;
  const reloj = setInterval(() => {
    const ya = performance.now(); hueco = Math.max(hueco, ya - antes); antes = ya;
    while (escritos < Math.floor(segundo() * fps)) { ff.stdin.write(ultimo); escritos++; }
  }, 1000 / fps / 2);
  return {
    marca(texto) { marcas.push({ t: +segundo().toFixed(2), texto }); console.log(`  [${segundo().toFixed(1)} s] ${texto}`); },
    async parar() {
      clearInterval(reloj); await cdp.send('Page.stopScreencast').catch(() => {});
      ff.stdin.end(); await new Promise(r => ff.on('close', r));
      fs.writeFileSync(salida.replace(/\.mp4$/, '.json'), JSON.stringify({ segundos: escritos / fps, marcas }, null, 1));
      console.log(`  ${salida}: ${(escritos / fps).toFixed(1)} s, ${W}×${H}, ${distintos} fotogramas distintos, hueco mayor ${hueco.toFixed(0)} ms`);
    }
  };
}

/** Ratón y teclado a ritmo de persona. `ritmo` < 1 acelera los ensayos; la toma buena va a 1. */
export function manos(pagina, ritmo = 1) {
  const { width, height } = pagina.viewportSize(); let pos = [width / 2, height / 2];
  const caja = async (loc) => { // espera a que se vea y deje de moverse
    await loc.waitFor({ state: 'visible' }); await loc.scrollIntoViewIfNeeded().catch(() => {});
    let a = null;
    for (let i = 0; i < 20; i++) { const b = await loc.boundingBox(); if (a && b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1) return b; a = b; await espera(60); }
    return loc.boundingBox();
  };
  const m = {
    pausa: (ms) => espera(ms * ritmo),
    /** Lleva la flecha a un punto: acelera, frena y hace una curva leve. */
    async ir(x, y, ms = 520) {
      const [x0, y0] = pos, d = Math.hypot(x - x0, y - y0), T = Math.max(160, Math.min(ms, 180 + d * .7)) * ritmo, t0 = performance.now();
      for (;;) {
        const p = Math.min(1, (performance.now() - t0) / T), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
        await pagina.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e + Math.sin(e * Math.PI) * Math.min(14, d * .03));
        if (p >= 1) break; await espera(12);
      }
      pos = [x, y];
    },
    /** `dx` y `dy`: a qué parte del elemento, de 0 a 1. */
    async sobre(loc, dx = .5, dy = .5) { const b = await caja(loc); await m.ir(b.x + b.width * dx, b.y + b.height * dy); },
    async pulsar(loc, dx = .5, dy = .5) { await m.sobre(loc, dx, dy); await espera(130 * ritmo); await pagina.mouse.down(); await espera(60); await pagina.mouse.up(); await espera(220 * ritmo); },
    /** Pulsa y comprueba que aparece `visto`; si la página repintó y el clic se perdió, repite. En una toma sin cortes, usar esta. */
    async pulsarHasta(loc, visto, { ms = 1800, dx = .5, dy = .5 } = {}) {
      for (let i = 0; i < 4; i++) {
        if (i && await visto.first().isVisible().catch(() => false)) return;
        await m.pulsar(loc, dx, dy);
        if (await visto.first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false)) return;
      }
      throw new Error(`el clic no hace efecto: ${loc}`);
    },
    async arrastrar(desde, hasta) { await m.sobre(desde); await pagina.mouse.down(); await espera(150); const b = await caja(hasta); await m.ir(b.x + b.width / 2, b.y + b.height / 2, 900); await espera(250); await pagina.mouse.up(); await espera(220 * ritmo); },
    async escribir(texto, ms = 42) { for (const c of texto) { await pagina.keyboard.type(c); await espera(ms * ritmo * (.7 + Math.random() * .6)); } },
    async tecla(k) { await pagina.keyboard.press(k); await espera(250 * ritmo); },
    async rueda(px, ms = 900) { const n = Math.max(1, Math.round(ms * ritmo / 24)); for (let i = 0; i < n; i++) { await pagina.mouse.wheel(0, px / n); await espera(22); } }
  };
  return m;
}

/** Banda bajo el vídeo con el paso que se ve (las `marca`) y, a la derecha, una nota fija. No corta ni acelera nada. */
export async function rotular(toma, final, nota = '') {
  const { segundos, marcas } = JSON.parse(fs.readFileSync(toma.replace(/\.mp4$/, '.json'), 'utf8'));
  const dir = fs.mkdtempSync(path.join(path.dirname(path.resolve(final)), '.rotulos-'));
  const texto = (archivo, t, cuerpo, color, x, cuando = '') => { fs.writeFileSync(path.join(dir, archivo), t); return `drawtext=fontfile=${FUENTE}:expansion=none:textfile=${archivo}:fontsize=${cuerpo}:fontcolor=${color}:x=${x}:y=h-32-text_h/2${cuando}`; };
  const vf = ['pad=iw:ih+64:0:0:color=0x0B1A33', ...(nota ? [texto('nota', nota, 19, '0x8CC5FF', 'w-tw-28')] : []),
    ...marcas.map((m, i) => texto(`paso${i}`, m.texto, 25, 'white', '28', `:enable='gte(t,${i ? m.t : 0})*lt(t,${marcas[i + 1]?.t ?? segundos + 1})'`))];
  try {
    await new Promise((bien, mal) => spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.resolve(toma), '-vf', vf.join(','), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(final)], { cwd: dir, stdio: ['ignore', 'inherit', 'inherit'] }).on('close', c => c ? mal(new Error(`ffmpeg ${c}`)) : bien()));
  } finally { fs.rmSync(dir, { recursive: true }); }
}
