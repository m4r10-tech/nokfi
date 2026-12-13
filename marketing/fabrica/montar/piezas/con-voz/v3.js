// Piezas de V1 «El viaje del dato» y V2 «Dos torres» (2026-12-05). Se cargan detrás de piezas/con-voz/v2.js con "piezas": "v3".
// Ninguna sustituye a una pieza anterior: todas son tipos nuevos (rejilla3d, viaje, nucleo, franja, torre).
const MONO = "'DejaVu Sans Mono', monospace";
const hashV = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const evDe = (e, t, f) => (e.pasos || []).filter(p => t >= p.en && f(p));

// ── Núcleo del agente (sin cara): anillos que giran, como el orbe del A1. Devuelve HTML centrado en (cx, cy). ──
function orbeV(cx, cy, r, t, pulso = 0) {
  let s = `<div class="cuerpo" style="position:absolute;left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;transform-style:preserve-3d">`;
  [[1, 0, 70, 14], [.82, 60, -110, 6], [.64, -50, 150, 10]].forEach(([k, rx, vel, dash], i) => {
    s += `<svg width="${2 * r}" height="${2 * r}" style="position:absolute;left:0;top:0;transform:rotateX(${rx + 55}deg) rotateZ(${t * vel}deg) scale(${k})"><circle cx="${r}" cy="${r}" r="${r - 6}" fill="none" stroke="rgba(140,197,255,${.6 + .35 * pulso})" stroke-width="${i ? 4 : 6}" stroke-dasharray="${dash} ${dash * 1.6}"/></svg>`;
  });
  const rc = r * .38 * (1 + .1 * pulso + .04 * Math.sin(t * 3));
  s += `<div style="position:absolute;left:${r - rc * 2.4}px;top:${r - rc * 2.4}px;width:${rc * 4.8}px;height:${rc * 4.8}px;border-radius:50%;background:radial-gradient(circle,rgba(76,155,255,${.5 + .3 * pulso}) 0%,rgba(47,127,224,.22) 30%,rgba(3,6,13,0) 62%)"></div>`;
  s += `<div style="position:absolute;left:${r - rc}px;top:${r - rc}px;width:${2 * rc}px;height:${2 * rc}px;border-radius:50%;background:radial-gradient(circle at 40% 36%,#FFFFFF,#9CC8FF 22%,#2F7FE0 60%,#1456A2 100%)"></div>`;
  return s + '</div>';
}
PINTA.nucleo = function (e, d, t) {   // { x, y, r, pulsos: [anclas] }
  const m = muelle((t - e.ini) / .6), r = e.r || 90, ult = (e.pasos || []).filter(p => t >= p.en).at(-1), pul = ult ? Math.exp(-(t - ult.en) * 5) : 0;
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;${est(e, t)}`;
  d.innerHTML = `<div style="position:absolute;left:0;top:0;transform-origin:${e.x}px ${e.y}px;transform:scale(${.3 + .7 * m})">${orbeV(e.x, e.y + Math.sin(t * 2) * 6, r, t, pul)}</div>`;
};

// ── Fondo marino con suelo en perspectiva que avanza y techo tenue (como el del A1, sin halo que tape textos) ──
// { vel, horizonte, sigue: id de un «viaje» (el suelo avanza con su cámara) }
PINTA.rejilla3d = function (e, d, t) {
  if (!d._cv) { d.innerHTML = '<canvas width="1080" height="1920" style="position:absolute;inset:0"></canvas><div style="position:absolute;inset:0;background:url(RECURSOS/texturas/grano.png) 0 0/1080px 1920px"></div>'; d._cv = d.firstChild.getContext('2d'); }
  d.style.cssText += ';left:0;top:0;width:1080px;height:1920px';
  const g = d._cv, W = 1080, H = 1920, hz = e.horizonte ?? 1240;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#081427'); bg.addColorStop(.55, '#0F2549'); bg.addColorStop(1, '#0B1A33');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const halo = g.createRadialGradient(540, hz, 10, 540, hz, 760); halo.addColorStop(0, 'rgba(47,127,224,.28)'); halo.addColorStop(1, 'rgba(8,20,39,0)');
  g.fillStyle = halo; g.fillRect(0, hz - 760, W, 1520);
  let avance = t * (e.vel ?? .35);
  const otro = e.sigue && D.els.find(x => x.id === e.sigue);
  if (otro) avance += vjCam(otro, t).cy / 700;
  const fase = ((avance % 1) + 1) % 1;
  g.lineWidth = 2;
  for (let i = -14; i <= 14; i++) { g.strokeStyle = `rgba(110,175,255,${.26 * (1 - Math.abs(i) / 16)})`; g.beginPath(); g.moveTo(540 + i * 12, hz); g.lineTo(540 + i * 230, H + 200); g.stroke(); }
  for (let k = 0; k < 14; k++) { const z = (k + 1 - fase) / 14, y = hz + (H + 200 - hz) * Math.pow(1 - z, 2.4); g.strokeStyle = `rgba(110,175,255,${.3 * (1 - z)})`; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (let k = 0; k < 9; k++) { const z = (k + 1 - fase) / 9, y = (hz - 420) - (hz - 420) * Math.pow(1 - z, 2.4); g.strokeStyle = `rgba(110,175,255,${.06 * (1 - z)})`; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (let i = 0; i < 60; i++) { const sp = 30 + hashV(i) * 90, x = hashV(i + 99) * W, y = H - ((t * sp + hashV(i + 7) * H) % H); g.fillStyle = `rgba(160,200,255,${.15 + .35 * hashV(i + 5)})`; g.beginPath(); g.arc(x, y, 1 + hashV(i + 3) * 2.2, 0, 7); g.fill(); }
};

// ════════ V1 · El viaje del dato ════════
// Un mundo grande (coordenadas propias) que se ve por una ventana de y 600-1500; la cámara lo recorre.
// pasos (todos con «en», ancla): { cam: [x, y, zoom], dur } · { sigue: nº de paquete, z, dx, dy, dur } · { ruta: 1 }
//   { paq: i, nace: parada } · { paq: i, s: parada | número 0-1, dur } · { paq: i, txt: [líneas] } · { paq: i, forma: 'punto' | 'tarjeta' }
//   { paq: i, con: texto } (acompañante: la clave) · { paq: i, muere: 1 } · { panel: 1 } · { huella: 1 } · { coincide: 1 }
//   { abre: 1 } · { cierra: 1 } · { bloque: 1 } · { despieza: 1 } · { enciende: 0-2 } · { apaga: 1 } · { oscurece: valor } · { muro: 1 }
//   { choca: 1 } · { veredicto: 1 } · { tique: 1 } · { general: 1 } · cualquier paso puede llevar «son».
const VJ = {
  ventana: [600, 1500], centro: 1050,
  paradas: [['nucleo', 540, 1000], ['sale', 540, 1290], ['', 470, 1480], ['puerta', 360, 1720], ['dentro', 360, 2100], ['tras', 360, 2460],
    ['', 470, 2640], ['capas', 540, 2790], ['capa1', 540, 2950], ['capa2', 540, 3200], ['capa3', 540, 3450], ['fin', 540, 3640]],
  puerta: { x: 360, y: 2100, w: 330, h: 430 }, panel: { x: 600, y: 1890, w: 430 }, capas: { x: 540, y: 3200, sep: 250, a: 210, b: 92, h: 26 },
  tiques: { x: 1420, y: 3200 },
};
(function () {   // ruta suavizada (Catmull-Rom) con su longitud acumulada
  const P = VJ.paradas.map(p => [p[1], p[2]]), pts = [], idx = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    idx.push(pts.length);
    for (let k = 0; k < 24; k++) { const u = k / 24, u2 = u * u, u3 = u2 * u; pts.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3))); }
  }
  idx.push(pts.length); pts.push(P.at(-1));
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  VJ.pts = pts; VJ.L = L; VJ.total = L.at(-1);
  VJ.s = {}; VJ.paradas.forEach((p, i) => { if (p[0]) VJ.s[p[0]] = L[idx[i]] / VJ.total; });
  VJ.d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
})();
// parada: nombre, número 0-1 o «a>b:k» (el punto k entre dos paradas)
const vjS = (s) => { if (typeof s !== 'string') return s; const m = s.match(/^(\w+)>(\w+):([\d.]+)$/); return m ? lerp(VJ.s[m[1]], VJ.s[m[2]], +m[3]) : VJ.s[s]; };
function vjPos(s) {
  const L = clamp(s) * VJ.total; let lo = 0, hi = VJ.L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (VJ.L[m] <= L) lo = m; else hi = m; }
  const k = (L - VJ.L[lo]) / ((VJ.L[hi] - VJ.L[lo]) || 1);
  return [lerp(VJ.pts[lo][0], VJ.pts[hi][0], k), lerp(VJ.pts[lo][1], VJ.pts[hi][1], k)];
}
function vjPaq(e, t, i) {   // estado de un paquete en t
  const ev = (e.pasos || []).filter(p => p.paq === i), nace = ev.find(p => p.nace != null);
  if (!nace || t < nace.en) return null;
  const muere = ev.find(p => p.muere); if (muere && t >= muere.en + .3) return null;
  let s = vjS(nace.desde ?? 'nucleo');
  const movs = [{ en: nace.en, s: nace.nace, dur: nace.dur ?? .8 }, ...ev.filter(p => p.s != null)];
  for (const m of movs) if (t >= m.en) s = lerp(s, vjS(m.s), ease((t - m.en) / (m.dur ?? 1)));
  const txt = ev.filter(p => p.txt && t >= p.en).at(-1)?.txt || nace.txt || [];
  const fx = ev.filter(p => p.forma && t >= p.en).at(-1), punto = fx ? (fx.forma === 'punto' ? out((t - fx.en) / .3) : 1 - out((t - fx.en) / .3)) : 0;
  const sin = ev.find(p => p.sinClave && t >= p.en), con = sin ? null : ev.find(p => p.con && t >= p.en);
  return { s, txt, punto, con, nace: out((t - nace.en) / .45), muere: muere ? clamp((t - muere.en) / .3) : 0, txtEn: ev.filter(p => p.txt && t >= p.en).at(-1)?.en };
}
function vjCam(e, t, hasta) {   // cámara: lista de pasos cam/sigue; cada uno se mezcla con el anterior
  const cams = (e.pasos || []).filter(p => (p.cam || p.sigue != null) && t >= p.en);
  const n = hasta ?? cams.length; if (!n) return { cx: 540, cy: 1050, z: 1 };
  const c = cams[n - 1], prev = vjCam(e, t, n - 1), k = ease((t - c.en) / (c.dur ?? 1));
  let obj;
  if (c.cam) obj = { cx: c.cam[0], cy: c.cam[1], z: c.cam[2] ?? 1 };
  else { const P = vjPaq(e, t, c.sigue), [x, y] = P ? vjPos(P.s) : [prev.cx, prev.cy]; obj = { cx: c.fijaX ?? x + (c.dx || 0), cy: y + (c.dy || 0), z: c.z ?? prev.z }; }
  return { cx: lerp(prev.cx, obj.cx, k), cy: lerp(prev.cy, obj.cy, k), z: Math.exp(lerp(Math.log(prev.z), Math.log(obj.z), k)) };
}
const GLIF = '0123456789abcdef';
function vjMezcla(de, a, k, semilla) {   // «descifrado» letra a letra de «de» a «a»
  const n = Math.round(lerp(de.length, a.length, clamp(k * 1.4)));
  let s = '';
  for (let i = 0; i < n; i++) { const fija = k >= (i + 1) / (a.length + 2); s += fija ? (a[i] ?? '') : GLIF[Math.floor(hashV(i * 7 + semilla) * 16)]; }
  return s;
}
function vjPlaca(cx, cy, C, luz, glifo, op) {   // placa de cristal en perspectiva (cara de arriba y dos caras de canto)
  const { a, b, h } = C, top = `M${cx - a} ${cy} L${cx} ${cy - b} L${cx + a} ${cy} L${cx} ${cy + b} Z`;
  const izq = `M${cx - a} ${cy} L${cx} ${cy + b} L${cx} ${cy + b + h} L${cx - a} ${cy + h} Z`, der = `M${cx} ${cy + b} L${cx + a} ${cy} L${cx + a} ${cy + h} L${cx} ${cy + b + h} Z`;
  const L = 100, iso = `matrix(${a / L} ${b / L} ${-a / L} ${b / L} ${cx} ${cy - b})`;
  return `<g opacity="${op}" style="filter:drop-shadow(0 0 ${8 + 34 * luz}px rgba(76,155,255,${.35 + .55 * luz}))">
    <path d="${izq}" fill="rgba(20,86,162,${.75 + .2 * luz})" stroke="#8CC5FF" stroke-width="2"/><path d="${der}" fill="rgba(11,26,51,${.85})" stroke="#8CC5FF" stroke-width="2"/>
    <path d="${top}" fill="url(#vjCristal)" stroke="${luz > .5 ? '#FFFFFF' : '#CFE3FF'}" stroke-width="${3 + 2 * luz}"/>
    <path d="${top}" fill="rgba(140,197,255,${.45 * luz})"/>
    <g transform="${iso}">${glifo}</g></g>`;
}
const VJ_GLIFOS = [   // dibujados sobre el plano de la placa (cuadrado 100 × 100)
  `<circle cx="34" cy="50" r="13" fill="none" stroke="#fff" stroke-width="5"/><path d="M47 50 H76 M66 50 V60 M74 50 V58" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  `<path d="M28 36 H72 M28 62 H72 M28 76 H72" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="24" r="5" fill="#fff"/><circle cx="50" cy="48" r="5" fill="#fff"/>`,
  `<path d="M28 52 L44 68 L74 34" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
];
PINTA.viaje = function (e, d, t) {
  window.CAMV = window.CAMV || {};
  const cam = vjCam(e, t); window.CAMV[e.id] = cam;
  const P = (f) => evDe(e, t, f), ult = (f) => P(f).at(-1), k1 = (p, dur = .5) => p ? out((t - p.en) / dur) : 0;
  const gen = ult(p => p.general);
  if (!d._ok) { d._ok = 1; d.innerHTML = `<div class="vjm" style="position:absolute;left:0;top:0;width:10px;height:10px;transform-origin:0 0"></div>`; }
  const osc = ult(p => p.oscurece != null), oscAnt = osc ? (P(p => p.oscurece != null).at(-2)?.oscurece ?? 1) : 1, oscVal = osc ? lerp(oscAnt, osc.oscurece, k1(osc, .35)) : 1;
  const txtOp = (1 - clamp((.62 - cam.z) / .12)) * clamp((oscVal - .3) / .4);   // los textos del mundo no se ven de lejos ni con el mundo apagado
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;${est(e, t)};-webkit-mask-image:linear-gradient(transparent ${VJ.ventana[0] - 10}px,#000 ${VJ.ventana[0] + 40}px,#000 ${VJ.ventana[1] - 40}px,transparent ${VJ.ventana[1] + 10}px)`;
  const m = d.firstChild;
  m.style.transform = `translate(${540 - cam.cx * cam.z}px,${VJ.centro - cam.cy * cam.z}px) scale(${cam.z})`;
  m.style.opacity = oscVal;
  let svg = '', html = '';
  // Ruta: línea punteada que se dibuja y avanza
  const ru = ult(p => p.ruta), kr = ru ? clamp((t - ru.en) / (ru.dur ?? 1.2)) : 0;
  if (kr > 0) svg += `<path d="${VJ.d}" fill="none" stroke="rgba(110,175,255,.18)" stroke-width="22" stroke-linecap="round" pathLength="1" stroke-dasharray="${kr} 1"/><path d="${VJ.d}" fill="none" stroke="#8CC5FF" stroke-width="7" stroke-linecap="round" stroke-dasharray="4 26" stroke-dashoffset="${-t * 60}" opacity="${kr}"/>`;
  // Núcleo
  const nac = (e.pasos || []).filter(p => p.nace != null && t >= p.en).at(-1), pul = nac ? Math.exp(-(t - nac.en) * 4) : 0;
  html += orbeV(540, 1000 + Math.sin(t * 2) * 6, 150, t, pul);
  // Puerta y panel de huellas
  const Pu = VJ.puerta, ab = ult(p => p.abre || p.cierra), kab = ab ? (ab.abre ? ease((t - ab.en) / .5) : 1 - ease((t - ab.en) / .5)) : 0;
  const hoja = (lado) => `<div style="position:absolute;top:0;${lado}:0;width:${Pu.w / 2}px;height:${Pu.h}px;transform:translateX(${(lado === 'left' ? -1 : 1) * kab * (Pu.w / 2 - 14)}px);background:linear-gradient(${lado === 'left' ? 90 : 270}deg,#1B3F77,#2F5F9F 70%,#4C7FC0);border:4px solid #0B1A33;box-shadow:inset 0 0 0 3px rgba(207,227,255,.35)">${[0, 1, 2, 3].map(j => `<i style="position:absolute;${lado === 'left' ? 'right' : 'left'}:14px;top:${40 + j * 110}px;width:12px;height:12px;border-radius:50%;background:#CFE3FF;opacity:.7"></i>`).join('')}</div>`;
  const candado = `<svg width="90" height="110" viewBox="0 0 90 110" style="position:absolute;left:${Pu.w / 2 - 45}px;top:${Pu.h / 2 - 60}px;opacity:${1 - kab}"><path d="M22 52 V34 a23 23 0 0 1 46 0 V${52 - 14 * clamp(kab * 3)}" fill="none" stroke="#CFE3FF" stroke-width="10" transform="translate(0 ${-14 * clamp(kab * 3)})"/><rect x="10" y="50" width="70" height="56" rx="12" fill="#8CC5FF" stroke="#0B1A33" stroke-width="5"/><circle cx="45" cy="74" r="8" fill="#0B1A33"/><path d="M45 78 V92" stroke="#0B1A33" stroke-width="7" stroke-linecap="round"/></svg>`;
  html += `<div class="cuerpo" style="position:absolute;left:${Pu.x - Pu.w / 2 - 26}px;top:${Pu.y - Pu.h / 2 - 26}px;width:${Pu.w + 52}px;height:${Pu.h + 40}px;border-radius:26px 26px 0 0;background:linear-gradient(#22406E,#0B1A33);border:4px solid #8CC5FF;box-shadow:0 0 50px rgba(76,155,255,.35)"><div style="position:absolute;left:22px;top:22px;width:${Pu.w}px;height:${Pu.h}px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#EAF2FF,#8CC5FF 45%,#2F7FE0)">${hoja('left')}${hoja('right')}${candado}</div></div>`;
  const pa = ult(p => p.panel), co = ult(p => p.coincide), Pn = VJ.panel;
  if (pa) {
    const kp = muelle((t - pa.en) / .5), kc = co ? out((t - co.en) / .3) : 0;
    const filas = ['a71c…09bd', '3f9a…c71e', 'e02f…5a38', '7b4d…e916'];
    html += `<div class="cuerpo" style="position:absolute;left:${Pn.x}px;top:${Pn.y}px;width:${Pn.w}px;padding:26px 28px;border-radius:30px;background:linear-gradient(#173561,#0B1A33);border:4px solid #4C7FC0;box-shadow:0 24px 60px rgba(3,8,20,.55);opacity:${clamp(kp * 2)};transform:translateX(${(1 - kp) * 300}px)">
      <div style="font:800 40px J;color:#fff;opacity:${txtOp}">Huellas guardadas</div><div style="font:600 28px J;color:#8CC5FF;margin:4px 0 16px;opacity:${txtOp}">de ejemplo</div>
      ${filas.map((f, j) => `<div style="font:700 38px ${MONO};padding:10px 16px;margin-top:10px;border-radius:14px;color:${j === 1 && kc ? '#fff' : '#C9D3E0'};background:${j === 1 && kc ? `rgba(47,127,224,${kc})` : 'rgba(255,255,255,.06)'};box-shadow:${j === 1 && kc ? `0 0 ${30 * kc}px #4C9BFF` : 'none'};opacity:${txtOp}">${f}</div>`).join('')}</div>`;
  }
  // Nokfi despiezado en tres capas
  const bl = ult(p => p.bloque), C = VJ.capas;
  if (bl) {
    const kb = muelle((t - bl.en) / .55), dz = ult(p => p.despieza), kd = dz ? muelle((t - dz.en) / .8) : 0;
    const sep = lerp(C.h + 12, C.sep, kd), luzEv = P(p => p.enciende != null), apaga = ult(p => p.apaga);
    const mu = ult(p => p.muro), vd = ult(p => p.veredicto), at = ult(p => p.atenua != null), ka = at ? (at.atenua ? out((t - at.en) / .4) : 1 - out((t - at.en) / .4)) : 0;
    let placas = '';
    for (let j = 2; j >= 0; j--) {
      const cy = C.y + (j - 1) * sep, en = luzEv.filter(p => p.enciende === j).at(-1);
      let luz = en && (!apaga || apaga.en < en.en) ? Math.max(.55, Math.exp(-(t - en.en) * 2.5)) : 0;
      const op = j === 2 && vd && !gen ? 1 - out((t - vd.en) / .3) * .85 : 1;
      placas += vjPlaca(C.x, cy - (1 - kb) * 160, C, luz, VJ_GLIFOS[j], op * clamp(kb * 2) * (1 - .6 * ka));
    }
    // logo del bloque (antes de despiezar)
    if (kd < 1) placas += `<g opacity="${(1 - clamp(kd * 2.5)) * clamp(kb * 2)}" transform="matrix(${C.a / 100} ${C.b / 100} ${-C.a / 100} ${C.b / 100} ${C.x} ${C.y - sep - C.b - (1 - kb) * 160})"><rect x="22" y="22" width="56" height="56" rx="14" fill="#1456A2"/><svg x="27" y="27" width="46" height="46" viewBox="-3 8 60 60"><g transform="translate(0,64) scale(0.085,-0.085)" fill="#fff"><path d="M482 542 c-39 -31 -71 -60 -72 -64 0 -5 14 -8 30 -8 18 0 30 -5 29 -12 0 -7 -26 -87 -57 -178 -48 -137 -60 -165 -78 -168 -11 -2 -27 4 -34 13 -11 13 -8 32 19 118 17 56 31 118 31 137 -1 58 -48 100 -113 100 -65 0 -80 -23 -149 -231 -61 -183 -62 -191 -44 -204 37 -27 52 -3 113 182 59 177 59 178 89 178 41 0 42 -29 4 -139 -40 -120 -39 -149 5 -193 33 -33 39 -35 82 -30 34 4 54 12 69 30 12 14 47 102 79 196 31 94 60 171 64 171 3 0 17 -7 29 -16 12 -8 22 -11 22 -5 0 13 -38 173 -43 177 -2 2 -35 -22 -75 -54z"/></g></svg></g>`;
    // muro sobre la capa del medio
    if (mu) {
      const km = muelle((t - mu.en) / .45), y0 = C.y - 60, hh = 70 * km;
      placas += `<g style="filter:drop-shadow(0 0 22px rgba(76,155,255,.55))"><path d="M${C.x - 230} ${y0 - hh} L${C.x - 190} ${y0 - hh - 26} L${C.x + 270} ${y0 - hh - 26} L${C.x + 230} ${y0 - hh} Z" fill="#2F5F9F" stroke="#8CC5FF" stroke-width="3"/><rect x="${C.x - 230}" y="${y0 - hh}" width="460" height="${hh}" fill="#0E2347" stroke="#8CC5FF" stroke-width="3"/>${[0, 1, 2, 3].map(j => `<path d="M${C.x - 230 + 115 * j + 57} ${y0 - hh} V${y0}" stroke="rgba(140,197,255,.35)" stroke-width="3"/>`).join('')}</g>`;
    }
    svg += placas;
    // etiquetas, alternas a izquierda y derecha, con flecha
    const etq = e.etiquetas || [];
    etq.forEach((txt, j) => {
      const ap = P(p => p.despieza)[0]; if (!ap) return;
      const ke = out((t - ap.en - .35 - j * .25) / .4); if (ke <= 0) return;
      const izq = j % 2 === 0, cy = C.y + (j - 1) * sep, x0 = izq ? C.x - C.a - 24 : C.x + C.a + 24, xl = izq ? 40 : 1040;
      const op = (j === 2 && vd ? 1 - out((t - vd.en) / .3) : 1) * ke * (1 - ka);
      svg += `<path d="M${x0} ${cy + 10} L${izq ? x0 - 40 : x0 + 40} ${cy + 10}" stroke="#8CC5FF" stroke-width="5" stroke-linecap="round" opacity="${op}"/><circle cx="${x0}" cy="${cy + 10}" r="8" fill="#8CC5FF" opacity="${op}"/>`;
      html += `<div style="position:absolute;${izq ? `left:${xl}px` : `left:${x0 + 52}px`};width:${izq ? x0 - 52 - xl : xl - x0 - 52}px;top:${cy + 10 - 50}px;height:100px;display:flex;align-items:center;justify-content:${izq ? 'flex-end' : 'flex-start'};text-align:${izq ? 'right' : 'left'};font:800 36px/1.08 J;color:#fff;opacity:${op * txtOp};transform:translateX(${(1 - ke) * (izq ? -40 : 40)}px)">${txt.replace('\n', '<br>')}</div>`;
    });
    if (vd && !gen) {
      const kv = muelle((t - vd.en) / .5);
      html += `<div class="cuerpo" style="position:absolute;left:${C.x - 450}px;top:${C.y + C.sep - 40}px;width:900px;padding:24px 34px;border-radius:30px;background:linear-gradient(#173561,#0B1A33);border:5px solid #8CC5FF;box-shadow:0 0 50px rgba(76,155,255,.5);opacity:${clamp(kv * 2) * (1 - ka)};transform:scale(${.6 + .4 * kv})"><div style="font:700 38px ${MONO};color:#8CC5FF;opacity:${txtOp}">"verdict": "block"</div><div style="font:800 50px/1.1 J;color:#fff;margin-top:10px;opacity:${txtOp}">Esta factura ya consta como pagada.</div></div>`;
    }
  }
  // Comprobantes firmados
  const tq = ult(p => p.tique), T = VJ.tiques;
  const colum = ult(p => p.atenua != null)?.atenua || P(p => p.atenua).length;
  if (tq || gen || colum) {
    const kt = tq ? out((t - tq.en) / .7) : 1;
    const papelT = (x, y, txt, op, gira) => `<div class="cuerpo" style="position:absolute;left:${x - 330}px;top:${y - 190}px;width:660px;height:380px;opacity:${op};transform:rotate(${gira}deg)"><svg width="660" height="380" style="position:absolute;inset:0;overflow:visible;filter:drop-shadow(0 18px 24px rgba(3,8,20,.5))"><path d="M0 0 H660 V352 ${[...Array(15)].map((_, i) => `L${660 - (i + .5) * 44} 380 L${660 - (i + 1) * 44} 352`).join(' ')} Z" fill="#F4F8FD" stroke="#0B1A33" stroke-width="4"/></svg>${txt}</div>`;
    html += papelT(T.x + 26, T.y + 70, '', 1, 3) + papelT(T.x - 10, T.y + 36, '', 1, -2);
    const x = lerp(C.x + 200, T.x, kt), y = lerp(C.y, T.y, kt) - Math.sin(kt * Math.PI) * 200, cont = `<div style="position:absolute;left:34px;top:26px;right:30px;font:700 38px/1.42 ${MONO};color:#0B1A33;opacity:${txtOp}"><div style="font:800 40px J;color:#1456A2;letter-spacing:2px">COMPROBANTE</div><div>check_action → block</div><div>already_paid · A-3</div><div style="color:#1456A2">firmado · Ed25519</div></div>`;
    html += papelT(x, y, cont, clamp(kt * 3), lerp(-14, 0, kt));
  }
  // Paquetes
  for (let i = 0; i < 4; i++) {
    const Q = vjPaq(e, t, i); if (!Q) continue;
    const [x, y] = vjPos(Q.s), sc = (.3 + .7 * Q.nace) * (1 - Q.muere);
    const prev = vjPaq(e, t - .08, i), [x0, y0] = prev ? vjPos(prev.s) : [x, y], vel = Math.hypot(x - x0, y - y0);
    if (vel > 4) svg += `<path d="M${x0} ${y0} L${x} ${y}" stroke="#CFE3FF" stroke-width="${18 * sc}" stroke-linecap="round" opacity=".35"/>`;
    const hu = P(p => p.huella)[0], kh = hu ? clamp((t - hu.en) / (hu.dur ?? .7)) : 0, kc = co ? out((t - co.en) / .3) : 0;
    let llave = '';
    if (Q.con) {
      const kk = out((t - Q.con.en) / .4), tx = kh > 0 ? vjMezcla(Q.con.con, Q.con.destino || '3f9a…c71e', kh, Math.floor(t * 20)) : Q.con.con;
      llave = `<div style="margin-top:${12 * kk}px;padding:${8 * kk}px 16px;border-radius:12px;border:3px dashed ${kh >= 1 ? '#8CC5FF' : 'rgba(207,227,255,.6)'};font:700 ${36 * kk}px ${MONO};color:${kh >= 1 ? '#fff' : '#8CC5FF'};background:${kc ? `rgba(47,127,224,${kc})` : 'transparent'};opacity:${kk};white-space:pre">${tx}</div>`;
    }
    const cambio = Q.txtEn ? out((t - Q.txtEn) / .3) : 1;
    const tarjeta = `<div class="cuerpo" style="position:absolute;left:0;top:0;transform:translate(-50%,-50%) scale(${sc * (1 - Q.punto)});padding:18px 28px;border-radius:24px;background:rgba(8,20,39,.94);border:4px solid #8CC5FF;box-shadow:0 0 ${36 + 20 * Math.sin(t * 6)}px rgba(76,155,255,.75);text-align:center;opacity:${1 - Q.punto};white-space:nowrap">${Q.txt.map((l, j) => `<div style="font:${j ? 700 : 800} ${j ? 36 : 40}px ${MONO};color:${j ? '#fff' : '#8CC5FF'};opacity:${txtOp * cambio}">${l}</div>`).join('')}${llave}</div>`;
    const punto = Q.punto > 0 ? `<div style="position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;background:radial-gradient(circle,#fff,#8CC5FF 40%,rgba(47,127,224,0) 72%);transform:scale(${Q.punto * (1.4 + .2 * Math.sin(t * 9))})"></div>` : '';
    const ch = P(p => p.choca && p.paq === i).at(-1), tem = ch ? Math.sin((t - ch.en) * 60) * 16 * Math.exp(-(t - ch.en) * 7) : 0;
    html += `<div style="position:absolute;left:${x + tem}px;top:${y}px;z-index:5">${punto}${tarjeta}</div>`;
    if (ch && t - ch.en < .6) { const q = (t - ch.en) / .6; for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283; svg += `<path d="M${x + Math.cos(a) * (40 + 140 * q)} ${y + Math.sin(a) * (40 + 140 * q)} l${Math.cos(a) * 40} ${Math.sin(a) * 40}" stroke="#CFE3FF" stroke-width="8" stroke-linecap="round" opacity="${1 - q}"/>`; } }
  }
  // Vista general: paquetes de luz que van y vienen por la ruta
  if (gen) {
    const kg = out((t - gen.en) / .6);
    for (let j = 0; j < 5; j++) { const ida = j % 2 === 0, u = ((t - gen.en) * .28 + j / 5 + (ida ? 0 : .1)) % 1, [x, y] = vjPos(ida ? u : 1 - u); svg += `<circle cx="${x}" cy="${y}" r="${40}" fill="#fff" opacity="${kg}" style="filter:drop-shadow(0 0 30px #4C9BFF)"/>`; }
    svg += `<path d="${VJ.d}" fill="none" stroke="#8CC5FF" stroke-width="16" stroke-linecap="round" opacity="${.5 * kg}"/>`;
  }
  // Línea que une la clave con su huella guardada
  if (co && txtOp > 0) {
    const Q = vjPaq(e, t, 0);
    if (Q && Math.abs(Q.s - VJ.s.puerta) < .002) { const [x, y] = vjPos(Q.s), kc = out((t - co.en) / .35); svg += `<path d="M${x + 190} ${y + 70} C${x + 260} ${y + 70} ${Pn.x - 80} ${Pn.y + 230} ${Pn.x} ${Pn.y + 230}" fill="none" stroke="#8CC5FF" stroke-width="6" stroke-dasharray="1" pathLength="1" stroke-dashoffset="${1 - kc}" style="filter:drop-shadow(0 0 10px #4C9BFF)"/>`; }
  }
  m.innerHTML = `<svg width="10" height="10" style="position:absolute;left:0;top:0;overflow:visible"><defs><linearGradient id="vjCristal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(207,227,255,.55)"/><stop offset=".5" stop-color="rgba(76,155,255,.35)"/><stop offset="1" stop-color="rgba(20,86,162,.55)"/></linearGradient></defs>${svg}</svg>${html}`;
  // Revisor de solapes: lo del mundo solo cuenta dentro de la ventana (fuera lo tapa la máscara).
  if (!window._cajasVJ && window.cajas) { const orig = window.cajas; window._cajasVJ = 1;
    window.cajas = () => orig().map(r => { if (D.els.find(x => x.id === r.dueno)?.tipo !== 'viaje') return r; const y0 = Math.max(r.y, VJ.ventana[0] + 20), y1 = Math.min(r.y + r.h, VJ.ventana[1] - 20); return y1 - y0 < 6 ? null : { ...r, y: y0, h: y1 - y0 }; }).filter(Boolean); }
};
// El rótulo «Datos de ejemplo» también sin grabación de la app: cualquier pieza con «demo: true» lo enciende.

// ════════ V2 · Dos torres ════════
// Franja blanca fija (y 440-600) que hace de título; cambia de texto con un barrido. { txt, cambios: [{ en, txt }] }
PINTA.franja = function (e, d, t) {
  const cs = (e.pasos || []).filter(p => p.txt && t >= p.en), ult = cs.at(-1), ant = cs.at(-2);
  const txt = ult ? ult.txt : e.txt, k = ult ? ease((t - ult.en) / .45) : 1, prev = ult ? (ant ? ant.txt : e.txt) : null;
  const m = muelle((t - e.ini) / .5), tam = e.tam || 58;
  const caja = (s, clip) => `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 40px;font:800 ${tam}px/1.08 J;letter-spacing:-.02em;color:#0B1A33;clip-path:${clip}"><div>${acentos(s, '#1456A2')}</div></div>`;
  d.style.cssText += `;left:0;top:${e.y ?? 440}px;width:1080px;height:${e.h ?? 160}px;${est(e, t)};transform:scaleY(${.2 + .8 * m})`;
  d.innerHTML = `<div style="position:absolute;inset:0;background:linear-gradient(#FFFFFF,#E6EFFB);box-shadow:0 14px 40px rgba(4,12,28,.45);border-bottom:6px solid #2F7FE0"></div>`
    + (prev != null && k < 1 ? caja(prev, `inset(0 0 0 ${k * 100}%)`) + caja(txt, `inset(0 ${(1 - k) * 100}% 0 0)`) + `<i style="position:absolute;top:0;bottom:0;left:${k * 100}%;width:10px;background:#2F7FE0"></i>` : caja(txt, 'none'));
};

// Dos torres de bloques de cristal. pasos: { lado: 'i'|'d', txt, grande?, espera?: 'rechaza'|'puerta', enciende?: k } (un bloque)
//   { cae: 1 } (la izquierda se derrumba) · { grieta: 1 } · { zoom: [z, x, y], dur } · { rechaza: 1 } · { veredicto: 1 } · { quitaVeredicto: 1 }
//   { puerta: 'cierra' | 'abre' } · { rotulo: texto del escáner } · { etiquetas: 1 }
const TW = { base: 1310, h: 64, hg: 80, w: 340, xi: 300, xd: 780, gate: [690, 805] };
function bloqueSVG(x, y, w, h, txt, luz = 0, rot = 0, op = 1, oscuro = 0) {   // (x, y) = centro de la cara de delante
  const p = 16, X = x - w / 2, Y = y - h / 2;
  return `<g transform="rotate(${rot} ${x} ${y})" opacity="${op}" style="filter:drop-shadow(0 0 ${6 + 26 * luz}px rgba(76,155,255,${.25 + .6 * luz}))">
    <path d="M${X} ${Y} L${X + p} ${Y - p * .8} L${X + w + p} ${Y - p * .8} L${X + w} ${Y} Z" fill="rgba(170,210,255,${.75 - .4 * oscuro})" stroke="#CFE3FF" stroke-width="2"/>
    <path d="M${X + w} ${Y} L${X + w + p} ${Y - p * .8} L${X + w + p} ${Y + h - p * .8} L${X + w} ${Y + h} Z" fill="rgba(20,86,162,${.85})" stroke="#8CC5FF" stroke-width="2"/>
    <rect x="${X}" y="${Y}" width="${w}" height="${h}" rx="6" fill="url(${oscuro ? '#twOsc' : '#twCristal'})" stroke="${luz > .5 ? '#fff' : '#CFE3FF'}" stroke-width="${2.5 + 2 * luz}"/>
    <rect x="${X}" y="${Y}" width="${w}" height="${h}" rx="6" fill="rgba(207,227,255,${.35 * luz})"/>
    <text x="${x}" y="${y + 10}" text-anchor="middle" font-family="J" font-weight="800" font-size="${h > 70 ? 38 : 32}" fill="#fff" style="paint-order:stroke" stroke="rgba(11,26,51,.55)" stroke-width="5">${txt}</text></g>`;
}
PINTA.torres = function (e, d, t) {
  const ps = (e.pasos || []), P = (f) => ps.filter(p => t >= p.en && f(p)), ult = (f) => P(f).at(-1);
  // cámara (zoom hacia un punto)
  let z = 1, fx = 540, fy = 1100;
  for (const c of P(p => p.zoom)) { const k = ease((t - c.en) / (c.dur ?? .8)); z = lerp(z, c.zoom[0], k); fx = lerp(fx, c.zoom[1], k); fy = lerp(fy, c.zoom[2], k); }
  let svg = '', html = '';
  // suelo
  svg += `<rect x="-200" y="1420" width="1480" height="16" rx="8" fill="#5C6E8A"/><rect x="-200" y="1428" width="1480" height="160" fill="#22304A"/><path d="M-200 1420 H1280" stroke="#9DB0C9" stroke-width="3"/>`;
  // ── torre izquierda (sin revisar) ──
  const izq = ps.filter(p => p.lado === 'i'), cae = ult(p => p.cae), gr = ult(p => p.grieta);
  const uc = cae ? (t - cae.en) : -1;
  if (uc < 1.6) {
    let y = TW.base, g = '';
    izq.forEach((b, k) => {
      if (t < b.en) return;
      const hh = b.grande ? TW.hg : TW.h, slotY = y - hh / 2; y -= hh;
      const u = t - b.en, f = clamp(u / .28), yy = u < .28 ? lerp(640, slotY, f * f) : slotY + Math.sin((u - .28) * 30) * 6 * Math.exp(-(u - .28) * 10);
      const lean = -(k * k) * .07 + (k > 2 ? Math.sin(t * 3 + k) * .03 * k : 0), dx = -k * k * .75;
      const luz = izq.some(o => o.enciende === k && t >= o.en) ? Math.max(.6, Math.exp(-(t - izq.find(o => o.enciende === k).en) * 2)) : 0;
      g += bloqueSVG(TW.xi + dx, yy, TW.w, hh, b.txt, luz, lean);
      if (gr && t >= gr.en) { const kg = clamp((t - gr.en) / .25); g += `<path d="M${TW.xi + dx - 60} ${yy - hh / 2} l18 ${hh * .4 * kg} l-14 ${hh * .3 * kg} l20 ${hh * .3 * kg} M${TW.xi + dx + 70} ${yy - hh / 2} l-12 ${hh * .5 * kg} l16 ${hh * .5 * kg}" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`; }
    });
    // derrumbe: gira sobre la esquina de abajo a la izquierda y cae fuera por la izquierda
    const rot = uc > 0 ? -95 * Math.pow(clamp(uc / .85), 2) : 0, caida = uc > .6 ? 1400 * Math.pow(uc - .6, 2) : 0;
    svg += `<g transform="translate(0 ${caida}) rotate(${rot} ${TW.xi - TW.w / 2} ${TW.base})" opacity="${uc > 1.2 ? 1 - clamp((uc - 1.2) / .4) : 1}">${g}</g>`;
  }
  if (cae && uc > .75) {   // el montón caído en el suelo
    const km = muelle((uc - .75) / .5);
    const mon = [[200, 1392, -3, 'Pago 605 € · A-3'], [170, 1344, 5, ''], [190, 1298, -7, '']];
    mon.forEach(([x, y, r, tx], k) => { svg += bloqueSVG(x, y - (1 - km) * 300 * (k + 1) / 3, 220, 46, tx, 0, r, clamp(km * 2), 1); });
  }
  // ── torre derecha (con Nokfi) ──
  const der = ps.filter(p => p.lado === 'd'), rech = P(p => p.rechaza), abre = P(p => p.puerta === 'abre');
  let yd = TW.base;
  der.forEach((b) => {
    if (t < b.en) return;
    const hh = b.grande ? TW.hg : TW.h, gy = (TW.gate[0] + 45 + TW.gate[1]) / 2, u = t - b.en;
    let suelta = b.en + .45;   // cuándo sale del escáner
    if (b.espera === 'rechaza') { const r = rech.find(x => x.en >= b.en); const ku = r ? t - r.en : -1; const op = ku < 0 ? 1 : 1 - clamp(ku / .6);
      svg += bloqueSVG(TW.xd + (ku > 0 ? 520 * ease(ku / .6) : 0), gy, TW.w, hh, b.txt, ku < 0 ? .3 : 0, 0, clamp(u / .2) * op, ku >= 0 ? 1 : 0); return; }
    if (b.espera === 'puerta') { const a = abre.find(x => x.en >= b.en); suelta = a ? a.en + .1 : 1e9; }
    const slotY = yd - hh / 2; yd -= hh;
    const kd = clamp((t - suelta) / .45), yy = t < suelta ? gy : lerp(gy, slotY, ease(kd)) + (kd >= 1 ? Math.sin((t - suelta - .45) * 30) * 4 * Math.exp(-(t - suelta - .45) * 10) : 0);
    const luz = t < suelta ? .5 + .5 * Math.sin(u * 14) : Math.exp(-(t - suelta) * 3) * .5;
    svg += bloqueSVG(TW.xd, yy, TW.w, hh, b.txt, luz, 0, clamp(u / .2));
  });
  // escáner (arco de luz con rótulo) y puerta
  const ultBloque = der.filter(b => t >= b.en).at(-1), esc = ultBloque && t - ultBloque.en < .5 ? .5 + .5 * Math.sin((t - ultBloque.en) * 20) : 0;
  const oscuro = (() => { const r = rech.at(-1); return r && t - r.en < 2.2 ? 1 - clamp((t - r.en - 1.8) / .4) : 0; })();
  const rot = ult(p => p.rotulo), gx0 = TW.xd - 200, gx1 = TW.xd + 200, [g0, g1] = TW.gate;
  svg += `<g style="filter:drop-shadow(0 0 ${12 + 30 * esc * (1 - oscuro)}px rgba(76,155,255,${.4 + .5 * esc * (1 - oscuro)}))"><rect x="${gx0}" y="${g0}" width="${gx1 - gx0}" height="46" rx="14" fill="${oscuro > .5 ? '#0E2347' : '#1456A2'}" stroke="#CFE3FF" stroke-width="3"/>
    <rect x="${gx0}" y="${g0 + 40}" width="18" height="${g1 - g0 - 40}" rx="6" fill="${oscuro > .5 ? '#0E2347' : '#2F7FE0'}" stroke="#CFE3FF" stroke-width="2"/><rect x="${gx1 - 18}" y="${g0 + 40}" width="18" height="${g1 - g0 - 40}" rx="6" fill="${oscuro > .5 ? '#0E2347' : '#2F7FE0'}" stroke="#CFE3FF" stroke-width="2"/>
    ${esc && !oscuro ? `<rect x="${gx0 + 18}" y="${g0 + 46 + ((t * 300) % (g1 - g0 - 50))}" width="${gx1 - gx0 - 36}" height="5" fill="#fff" opacity=".9"/>` : ''}</g>
    <text x="${TW.xd}" y="${g0 + 33}" text-anchor="middle" font-family="${rot ? 'J' : "'DejaVu Sans Mono'"}" font-weight="800" font-size="${rot ? 30 : 30}" fill="#fff">${rot ? rot.rotulo : 'check_action'}</text>`;
  // puerta con candado bajo el escáner
  const pu = ult(p => p.puerta);
  if (pu) {
    const ka = pu.puerta === 'abre' ? ease((t - pu.en) / .45) : 1 - ease((t - pu.en) / .35), half = (gx1 - gx0 - 36) / 2, yP = g1 + 2;
    svg += `<g><clipPath id="twP"><rect x="${gx0 + 18}" y="${yP}" width="${gx1 - gx0 - 36}" height="30"/></clipPath><g clip-path="url(#twP)"><rect x="${gx0 + 18 - ka * half}" y="${yP}" width="${half}" height="30" fill="#2F5F9F" stroke="#CFE3FF" stroke-width="3"/><rect x="${TW.xd + ka * half}" y="${yP}" width="${half}" height="30" fill="#2F5F9F" stroke="#CFE3FF" stroke-width="3"/></g>
      <g opacity="${1 - ka}" transform="translate(${TW.xd} ${yP + 15})"><path d="M-14 -6 V-18 a14 14 0 0 1 28 0 V-6" fill="none" stroke="#CFE3FF" stroke-width="7"/><rect x="-22" y="-8" width="44" height="34" rx="8" fill="#8CC5FF" stroke="#0B1A33" stroke-width="4"/><circle cx="0" cy="6" r="5" fill="#0B1A33"/></g></g>`;
  }
  // núcleos y etiquetas
  html += orbeV(TW.xi, 1368, 50, t, 0) + orbeV(TW.xd, 1368, 50, t, esc * .6);
  const et = ult(p => p.etiquetas);
  if (et) { const ke = muelle((t - et.en) / .5); html += [['Sin revisar', TW.xi], ['Con Nokfi', TW.xd]].map(([s, x]) => `<div style="position:absolute;left:${x - 200}px;top:1450px;width:400px;text-align:center;opacity:${clamp(ke * 2)};transform:translateY(${(1 - ke) * 40}px)"><span style="display:inline-block;font:800 40px J;color:#fff;background:rgba(8,20,39,.92);border:3px solid ${s === 'Con Nokfi' ? '#2F7FE0' : '#5C6E8A'};padding:6px 22px;border-radius:16px">${s}</span></div>`).join(''); }
  // aviso «block» a la izquierda
  const vd = ult(p => p.veredicto), qv = ult(p => p.quitaVeredicto);
  if (vd && !(qv && qv.en > vd.en && t - qv.en > .3)) {
    const kv = muelle((t - vd.en) / .5), sale = qv && qv.en > vd.en ? clamp((t - qv.en) / .3) : 0;
    html += `<div class="cuerpo" style="position:absolute;left:46px;top:820px;width:500px;padding:22px 28px;border-radius:28px;background:linear-gradient(#173561,#0B1A33);border:5px solid #8CC5FF;box-shadow:0 0 50px rgba(76,155,255,.5);opacity:${clamp(kv * 2) * (1 - sale)};transform:translateX(${(1 - kv) * -300}px)"><div style="font:700 38px 'DejaVu Sans Mono',monospace;color:#8CC5FF">block</div><div style="font:800 42px/1.12 J;color:#fff;margin-top:8px">Esta factura ya consta como pagada.</div></div>`;
  }
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;${est(e, t)}`;
  d.innerHTML = `<div style="position:absolute;inset:0;transform-origin:${fx}px ${fy}px;transform:scale(${z})"><svg width="1080" height="1920" style="position:absolute;inset:0;overflow:visible"><defs><linearGradient id="twCristal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(95,168,245,.92)"/><stop offset=".55" stop-color="rgba(47,127,224,.85)"/><stop offset="1" stop-color="rgba(20,86,162,.92)"/></linearGradient><linearGradient id="twOsc" x2="0" y2="1"><stop offset="0" stop-color="#3B5578"/><stop offset="1" stop-color="#22304A"/></linearGradient></defs><g class="cuerpo">${svg}</g></svg>${html}</div>`;
};
