/**
 * marketing/fabrica/grabar/grabar-clips-hd.js — grabación HD y determinista de la app para los vídeos (réplica local, cuenta demo).
 *
 * Pasos del guion de grabación: ir, esperar, tocar, escribir, elegir, bajar, subir, leer,
 * marca. En vez de grabar la pantalla en tiempo real (screencast, que pierde fotogramas con la CPU cargada)
 * congela el reloj de la página y la dibuja fotograma a fotograma:
 *   - reloj virtual de Playwright (ctx.clock): Date, setTimeout, requestAnimationFrame… avanzan 1/FPS s por fotograma;
 *   - animaciones y transiciones CSS en pausa y colocadas en el instante virtual (document.getAnimations());
 *   - desplazamientos suaves calculados por fotograma (curva suave), no por el navegador;
 *   - captura de cada fotograma por CDP y envío directo a ffmpeg (sin pasar por disco).
 * El resultado tiene FPS exactos y el mismo movimiento aunque el portátil vaya lento: solo tarda más.
 *
 * Uso (desde marketing/, con el frontend de la app compilado en frontend/dist con VITE_API_URL=/api, como en producción):
 *   node fabrica/grabar/grabar-clips-hd.js biblioteca/grabaciones/<biblio>/grabacion.json [clip]
 * Variables:
 *   HD_SALIDA   carpeta de salida (por defecto, la carpeta del guion de grabación: grabaciones/<biblio>/)
 *   DEMO_ACCOUNT  demo-account.js que levanta la réplica (por defecto el del worktree agent-ae24e263f5a0b5f13, que
 *               lleva SHOTS_DATE: la cuenta de ejemplo vive en el día de la grabación; solo en local, no va a GitHub;
 *               con "agente" en el guion, el del repo, que es el que tiene la pantalla Agentes)
 *   HD_FPS      fotogramas por segundo (60)
 *   HD_ANCHO / HD_ALTO   viewport CSS (360×640 = 9:16 → 1080×1920 a escala 3)
 *   HD_ESCALA   deviceScaleFactor (3)
 *   HD_TEMA     dark | light (dark)
 *   (Sin variable, valen "vista" del clip y "vista" del guion: { ancho, alto, escala, tema, fps, movil }; movil:false para
 *    grabar la vista de escritorio.)
 *   HD_CODEC    x264 (H.264 CRF 8, 4:2:0: lo lee cualquier programa) | x264-444 (CRF 8, color sin submuestrear) | ffv1 (sin pérdida, .mkv)
 *   HD_HINTING  none para lanzar Chromium con --font-render-hinting=none
 * Sin límites de rendimiento (PC nuevo, 2026-12-10): ffmpeg usa todos los núcleos.
 * Salida: <clip>.mkv/.mp4 + <clip>.json ({ inicio, fin, marcas, leido, fps, fotogramas, segundosReales }).
 *
 * Pasos añadidos (opcionales, el formato viejo sigue valiendo):
 *   { "bajar": 1200, "ms": 2500 }   duración del desplazamiento (por defecto min(1400, 500 + px) ms, como antes)
 *   { "tocar": "…", "ms": 900 }     espera tras el toque (por defecto 700 ms)
 *   { "adjuntar": { "en": "input[type=file]…", "archivos": ["ruta", …], "n": 0 }, "ms": 1200 }   entrega archivos (o una
 *     carpeta, a un input webkitdirectory) al n-ésimo input de archivo, sin abrir el diálogo; rutas relativas al guion
 *
 * Agente (opcional, pantalla Desarrolladores > Agentes): "agente": { "niveles": { "invoices": 3, … }, "maximo": 500,
 * "pendiente": true } en el guion crea antes de grabar una clave de PRUEBA «Mi agente» con ese perfil (niveles por defecto
 * collections 2, expenses 2, invoices 3, taxes 2; sin máximo); "pendiente" deja un permiso por aprobar (saldo de caja).
 *
 * Cajas (opcional, 2026-12-10, estilo «anuncio»): "cajas": { "<nombre>": "<selector>" | ["<selector>", …] } en el clip.
 * Tras cada paso (salvo marca y leer) y al final se mide la caja de cada nombre (primer elemento visible de cada selector
 * de Playwright; con varios, la unión) y se guarda en el .json como "cajas": [{ t, c: { <nombre>: [x, y, ancho, alto] } }],
 * en píxeles de la grabación (caja CSS × escala) y con t = segundo del clip. Medir no cambia ningún fotograma.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

process.env.SHOTS_DATE = process.env.SHOTS_DATE || '2026-09-29';
const REPO = path.resolve(__dirname, '../../..');
// Un guion con "agente" graba la pantalla Agentes, que solo tiene la app del repo: usa su demo-account (sin SHOTS_DATE).
const conAgente = (() => { try { return !!JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).agente; } catch { return false; } })();
const DEMO = process.env.DEMO_ACCOUNT || path.join(REPO, conAgente ? 'backend/scripts/demo-account.js' : '.claude/worktrees/agent-ae24e263f5a0b5f13/backend/scripts/demo-account.js');
if (!fs.existsSync(DEMO)) throw new Error(`No está ${DEMO}: pon DEMO_ACCOUNT=<repo>/backend/scripts/demo-account.js (sin SHOTS_DATE)`);
const { prepareDemo, CHROME, wait, DB } = require(DEMO);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

// Vista de cada clip: la variable de entorno manda; si no, "vista" del clip y luego "vista" del guion de grabación
// ({ ancho, alto, escala, tema, fps, movil }); si no, 360×640 a escala 3, oscuro, 60 fps, móvil (como siempre).
let FPS, ANCHO, ALTO, ESCALA, TEMA, MOVIL, DT;
function ponVista(...vs) {
  const v = Object.assign({}, ...vs.filter(Boolean));
  const env = process.env;
  FPS = Number(env.HD_FPS) || v.fps || 60;
  ANCHO = Number(env.HD_ANCHO) || v.ancho || 360;
  ALTO = Number(env.HD_ALTO) || v.alto || 640;
  ESCALA = Number(env.HD_ESCALA) || v.escala || 3;
  TEMA = (env.HD_TEMA || v.tema) === 'light' ? 'light' : 'dark';
  MOVIL = v.movil ?? true;
  DT = 1000 / FPS;
}
ponVista();
const CODEC = process.env.HD_CODEC || 'x264';

const TAP_JS = `
  window.__nokfiTap = (x, y) => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:' + (x - 22) + 'px;top:' + (y - 22) + 'px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.9);box-shadow:0 0 0 6px rgba(59,130,246,.35);transform:scale(.6);opacity:1;transition:transform .45s ease-out,opacity .45s ease-out';
    document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'scale(1.25)'; d.style.opacity = '0'; });
    setTimeout(() => d.remove(), 600);
  };
  // Animaciones CSS al compás del reloj virtual: cada animación se pausa y se coloca en el instante t (ms).
  window.__hdSync = (t) => {
    for (const a of document.getAnimations()) {
      if (a.__hdIni === undefined) a.__hdIni = t - (a.currentTime || 0);
      a.pause();
      a.currentTime = Math.max(0, t - a.__hdIni);
    }
  };`;

const temperatura = () => Math.max(0, ...fs.readdirSync('/sys/class/thermal').map(z => { try { return +fs.readFileSync(`/sys/class/thermal/${z}/temp`, 'utf8') / 1000; } catch { return 0; } }));

const suave = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2); // ease-in-out cúbica

function abrirCodificador(destino) {
  const W = ANCHO * ESCALA, H = ALTO * ESCALA;
  const entrada = ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-'];
  const vf = `scale=${W}:${H}:flags=lanczos`;
  let sal;
  if (CODEC === 'ffv1') sal = ['-vf', `${vf},format=yuv444p`, '-c:v', 'ffv1', '-level', '3', '-g', '1'];
  else if (CODEC === 'x264-444') sal = ['-vf', `${vf},format=yuv444p`, '-c:v', 'libx264', '-crf', '8', '-preset', 'medium', '-tune', 'animation'];
  else sal = ['-vf', `${vf},format=yuv420p`, '-c:v', 'libx264', '-crf', '8', '-preset', 'medium', '-tune', 'animation', '-movflags', '+faststart'];
  const p = spawn('ffmpeg', [...entrada, ...sal, '-r', String(FPS), destino], { stdio: ['pipe', 'ignore', 'inherit'] });
  const fin = new Promise((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg salió con ${c}`)))));
  return { escribir: (buf) => new Promise((res) => (p.stdin.write(buf) ? res() : p.stdin.once('drain', res))), cerrar: async () => { p.stdin.end(); await fin; } };
}

async function grabarClip(browser, demo, clip, dir) {
  const ctx = await browser.newContext({
    viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: ESCALA, isMobile: MOVIL, hasTouch: MOVIL,
    locale: 'es-ES', timezoneId: 'Europe/Madrid'
  });
  await ctx.addInitScript(([tk, js, tema]) => {
    sessionStorage.setItem('nokfi_session_token', tk);
    localStorage.setItem('nokfi_theme', tema);
    localStorage.setItem('nokfi_lang', 'es');
    localStorage.setItem('nokfi.news.2026-10-invoicing', '1');
    // eslint-disable-next-line no-new-func
    new Function(js)();
  }, [demo.token, TAP_JS, TEMA]);
  const d = new Date(`${process.env.SHOTS_DATE}T00:00:00`); d.setHours(10, 30, 0, 0);
  await ctx.clock.install({ time: d });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const ext = CODEC === 'ffv1' ? 'mkv' : 'mp4';
  const destino = path.join(dir, `${clip.id}.${ext}`);
  const cod = abrirCodificador(destino);

  let n = 0;            // fotogramas escritos
  let grabando = false; // empieza al primer «ir»
  const marcas = {};
  const leido = {};
  const cajas = [];     // medidas de "cajas" del clip: [{ t, c: { nombre: [x, y, w, h] } }]
  const t0real = Date.now();
  let vt = 0;           // ms virtuales desde el primer fotograma

  /** Avanza un fotograma: reloj + animaciones CSS + captura. */
  async function fotograma() {
    await page.clock.runFor(DT);
    vt += DT;
    await page.evaluate((t) => window.__hdSync(t), vt);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    await cod.escribir(Buffer.from(data, 'base64'));
    n++;
  }
  const durante = async (ms, cada) => { const k = Math.max(1, Math.round(ms / DT)); for (let i = 0; i < k; i++) { if (cada) await cada((i + 1) / k); await fotograma(); } };

  async function toque(loc) {
    const b = await loc.boundingBox();
    if (!b) throw new Error(`sin caja: ${loc}`);
    return [b.x + b.width / 2, b.y + b.height / 2];
  }
  /** Lleva el elemento a la vista con desplazamiento suave si hace falta (sin las esperas de Playwright). */
  async function aLaVista(loc) {
    const b = await loc.boundingBox();
    if (!b) return;
    if (b.y >= 70 && b.y + b.height <= ALTO - 80) return;
    await desplazar(b.y - ALTO * 0.4, 600);
  }
  async function desplazar(px, ms, dentro) {
    const ini = await page.evaluate((dentro) => {
      const cands = dentro
        ? [...document.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 10 && e !== document.scrollingElement && e.tagName !== 'MAIN' && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0)
        : [document.scrollingElement, ...document.querySelectorAll('main, [data-scroll], .overflow-y-auto')];
      const el = cands.find(e => e && e.scrollHeight > e.clientHeight + 10) || document.scrollingElement;
      window.__hdScroll = el;
      return [el.scrollTop, el.scrollHeight - el.clientHeight];
    }, !!dentro).then(([y, max]) => {
      // Sin pasarse del final ni del principio: si no, la curva se corta a media velocidad (tirón al chocar).
      const real = Math.max(-y, Math.min(max - y, px));
      if (real !== px) console.log(`  (desplazamiento recortado de ${px} a ${Math.round(real)} px: la página no da más)`);
      px = real;
      return y;
    });
    await durante(ms ?? Math.min(1400, 500 + Math.abs(px)), (p) => page.evaluate(([y]) => { window.__hdScroll.scrollTop = y; }, [ini + px * suave(p)]));
  }

  async function medirCajas() {
    if (!clip.cajas || !grabando) return;
    const c = {};
    for (const [nombre, spec] of Object.entries(clip.cajas)) {
      let u = null;
      for (const sel of [].concat(spec)) {
        const b = await page.locator(sel).filter({ visible: true }).first().boundingBox({ timeout: 300 }).catch(() => null);
        if (!b) continue;
        u = u ? { x: Math.min(u.x, b.x), y: Math.min(u.y, b.y), r: Math.max(u.r, b.x + b.width), b: Math.max(u.b, b.y + b.height) }
          : { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height };
      }
      c[nombre] = u ? [u.x, u.y, u.r - u.x, u.b - u.y].map(v => Math.round(v * ESCALA)) : null;
      if (!u) console.log(`  (caja «${nombre}» sin elemento a los ${(n / FPS).toFixed(2)} s)`);
    }
    cajas.push({ t: +(n / FPS).toFixed(3), c });
  }

  for (const paso of clip.pasos) {
    if (paso.ir) {
      if (!grabando) {
        // Carga en tiempo «normal» (el reloj corre) y después se congela para grabar.
        await page.goto(`${demo.webUrl}${paso.ir}`, { waitUntil: 'networkidle' });
        await wait(900);
        const ahora = await page.evaluate(() => Date.now());
        await page.clock.pauseAt(ahora + 100);
        grabando = true;
        await fotograma();
      } else {
        await page.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, paso.ir);
        await durante(900);
      }
    } else if (paso.marca) {
      marcas[paso.marca] = +(n / FPS).toFixed(3);
    } else if (paso.esperar) {
      await durante(paso.esperar);
    } else if (paso.tocar) {
      const loc = page.locator(paso.tocar).filter({ visible: true }).first();
      await aLaVista(loc);
      const [x, y] = await toque(loc);
      await page.evaluate(([a, b]) => window.__nokfiTap(a, b), [x, y]);
      await durante(180);
      await page.mouse.click(x, y);
      await durante(paso.ms ?? 700);
    } else if (paso.escribir) {
      const loc = page.locator(paso.escribir.en).filter({ visible: true }).first();
      await aLaVista(loc);
      const [x, y] = await toque(loc);
      await page.evaluate(([a, b]) => window.__nokfiTap(a, b), [x, y]);
      await page.mouse.click(x, y);
      if (paso.escribir.limpiar) { await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await durante(250); }
      for (const ch of String(paso.escribir.texto)) { await page.keyboard.type(ch); await durante(110); }
      await durante(500);
    } else if (paso.elegir) {
      const loc = page.locator(paso.elegir.en).filter({ visible: true }).first();
      await aLaVista(loc);
      const [x, y] = await toque(loc);
      await page.evaluate(([a, b]) => window.__nokfiTap(a, b), [x, y]);
      await durante(350);
      await loc.selectOption(paso.elegir.valor, { force: true });
      await durante(700);
    } else if (paso.adjuntar) {
      const a = paso.adjuntar, base = path.dirname(path.resolve(process.argv[2]));
      await page.locator(a.en).nth(a.n || 0).setInputFiles(a.archivos.map(f => path.resolve(base, f)));
      await durante(paso.ms ?? 1200);
    } else if (paso.leer) {
      leido[paso.como || paso.leer] = (await page.locator(paso.leer).first().innerText()).replace(/\s+/g, ' ').slice(0, 900);
    } else if (paso.bajarDentro) {
      await desplazar(paso.bajarDentro, paso.ms, true);
    } else if (paso.bajar) {
      await desplazar(paso.bajar, paso.ms);
    } else if (paso.subir) {
      await desplazar(-paso.subir, paso.ms);
    }
    if (!paso.marca && !paso.leer) await medirCajas();
  }
  await durante(400);
  await medirCajas();
  await cod.cerrar();
  await ctx.close();
  const info = { inicio: 0, fin: +(n / FPS).toFixed(3), marcas, leido, fps: FPS, fotogramas: n,
    viewport: `${ANCHO}x${ALTO}@${ESCALA}`, movil: MOVIL, tema: TEMA, codec: CODEC, segundosReales: +((Date.now() - t0real) / 1000).toFixed(1),
    ...(clip.cajas ? { cajas } : {}) };
  fs.writeFileSync(path.join(dir, `${clip.id}.json`), JSON.stringify(info, null, 2));
  return info;
}

/** Petición a la API de la réplica local (por el proxy del servidor web de la demo), con la sesión de la cuenta de ejemplo. */
function llamar(demo, method, ruta, body, token = demo.token) {
  const http = require('http');
  const u = new URL(ruta, demo.webUrl), data = body ? JSON.stringify(body) : null;
  return new Promise((resolve, reject) => {
    const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: {
      'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Origin: demo.webUrl,
      ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}), ...(method === 'POST' ? { 'Idempotency-Key': `video-${Date.now()}-${Math.random()}` } : {})
    } }, (res) => { let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => { let j; try { j = JSON.parse(b); } catch { j = b; } resolve({ status: res.statusCode, data: j }); }); });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

/** "agente" del guion: clave de PRUEBA con perfil de agente (y, con "pendiente", un permiso por aprobar). */
async function creaAgente(demo, ag) {
  const { createApiKey } = require(path.join(path.dirname(DEMO), '../db/apikeys'));
  const k = createApiKey(demo.licId, 'Mi agente', { mode: 'test' });
  const levels = ag.niveles || { collections: 2, expenses: 2, invoices: 3, taxes: 2 };
  const r = await llamar(demo, 'PUT', `/api/dev/agents/keys/${k.id}`, { name: 'Mi agente', levels, max_amount: ag.maximo ?? null });
  if (r.status >= 300) throw new Error(`agente: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
  if (ag.pendiente) {
    const p = await llamar(demo, 'POST', '/api/v1/agent/set_cash_balance', { balance: 6200 }, k.key);
    console.log('agente: permiso pendiente', p.status, p.data?.error || p.data?.status || '');
  }
}

async function main() {
  const guionPath = process.argv[2];
  if (!guionPath) throw new Error('Uso: node fabrica/grabar/grabar-clips-hd.js biblioteca/grabaciones/<biblio>/grabacion.json [clip]');
  const guion = JSON.parse(fs.readFileSync(guionPath, 'utf8'));
  const dir = path.resolve(process.env.HD_SALIDA || path.dirname(path.resolve(guionPath)));
  fs.mkdirSync(dir, { recursive: true });
  const solo = process.argv[3];
  const demo = await prepareDemo();
  if (guion.agente) await creaAgente(demo, guion.agente);
  // «preparar» (opcional, 2026-12-06): llamadas a la API de la réplica local antes de grabar (p. ej. emitir una factura de
  // ejemplo). Cada paso: { metodo, ruta, cuerpo, guarda }; lo guardado se usa en las rutas de los clips como {nombre.campo}.
  const guardado = {};
  for (const paso of guion.preparar || []) {
    const r = await llamar(demo, paso.metodo || 'POST', paso.ruta, paso.cuerpo);
    if (r.status >= 300) throw new Error(`preparar ${paso.ruta}: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
    if (paso.guarda) guardado[paso.guarda] = r.data;
  }
  const sustituye = (s) => String(s).replace(/\{(\w+)\.(\w+)\}/g, (m, a, b) => guardado[a]?.[b] ?? m);
  for (const clip of guion.clips) for (const paso of clip.pasos) if (paso.ir) paso.ir = sustituye(paso.ir);
  const browser = await chromium.launch({ executablePath: CHROME, args: process.env.HD_HINTING === 'none' ? ['--font-render-hinting=none'] : [] });
  for (const clip of guion.clips) {
    if (solo && clip.id !== solo) continue;
    try {
      ponVista(guion.vista, clip.vista);
      const info = await grabarClip(browser, demo, clip, dir);
      console.log('✓ clip', clip.id, `${info.fin} s, ${info.fotogramas} fotogramas en ${info.segundosReales} s reales`);
    } catch (e) { console.log('✗ clip', clip.id, String(e.message || e).split('\n')[0]); }
  }
  await browser.close();
  demo.close();
  process.exit(0);
}

main().catch((e) => { console.error(e); try { fs.unlinkSync(DB); } catch { /* nada */ } process.exit(1); });
