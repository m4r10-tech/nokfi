// Piezas de calidad de con-voz.mjs (v3, 2026-12-02): colores de Nokfi, texturas, volúmenes completos y animación de personajes.
// con-voz.mjs lo mete dentro de la página cuando el guion lleva "piezas": "v3". Sustituye a las piezas del mismo nombre.
Object.assign(COL, { acento: '#2F7FE0', azul: '#2F7FE0', marca: '#1456A2', marino: '#0B1A33', cielo: '#8CC5FF', hielo: '#EAF2FF', gris: '#8A98AB', rojo: '#1456A2', verde: '#1456A2', amarillo: '#8CC5FF', naranja: '#2F7FE0' });
const V3 = { marino: '#0B1A33', marca: '#1456A2', azul: '#2F7FE0', cielo: '#8CC5FF', hielo: '#EAF2FF', gris: '#C9D3E0', tinta: '#0B1526' };
const NS = 'http://www.w3.org/2000/svg';
// ── Filtros compartidos: relieve (luz arriba a la izquierda) y sombra blanda ──
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="bill" x2="1" y2="1"><stop offset="0" stop-color="#DCEBFD"/><stop offset=".5" stop-color="#A9CDF5"/><stop offset="1" stop-color="#7FB2EC"/></linearGradient><linearGradient id="holo" x2="0" y2="1"><stop offset="0" stop-color="#F5F9FF"/><stop offset=".3" stop-color="#8A98AB"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset=".75" stop-color="#9FB6D6"/><stop offset="1" stop-color="#EDF4FF"/></linearGradient><linearGradient id="ladoA" x2="0" y2="1"><stop offset="0" stop-color="#F4F8FD"/><stop offset="1" stop-color="#C3D5EA"/></linearGradient><linearGradient id="ladoB" x2="0" y2="1"><stop offset="0" stop-color="#B4CAE5"/><stop offset="1" stop-color="#7E9CC2"/></linearGradient><linearGradient id="faja" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DDE5EE"/></linearGradient>
  <filter id="relieve" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b"/><feSpecularLighting in="b" surfaceScale="4" specularConstant=".55" specularExponent="16" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting><feComposite in="l" in2="SourceAlpha" operator="in" result="l2"/><feComposite in="SourceGraphic" in2="l2" operator="arithmetic" k1="0" k2="1" k3=".75" k4="0" result="c"/><feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="#06122A" flood-opacity=".38"/><feMerge><feMergeNode/><feMergeNode in="c"/></feMerge></filter>
  <filter id="blanda" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="cera" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.35"/><feComposite in="SourceGraphic" operator="in"/></filter>
</defs></svg>`);
// La palabra que suena ahora mismo: la usan las bocas para hablar con la voz.
const hablando = (t) => { for (const s of D.subs) for (const w of s.pal) if (t >= w.ini && t < w.fin) return 0.35 + 0.65 * Math.abs(Math.sin((t - w.ini) * 17)); return 0; };

// ── Fondos ──
const FONDOS = {
  marino: 'radial-gradient(120% 80% at 50% 38%, #1B3F77 0%, #0F2549 48%, #081427 100%)', azul: 'radial-gradient(120% 80% at 50% 38%, #3C8BEA 0%, #1C63BC 52%, #0E417F 100%)',
  hielo: 'radial-gradient(120% 80% at 50% 38%, #FFFFFF 0%, #E6EFFB 55%, #BFD0E6 100%)', negro: 'radial-gradient(120% 80% at 50% 38%, #2A3444 0%, #141A24 52%, #07090D 100%)',
  gris: 'radial-gradient(120% 80% at 50% 38%, #F4F7FA 0%, #D5DDE7 55%, #A7B4C4 100%)', papel: '#FAFBFD',
};
PINTA.fondo = function (e, d, t) {
  const u = t - e.ini, k = out(u / (e.durTrans ?? 0.42)); let clip = 'none';
  if (e.trans === 'circulo') { const [cx, cy] = e.desde || [540, 900]; clip = `circle(${k * 2300}px at ${cx}px ${cy}px)`; }
  if (e.trans === 'barrido') { const x = k * 1500; clip = `polygon(0 0, ${x}px 0, ${x - 340}px 1920px, 0 1920px)`; }
  if (e.trans === 'sube') clip = `inset(${(1 - k) * 100}% 0 0 0)`;
  const claro = ['hielo', 'gris', 'papel'].includes(e.color), p = claro ? '20,86,162' : '255,255,255';
  let dec = '';
  if (e.patron === 'rayos') dec = `<div style="position:absolute;inset:-500px;background:repeating-conic-gradient(from ${t * 9}deg at 50% ${e.centroY ?? 46}%, rgba(${p},.055) 0 9deg, transparent 9deg 18deg)"></div>`;
  if (e.patron === 'rejilla') dec = `<div style="position:absolute;inset:0;background:linear-gradient(rgba(${p},.07) 2px,transparent 2px) 0 ${t * 14 % 90}px/90px 90px,linear-gradient(90deg,rgba(${p},.07) 2px,transparent 2px) 0 0/90px 90px"></div>`;
  if (e.patron === 'luces') dec = [0, 1, 2, 3, 4, 5, 6].map(i => { const r = 90 + azar(i) * 170; return `<div style="position:absolute;left:${azar(i * 3.3) * 1080 + Math.sin(t * .5 + i) * 60 - r}px;top:${azar(i * 5.1) * 1900 + Math.cos(t * .4 + i * 2) * 80 - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:radial-gradient(circle, rgba(${claro ? '47,127,224' : '140,197,255'},.16), transparent 70%)"></div>`; }).join('');
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:${FONDOS[e.color] || col(e.color)};clip-path:${clip};opacity:${e.entra === 'nada' || e.trans ? 1 : out(u / .25)}`;
  d.innerHTML = dec + `<div style="position:absolute;inset:0;background:url(RECURSOS/texturas/grano.png) 0 0/1080px 1920px"></div>`;
};

// ── Texto en ficha: siempre con su propia base, así el contraste no depende de lo que haya detrás ──
// tono: blanca (letra marino) · marino (letra blanca) · azul (letra blanca) · liso (sin base; solo sobre fondo plano)
PINTA.ficha = function (e, d, t) {
  const u = t - e.ini, m = muelle(u / .5), b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16), tam = e.tam || 76;
  const est = { blanca: `background:linear-gradient(#fff,#EEF4FC);color:${V3.marino};box-shadow:0 16px 40px rgba(6,18,42,.3), inset 0 -5px 0 #D5E1F0`, marino: 'background:linear-gradient(#173561,#0B1A33);color:#fff;box-shadow:0 16px 40px rgba(6,18,42,.4), inset 0 2px 0 rgba(255,255,255,.22)', azul: 'background:linear-gradient(#3F8FEE,#1C63BC);color:#fff;box-shadow:0 16px 40px rgba(6,18,42,.35), inset 0 2px 0 rgba(255,255,255,.35)' }[e.tono || 'blanca'];
  let v = e.txt.replace(/ (€|%)/g, '\u00a0$1');
  if (e.cuenta) v = eur(lerp(e.cuenta[0], e.cuenta[1], out(u / (e.dura ?? .9))), e.dec ?? 0) + (e.suf ?? '\u00a0€');
  const mov = { izq: `translateX(${(1 - m) * -700}px)`, der: `translateX(${(1 - m) * 700}px)`, sube: `translateY(${(1 - m) * 260}px)`, golpe: `scale(${u < .13 ? lerp(.45, 1.02, u / .13) : 1 + .05 * Math.sin((u - .13) * 30) * Math.exp(-(u - .13) * 9)})` }[e.anim] || `scale(${.5 + .5 * m})`;
  d.style.cssText += `;left:${(e.x ?? 540) - 540}px;top:${e.y}px;width:1080px;text-align:center;opacity:${clamp(u / .1) * (1 - b)};transform:${mov}`;
  const brillo = e.tono === 'liso' ? '' : `<i style="position:absolute;top:0;bottom:0;left:${((u * .55) % 1.6) * 100 - 30}%;width:16%;background:linear-gradient(100deg,transparent,rgba(255,255,255,${(e.tono || 'blanca') === 'blanca' ? .9 : .28}),transparent)"></i>`;
  d.innerHTML = `<div style="position:relative;overflow:hidden;display:inline-block;max-width:${e.w || 920}px;border-radius:${tam * .34}px;padding:${e.tono === 'liso' ? 0 : `${tam * .2}px ${tam * .42}px`};${est || `color:${e.color || '#fff'}`};font-weight:800;font-size:${tam}px;line-height:1.08;letter-spacing:-.02em">${brillo}<div style="position:relative">${e.sobre ? `<div style="font-size:${e.tamSobre || 44}px;letter-spacing:0;opacity:.95;margin-bottom:4px">${e.sobre}</div>` : ''}${acentos(v, e.color2 || ((e.tono || 'blanca') === 'blanca' ? V3.marca : e.tono === 'azul' ? '#fff' : V3.cielo))}</div>`;
};

// ── Iconos: mismos dibujos, colores de la marca y relieve ──
const recolor = (s) => s.replace(/#FFC531/gi, '#8CC5FF').replace(/#E0A100/gi, '#2F7FE0').replace(/#8A5A00/gi, '#0B1A33').replace(/#7BD88F/gi, '#A9D2FF').replace(/#4CB868/gi, '#2F7FE0').replace(/#E5484D/gi, '#1456A2').replace(/#B7793F/gi, '#1456A2').replace(/#8B5E3C/gi, '#0B1A33').replace(/#FF8FB1/gi, '#5FA8F5').replace(/#1FA971/gi, '#2F7FE0');
PINTA.icono = function (e, d, t) {
  const u = t - e.ini, tam = e.tam || 220, b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16), m = muelle(u / .5);
  let x = e.x ?? 540, y = e.y ?? 900, s = 1, sx = 1, r = e.giro || 0, op = clamp(u / .08) * (1 - b);
  if ((e.anim || 'pop') === 'pop') { s = .3 + .7 * m; r += (1 - m) * -14; }
  if (e.anim === 'cae') { const k = clamp(u / .34); y -= (1 - k * k) * Math.min(1000, Math.max(120, y - tam / 2 - 430)); if (u > .34) { const w = Math.sin((u - .34) * 20) * Math.exp(-(u - .34) * 7) * .16; sx = 1 + w; s = 1 - w; } }
  if (e.anim === 'izq') x -= (1 - m) * 900; if (e.anim === 'der') x += (1 - m) * 900;
  if (e.vuela && t >= e.vuela.en) { const k = ease((t - e.vuela.en) / (e.vuela.dur ?? .6)), [hx, hy] = e.vuela.hasta; x = lerp(x, hx, k); y = lerp(y, hy, k) + (e.vuela.arco ?? -160) * 4 * k * (1 - k); s *= lerp(1, e.vuela.escala ?? 1, k); r += (e.vuela.gira ?? 0) * k; if (e.vuela.desaparece) op *= 1 - clamp((k - .85) / .15); }
  if (e.flota !== false) { y += Math.sin(t * 2.1 + (e.fase || 0)) * 7; r += Math.sin(t * 1.6 + (e.fase || 0)) * 1.6; }
  d.style.cssText += `;left:${x - tam / 2}px;top:${y - tam / 2}px;width:${tam}px;opacity:${op};transform:rotate(${r}deg) scale(${s * sx},${s})`;
  d.innerHTML = `<svg class="cuerpo" viewBox="0 0 200 200" width="${tam}" height="${tam}" style="overflow:visible"><g filter="url(#relieve)">${recolor(ICONOS[e.icono](col(e.color || 'azul'))).replace(/<text/g, '<text class="nocuenta"')}</g></svg>`;
};
PINTA.particulas = function (e, d, t) {
  const u = t - e.ini, dur = e.dura ?? 1.3; let h = '';
  for (let k = 0; k < (e.n || 22) && u <= dur; k++) {
    const a = ((e.angulo ?? -90) + (azar(k + (e.semilla || 1) * 99) - .5) * (e.abre ?? 170)) * Math.PI / 180, v = (600 + azar(k * 3.1) * 900) * (e.fuerza ?? 1);
    const px = (e.x ?? 540) + Math.cos(a) * v * u, py = (e.y ?? 900) + Math.sin(a) * v * u + 1500 * u * u, o = 1 - clamp((u - dur * .55) / (dur * .45)), rot = u * 700 * (azar(k * 7.7) - .5);
    if (e.clase === 'monedas') h += `<svg class="nocuenta" viewBox="0 0 200 200" width="66" height="66" style="position:absolute;left:${px - 33}px;top:${py - 33}px;opacity:${o};transform:scaleX(${Math.abs(Math.cos(u * 9 + k)) * .85 + .15})">${recolor(ICONOS.moneda()).replace('<text', '<text class="nocuenta"')}</svg>`;
    else h += `<div style="position:absolute;left:${px}px;top:${py}px;width:${14 + azar(k) * 14}px;height:${9 + azar(k * 2) * 9}px;border-radius:3px;background:${['#fff', '#8CC5FF', '#2F7FE0', '#C9D3E0', '#1456A2'][k % 5]};opacity:${o};transform:rotate(${rot}deg) scaleY(${Math.cos(u * 8 + k)})"></div>`;
  }
  d.style.cssText += ';left:0;top:0;width:1080px;height:1920px'; d.innerHTML = h;
};
// Onda de choque y líneas de velocidad para subrayar un golpe.
PINTA.onda = function (e, d, t) {
  const u = t - e.ini, k = out(u / .55), x = e.x ?? 540, y = e.y ?? 800, g = e.radio ?? 1; let h = `<circle cx="${x}" cy="${y}" r="${(60 + k * 480) * g}" fill="none" stroke="${e.color || '#fff'}" stroke-width="${30 * (1 - k)}" opacity="${1 - k}"/>`;
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + azar(i) * .2, r0 = (260 + k * 420) * g, l = 150 * (1 - k) * g; h += `<path d="M${x + Math.cos(a) * r0} ${y + Math.sin(a) * r0} l${Math.cos(a) * l} ${Math.sin(a) * l}" stroke="${e.color || '#fff'}" stroke-width="9" stroke-linecap="round" opacity="${.85 * (1 - k)}"/>`; }
  d.style.cssText += ';left:0;top:0;width:1080px;height:1920px'; d.innerHTML = k < 1 ? `<svg width="1080" height="1920">${h}</svg>` : '';
};

// ── Mascota: brazos con codo, cejas, boca que habla con la voz, anticipación y arrastre ──
const MP = { // brazos: [hombro, codo] en grados (0 colgando, + hacia fuera y arriba); ce = cejas (+ arriba, − enfado)
  neutro: { i: [12, 10], d: [12, 10], ce: 0, b: 'son' }, hola: { i: [12, 10], d: [128, 40], ce: 6, b: 'son', saluda: 1 }, explica: { i: [34, 62], d: [40, 70], ce: 3, b: 'son', gesto: 1 },
  senala: { i: [24, 46], d: [84, 6], ce: 4, b: 'son', mira: 1 }, piensa: { i: [30, 70], d: [46, 118], ce: 8, b: 'pla', mira: .5, my: -1, inc: -5 }, sorpresa: { i: [118, 34], d: [118, 34], ce: 14, b: 'o', ojo: 1.28, salto: 60 },
  celebra: { i: [140, 22], d: [140, 22], ce: 8, b: 'gran', feliz: 1, rebota: 85 }, triste: { i: [6, 4], d: [6, 4], ce: -9, b: 'tri', inc: 4, sq: .05, my: .8 }, duda: { i: [34, 92], d: [34, 92], ce: 7, b: 'pla', inc: 6 },
  ok: { i: [12, 10], d: [66, 92], ce: 6, b: 'gran', feliz: 1 }, susto: { i: [96, 92], d: [96, 92], ce: 13, b: 'o', ojo: 1.3, tiembla: 1 },
};
PINTA.mascota = function (e, d, t) {
  const ps = e.poses; let k = ps.findLastIndex(p => t >= p.en); if (k < 0) k = 0;
  const P = { ...MP[ps[k].pose], ...ps[k] }, A = k ? { ...MP[ps[k - 1].pose], ...ps[k - 1] } : P, u = t - ps[k].en, q = clamp(u / .42);
  const over = q <= 0 ? 0 : 1 - Math.exp(-6.5 * q) * Math.cos(8.5 * q), late = clamp((u - .07) / .42), over2 = late <= 0 ? 0 : 1 - Math.exp(-6 * late) * Math.cos(8.5 * late);
  const L = (f, z = 0) => lerp(f(A) ?? z, f(P) ?? z, over), L2 = (f, z = 0) => lerp(f(A) ?? z, f(P) ?? z, over2);
  const ent = muelle((t - e.ini) / .7), x = L(p => p.x, e.x) + (1 - clamp((t - e.ini) / .5)) * -420, y0 = L(p => p.y, e.y), esc = L(p => p.escala, e.escala ?? 1);
  const antic = k && u < .12 ? Math.sin(u / .12 * Math.PI) * .07 : 0;
  let alto = 0, sq = antic; if (P.salto) { const w = clamp((u - .08) / .45); alto = P.salto * 4 * w * (1 - w); if (w === 1) sq += .1 * Math.exp(-(u - .53) * 9) * Math.cos((u - .53) * 22); }
  if (P.rebota) { const w = (u % .5) / .5; alto = P.rebota * 4 * w * (1 - w) * Math.exp(-u * .35); sq += w < .12 || w > .9 ? .07 * Math.exp(-u * .35) : -.03; }
  sq += P.sq || 0; const resp = Math.sin(t * 2.7) * .014, tie = P.tiembla ? Math.sin(t * 62) * 5 : 0, inc = L2(p => p.inc) + Math.sin(t * 1.35) * 2.2, voz = e.muda ? 0 : hablando(t);
  const ges = P.gesto ? Math.sin(t * 4.6) : 0, sal = P.saluda ? Math.sin(t * 10) * 26 : 0;
  const i1 = L(p => p.i[0]) + ges * 10, i2 = L2(p => p.i[1]) - ges * 22, d1 = L(p => p.d[0]) - ges * 12, d2 = L2(p => p.d[1]) + ges * 24 + sal;
  const brazo = (s, a, b) => { const r = Math.PI / 180, hx = s * 70, hy = -150, cx = hx + s * Math.sin(a * r) * 74, cy = hy + Math.cos(a * r) * 74, mx = cx + s * Math.sin((a + b) * r) * 74, my = cy + Math.cos((a + b) * r) * 74, p = `M${hx} ${hy} Q${cx} ${cy} ${mx} ${my}`, g = Math.atan2(my - cy, mx - cx) / r;
    return `<path d="${p}" fill="none" stroke="${TR}" stroke-width="44" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#E9F0F9" stroke-width="28" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" transform="translate(-3 -5)" opacity=".9"/><g transform="translate(${mx} ${my}) rotate(${g})"><ellipse cx="10" rx="27" ry="23" fill="#fff" stroke="${TR}" stroke-width="8"/><path d="M4 ${-s * 18} q10 ${-s * 20} 22 ${-s * 12}" fill="#fff" stroke="${TR}" stroke-width="8" stroke-linecap="round"/></g>`; };
  const pt = (t + .7) % 2.9, par = pt < .14 ? Math.abs(pt - .07) / .07 : 1, mx = L(p => p.mira) * 8, my = L(p => p.my) * 7, ojo = L(p => p.ojo, 1), ce = L(p => p.ce);
  let cara = '';
  for (const s of [-1, 1]) { const X = s * 31; cara += P.feliz && q > .4 ? `<path d="M${X - 18} -292 q18 -26 36 0" stroke="${TR}" stroke-width="9" fill="none" stroke-linecap="round"/>` : `<ellipse cx="${X}" cy="-298" rx="${19 * ojo}" ry="${Math.max(2, 23 * ojo * par)}" fill="#fff" stroke="${TR}" stroke-width="6"/>${par > .4 ? `<ellipse cx="${X + mx}" cy="${-297 + my}" rx="10.5" ry="${12.5 * par}" fill="${V3.marca}"/><circle cx="${X + mx}" cy="${-297 + my}" r="5.5" fill="${TR}"/><circle cx="${X + mx + 4}" cy="${-302 + my}" r="3.6" fill="#fff"/>` : ''}`;
    cara += `<path d="M${X - 17} ${-332 - ce + (ce < 0 ? -s * ce * .9 : 0)} Q${X} ${-342 - ce} ${X + 17} ${-332 - ce + (ce < 0 ? s * ce * .9 : 0)}" stroke="${TR}" stroke-width="8" fill="none" stroke-linecap="round"/>`; }
  const ab = voz * 19; cara += ab > 4 && P.b !== 'o' ? `<path d="M-23 -257 Q0 ${-263 - ab * .15} 23 -257 Q19 ${-246 + ab} 0 ${-245 + ab} Q-19 ${-246 + ab} -23 -257 Z" fill="#14233F" stroke="${TR}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="0" cy="${-249 + ab * .9}" rx="11" ry="${ab * .32}" fill="#8CC5FF"/>` : { son: `<path d="M-23 -257 q23 22 46 0" stroke="${TR}" stroke-width="8" fill="none" stroke-linecap="round"/>`, gran: `<path d="M-27 -262 q27 46 54 0 Z" fill="#14233F" stroke="${TR}" stroke-width="6" stroke-linejoin="round"/><path d="M-13 -243 q13 14 26 0" fill="#8CC5FF"/>`, pla: `<path d="M-18 -252 q18 -5 36 2" stroke="${TR}" stroke-width="8" fill="none" stroke-linecap="round"/>`, tri: `<path d="M-21 -244 q21 -20 42 0" stroke="${TR}" stroke-width="8" fill="none" stroke-linecap="round"/>`, o: `<ellipse cx="0" cy="-250" rx="${13 + ab * .2}" ry="${18 + ab * .3}" fill="#14233F" stroke="${TR}" stroke-width="5"/>` }[P.b];
  const anillo = `M-124 -6 Q0 -470 124 -6 Q0 22 -124 -6 Z`;
  const svg = `<svg class="masc" viewBox="-260 -520 520 560" width="${520 * esc}" height="${560 * esc}" style="overflow:visible"><defs>
    <linearGradient id="mc" x1="0" x2="1" y1=".1" y2=".4"><stop offset="0" stop-color="#fff"/><stop offset=".52" stop-color="#F3F7FC"/><stop offset="1" stop-color="#B4C5DC"/></linearGradient><radialGradient id="mh" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#F4F8FD"/><stop offset="1" stop-color="#B4C5DC"/></radialGradient><linearGradient id="mi" x2="0" y2="1"><stop offset="0" stop-color="#2F7FE0"/><stop offset="1" stop-color="#0F468A"/></linearGradient></defs>
    <ellipse cx="0" cy="8" rx="${128 - alto * .45}" ry="${19 - alto * .06}" fill="#04102A" opacity="${.34 - alto * .0018}" filter="url(#blanda)" transform="scale(1 .9)"/>
    <g transform="translate(${tie} ${-alto}) rotate(${inc * .6}) scale(${1 + sq} ${1 - sq + resp})"><g class="cuerpo">
      ${brazo(-1, i1, i2)}<path d="${anillo}" fill="url(#mc)" stroke="${TR}" stroke-width="10" stroke-linejoin="round"/><path d="M-88 -30 Q-62 -150 -34 -196" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" opacity=".95"/>
      <rect x="-40" y="-132" width="80" height="80" rx="23" fill="url(#mi)" stroke="${TR}" stroke-width="6"/><path d="M-28 -124 h56" stroke="#fff" stroke-width="4" opacity=".4" stroke-linecap="round"/>${LOGO(62).replace('<svg ', '<svg x="-31" y="-123" ')}
      ${brazo(1, d1, d2)}
      <g transform="translate(${-inc * .6} -28) rotate(${inc * 1.1 + Math.sin(t * 1.9 + 1) * 1.6 - ges * 2} 0 -216)"><circle cx="0" cy="-292" r="87" fill="url(#mh)" stroke="${TR}" stroke-width="10"/><path d="M-58 -332 a72 72 0 0 1 34 -28" stroke="#fff" stroke-width="13" fill="none" stroke-linecap="round"/>${cara}</g>
    </g></g></svg>`;
  d.style.cssText += `;left:${x - 260 * esc}px;top:${y0 - 520 * esc}px;opacity:${clamp((t - e.ini) / .15)};transform-origin:50% 93%;transform:scale(${.6 + .4 * ent})`; d.innerHTML = svg;
};

// ── Monigote: dos capas de tinta, ropa con trama de cera, codos y rodillas, cejas y boca con la voz ──
const PP = { // ángulos absolutos: [brazo, antebrazo] izquierdo y derecho; 90 = abajo, 0 = derecha, 180 = izquierda
  neutro: { i: [112, 100], d: [68, 80], ce: 0, b: 'pla' }, espera: { i: [140, 35], d: [40, 145], ce: -5, b: 'pla', pie: 1 }, habla: { i: [112, 98], d: [40, -30], ce: 4, b: 'son', gesto: 1 }, contento: { i: [120, 95], d: [60, 85], ce: 5, b: 'son', bote: 1 },
  senala: { i: [112, 100], d: [4, -4], ce: 4, b: 'son' }, triste: { i: [98, 92], d: [82, 88], ce: -8, b: 'tri', cab: 9 }, sorpresa: { i: [205, 250], d: [-25, -70], ce: 13, b: 'o', salto: 1 }, cruza: { i: [108, 96], d: [52, 150], ce: 6, b: 'son', cruza: 1, gesto2: 1 }, telefono: { i: [110, 100], d: [62, -62], ce: 0, b: 'pla', movil: 1 }, relax: { i: [112, 100], d: [50, -55], ce: 3, b: 'son', taza: 1 },
};
PINTA.palito = function (e, d, t) {
  const ps = e.poses; let k = ps.findLastIndex(p => t >= p.en); if (k < 0) k = 0; const P = { ...PP[ps[k].pose], ...ps[k] }, A = k ? { ...PP[ps[k - 1].pose], ...ps[k - 1] } : P, u = t - e.ini, up = t - ps[k].en;
  const q = clamp(up / .4), o = 1 - Math.exp(-6.5 * q) * Math.cos(8 * q), b = e.queda ? 0 : ease((t - (e.fin - .14)) / .14), s = (e.alto || 560) / 480, L = (f, z = 0) => lerp(f(A) ?? z, f(P) ?? z, q >= 1 ? 1 : o);
  const ent = e.entra ? clamp(u / .65) : 1, dir = e.entra === 'der' ? 1 : -1, x = e.x + (1 - out(ent)) * dir * 620, paso = ent < 1 ? Math.sin(u * 17) : 0; // entra andando
  const bote = (P.salto ? 34 * 4 * clamp(up / .4) * (1 - clamp(up / .4)) : 0) + (P.bote ? Math.abs(Math.sin(up * 6)) * 12 * Math.exp(-up * .7) : 0), y = (e.y ?? 1380) - bote - Math.abs(paso) * 8;
  const v = (n) => vivo(t, n + (e.semilla || 0) * 17) * .8, R = Math.PI / 180, pol = (p, a, l) => [p[0] + Math.cos(a * R) * l, p[1] + Math.sin(a * R) * l], C = TINTA;
  const ges = P.gesto ? Math.sin(t * 6) * 16 : P.gesto2 ? Math.sin(t * 4) * 8 : Math.sin(t * 1.8) * 2, lean = Math.sin(t * 1.5 + (e.semilla || 0)) * 1.3 + paso * 2;
  const hI = [-40, -292], hD = [40, -292], cI = pol(hI, L(p => p.i[0]) - ges * .4, 72), mI = pol(cI, L(p => p.i[1]) - ges, 70), cD = pol(hD, L(p => p.d[0]) + ges * .5, 72), mD = pol(cD, L(p => p.d[1]) + ges, 70);
  const tinta = (ds, w = 9, f = 'none') => `<path d="${ds}" fill="${f}" stroke="${C}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ropa = e.ropa || V3.azul, manga = (h, c, m) => `<path d="M${h} L${c} L${m}" fill="none" stroke="${C}" stroke-width="33" stroke-linecap="round" stroke-linejoin="round"/><path d="M${h} L${c} L${m}" fill="none" stroke="${ropa}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${m[0]}" cy="${m[1]}" r="14" fill="#fff" stroke="${C}" stroke-width="7"/>`;
  const pie = P.pie ? Math.max(0, Math.sin(t * 8)) * 12 : 0, pierna = (l) => { const z = paso * l * 34, ro = [l * 34 + z * .6, -88], to = [l * 42 + z, -6]; return `<path d="M${l * 20} -172 Q${ro} ${to}" fill="none" stroke="${C}" stroke-width="31" stroke-linecap="round"/><path d="M${l * 20} -172 Q${ro} ${to}" fill="none" stroke="#33415A" stroke-width="18" stroke-linecap="round"/><path d="M${to[0] - 16} 2 q20 -26 ${l > 0 ? 46 : 22} ${l > 0 ? -pie : 0} l0 ${l > 0 ? pie : 0} Z" fill="${C}" stroke="${C}" stroke-width="8" stroke-linejoin="round"/>`; };
  const torso = `M-46 -304 Q0 -322 46 -304 L38 -160 Q0 -148 -38 -160 Z`;
  let s1 = pierna(-1) + pierna(1) + (P.cruza ? '' : manga(hI, cI, mI)) + `<path d="${torso}" fill="${ropa}" stroke="none"/><path d="${torso}" fill="#fff" opacity=".22" filter="url(#cera)"/>${[0, 1, 2, 3, 4].map(n => `<path d="M${14 + n * 5} ${-296 + n * 27} l22 18" stroke="#0B1A33" stroke-width="3.4" opacity=".42" stroke-linecap="round"/>`).join('')}` + tinta(torso, 9) + tinta(`M-45 ${-303 + v(1)} Q0 ${-320 + v(2)} 46 ${-303 + v(3)} L${38 + v(4)} -160`, 3);
  const co = e.complementos || [];
  if (co.includes('corbata')) s1 += `<path d="M-24 -312 L0 -286 L24 -312" fill="#fff" stroke="${C}" stroke-width="6"/><path d="M0 -288 l-13 22 l13 78 l13 -78 Z" fill="${V3.marino}" stroke="${C}" stroke-width="5" stroke-linejoin="round"/>`;
  else s1 += `<path d="M-16 -312 q16 18 32 0" fill="#fff" stroke="${C}" stroke-width="6"/><rect x="-32" y="-266" width="26" height="28" rx="4" fill="none" stroke="${C}" stroke-width="5"/>`;
  if (P.cruza) s1 += manga(hI, cI, mI) + `<path d="M40 -292 L88 -246 L96 -196" fill="none" stroke="${C}" stroke-width="33" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 -292 L88 -246 L96 -196" fill="none" stroke="${ropa}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(100 -188) rotate(${24 + Math.sin(t * 9) * 5})"><circle r="17" fill="#fff" stroke="${C}" stroke-width="7"/><path d="M-9 -8 L11 -50" stroke="${C}" stroke-width="18" stroke-linecap="round"/><path d="M10 -8 L-10 -50" stroke="${C}" stroke-width="18" stroke-linecap="round"/><path d="M-9 -8 L11 -50" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M10 -8 L-10 -50" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>`;
  else s1 += manga(hD, cD, mD);
  if (P.movil) s1 += `<g transform="translate(${mD[0]} ${mD[1] - 20}) rotate(8)"><rect x="-19" y="-34" width="38" height="66" rx="8" fill="#141A24" stroke="${C}" stroke-width="5"/><rect x="-13" y="-25" width="26" height="46" rx="3" fill="#8CC5FF"/></g>`;
  if (P.taza) s1 += `<g transform="translate(${mD[0] + 4} ${mD[1] - 16})"><path d="M-20 -22 h42 v26 q0 16 -21 16 q-21 0 -21 -16 Z" fill="#fff" stroke="${C}" stroke-width="6"/><path d="M22 -14 q18 0 14 14 q-4 8 -14 6" fill="none" stroke="${C}" stroke-width="6"/>${[0, 1].map(n => `<path d="M${-8 + n * 18} -32 q-9 -12 0 -24 q9 -12 0 -24" stroke="#8A98AB" stroke-width="5" fill="none" stroke-linecap="round" opacity="${.4 + .4 * Math.sin(t * 4 + n)}"/>`).join('')}</g>`;
  const Y = -392 + L(p => p.cab), inc = lean * 1.6 + (P.ce < -6 ? 5 : 0) + Math.sin(t * 2.2 + (e.semilla || 0)) * 1.5, voz = e.habla && t >= (e.hablaDe ?? 0) && t < (e.hablaA ?? 99) ? hablando(t) : 0, ce = L(p => p.ce), par = ((t + (e.semilla || 0) * 1.3) % 3.1) < .13;
  let c = `<path d="M0 -322 L0 -338" stroke="${C}" stroke-width="26"/><path d="M0 -318 L0 -340" stroke="#fff" stroke-width="13"/><g transform="rotate(${inc} 0 -330)"><circle cx="0" cy="${Y}" r="62" fill="#fff"/><path d="M22 ${Y - 48} A62 62 0 0 1 20 ${Y + 50} A82 82 0 0 0 22 ${Y - 48}" fill="#C9D3E0" filter="url(#cera)"/>` + tinta(`M-62 ${Y + v(5)} a62 62 0 1 0 124 0 a62 62 0 1 0 -124 0`, 9) + tinta(`M-61 ${Y - 3 + v(6)} a61 63 0 0 1 118 ${-14 + v(7)}`, 3);
  for (const l of [-1, 1]) { const X = l * 22 + 3; c += co.includes('gafas') ? '' : par ? `<path d="M${X - 10} ${Y - 6} h20" stroke="${C}" stroke-width="6" stroke-linecap="round"/>` : `<ellipse cx="${X}" cy="${Y - 7}" rx="${P.b === 'o' ? 12 : 10}" ry="${P.b === 'o' ? 15 : 12}" fill="#fff" stroke="${C}" stroke-width="5"/><circle cx="${X + (e.mira || 0) * 4}" cy="${Y - 6}" r="5.4" fill="${C}"/>`; c += `<path d="M${X - 13} ${Y - 28 - ce + (ce < 0 ? -l * ce * .8 : 0)} Q${X} ${Y - 34 - ce} ${X + 13} ${Y - 28 - ce + (ce < 0 ? l * ce * .8 : 0)}" stroke="${C}" stroke-width="6" fill="none" stroke-linecap="round"/>`; }
  if (co.includes('gafas')) c += `<rect x="-42" y="${Y - 20}" width="38" height="25" rx="8" fill="${C}"/><rect x="8" y="${Y - 20}" width="38" height="25" rx="8" fill="${C}"/><path d="M-4 ${Y - 13} h12 M-36 ${Y - 14} l10 0 M14 ${Y - 14} l10 0" stroke="#8CC5FF" stroke-width="4" stroke-linecap="round"/>`;
  c += voz > .2 ? `<ellipse cx="3" cy="${Y + 27}" rx="${14 + voz * 3}" ry="${4 + voz * 13}" fill="#14233F" stroke="${C}" stroke-width="5"/><ellipse cx="3" cy="${Y + 31 + voz * 5}" rx="8" ry="${voz * 5}" fill="#8CC5FF"/>` : { son: tinta(`M-19 ${Y + 18} q22 24 44 0`, 6), pla: tinta(`M-13 ${Y + 25} q16 -4 32 1`, 6), tri: tinta(`M-17 ${Y + 35} q20 -18 40 0`, 6), o: `<ellipse cx="3" cy="${Y + 28}" rx="11" ry="15" fill="#14233F" stroke="${C}" stroke-width="5"/>` }[P.b];
  if (co.includes('gorra')) c += `<path d="M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z" fill="${V3.marca}"/><path d="M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z" fill="#fff" opacity=".25" filter="url(#cera)"/>` + tinta(`M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z`, 8) + `<path d="M40 ${Y - 24} q46 -4 66 14 q-40 8 -70 2 Z" fill="${V3.marino}" stroke="${C}" stroke-width="7" stroke-linejoin="round"/>`;
  if (co.includes('pelo')) c += `<path d="M-64 ${Y - 10} q-4 -66 62 -70 q68 -2 66 70 q-14 -38 -46 -40 q-48 6 -82 40 Z" fill="#2B3648" stroke="${C}" stroke-width="7" stroke-linejoin="round"/><path d="M-34 ${Y - 50} q24 -20 52 -18" stroke="#8A98AB" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  if (window.palitoExtra && (e.lleva || co.includes('casco'))) { const x4 = window.palitoExtra(e, P, { mI, mD, Y, t }); s1 += x4.mano; c += x4.cabeza; }   // piezas4: casco y objeto en la mano
  d.style.cssText += `;left:${x - 300 * s}px;top:${y - 520 * s}px;opacity:${1 - b}`;
  d.innerHTML = `<svg viewBox="-300 -520 600 560" width="${600 * s}" height="${560 * s}" style="overflow:visible"><ellipse cx="0" cy="${6 + bote / s}" rx="92" ry="13" fill="#0B1A33" opacity=".26"/><g transform="rotate(${lean})"><g class="cuerpo">${s1}${c}</g></g></g></svg>`;
};
PINTA.bocadillo = function (e, d, t) {
  const u = t - e.ini, b = e.queda ? 0 : ease((t - (e.fin - .14)) / .14), m = muelle(u / .45), w = e.w || 520, h = e.h || 180, [tx, ty] = [e.cola[0] - e.x, e.cola[1] - e.y], v = (i) => vivo(t, i + 9) * .7, bx = clamp(tx * .6, -w / 2 + 80, w / 2 - 110);
  const p = `M${-w / 2 + 34} ${-h / 2 + v(1)} L${w / 2 - 34} ${-h / 2 + v(2)} Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 34} L${w / 2 + v(3)} ${h / 2 - 34} Q${w / 2} ${h / 2} ${w / 2 - 34} ${h / 2} L${bx + 56} ${h / 2} Q${bx + 30} ${h / 2 + 30} ${tx} ${ty} Q${bx - 8} ${h / 2 + 34} ${bx - 8} ${h / 2} L${-w / 2 + 34} ${h / 2} Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 34} L${-w / 2 + v(4)} ${-h / 2 + 34} Q${-w / 2} ${-h / 2} ${-w / 2 + 34} ${-h / 2} Z`;
  d.style.cssText += `;left:${e.x}px;top:${e.y}px;opacity:${clamp(m * 2) * (1 - b)};transform-origin:${tx}px ${ty}px;transform:scale(${.4 + .6 * m}) rotate(${Math.sin(t * 2) * .6}deg)`;
  d.innerHTML = `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><path d="${p}" transform="translate(9 12)" fill="#0B1A33" opacity=".14"/><path d="${p}" fill="#fff" stroke="${TINTA}" stroke-width="8" stroke-linejoin="round"/></svg><div style="position:absolute;left:${-w / 2 + 18}px;top:${-h / 2}px;width:${w - 36}px;height:${h}px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:M;font-size:${e.tam || 58}px;line-height:1.02;color:${TINTA}"><div>${acentos(e.txt, V3.marca)}</div></div>`;
};
// Nota manuscrita sobre papel adhesivo blanco: nunca depende de lo que haya detrás.
PINTA.nota = function (e, d, t) {
  const u = t - e.ini, b = e.queda ? 0 : ease((t - (e.fin - .14)) / .14), m = muelle(u / .4), k = clamp((u + .04) / .3), fondo = e.tono === 'azul' ? V3.marca : e.tono === 'nada' ? 'transparent' : '#fff';
  d.style.cssText += `;left:${e.x}px;top:${e.y}px;width:${e.w || 640}px;text-align:${e.alinea || 'left'};opacity:${clamp(m * 2) * (1 - b)};transform:rotate(${(e.giro || 0) + (1 - m) * 6}deg) scale(${.8 + .2 * m})`;
  d.innerHTML = `<div style="display:inline-block;background:${fondo};padding:${e.tono === 'nada' ? 0 : '8px 24px'};border-radius:8px 14px 10px 16px;${e.tono === 'nada' ? '' : `border:6px solid ${TINTA};box-shadow:7px 9px 0 rgba(11,26,51,.18)`}"><div style="font-family:M;font-size:${e.tam || 64}px;line-height:1.04;color:${e.color || (e.tono === 'azul' ? '#fff' : V3.marca)};clip-path:inset(-20px ${(1 - k) * 100}% -20px -20px)">${acentos(e.txt, TINTA)}</div></div>`;
};
const trazoV2 = PINTA.trazo; PINTA.trazo = (e, d, t) => trazoV2({ ...e, color: e.color || V3.azul, grosor: e.grosor || 12 }, d, t);
const recolorD = (s) => recolor(s).replace(/#C8A165/gi, '#1C63BC').replace(/#D9B577/gi, '#4E9AF0').replace(/#2E7D32/gi, '#fff').replace(/#E0241B/gi, '#1456A2').replace(/#DDEBFF/gi, '#8CC5FF');
PINTA.dibujo = function (e, d, t) {
  const u = t - e.ini, b = e.queda ? 0 : ease((t - (e.fin - .14)) / .14), m = muelle(u / .45), tam = e.tam || 200; let { x, y } = e, sy = 1, r = (e.giro || 0) + vivo(t, 5) * .5;
  if (e.anim === 'cae') { const k = clamp(u / .32); y -= (1 - k * k) * Math.min(900, Math.max(120, y - tam / 2 - 430)); if (u > .32) sy = 1 - Math.sin((u - .32) * 20) * Math.exp(-(u - .32) * 7) * .16; }
  if (e.vuela && t >= e.vuela.en) { const k = ease((t - e.vuela.en) / (e.vuela.dur ?? .7)), [hx, hy] = e.vuela.hasta; x = lerp(x, hx, k); y = lerp(y, hy, k) + (e.vuela.arco ?? -160) * 4 * k * (1 - k); r += Math.sin(k * 6.3) * 10; }
  d.style.cssText += `;left:${x - tam / 2}px;top:${y - tam / 2}px;opacity:${clamp(m * 2) * (1 - b)};transform-origin:50% 90%;transform:rotate(${r}deg) scale(${e.anim === 'cae' ? 1 / sy : .4 + .6 * m},${e.anim === 'cae' ? sy : .4 + .6 * m})`;
  const g = recolorD(DIBUJOS[e.dibujo]).replace(/<text/g, '<text class="nocuenta"');
  d.innerHTML = `<svg class="cuerpo" viewBox="0 0 200 200" width="${tam}" height="${tam}" style="overflow:visible"><g style="filter:drop-shadow(6px 10px 0 rgba(11,26,51,.18))">${g}</g><g opacity=".2" filter="url(#cera)">${g.replace(/fill="#(?!fff")[0-9A-Fa-f]{6}"/g, 'fill="#fff"')}</g></svg>`;
};

// ── Dinero en 3D de verdad: proyección isométrica propia, con sus tres caras, fajas y sombra ──
const ISO = { c: Math.cos(Math.PI / 6), s: .5 }, BW = 330, BD = 172, GR = 5.6;
const iso = (X, Y, Z) => [(X - Y) * ISO.c, (X + Y) * ISO.s - Z];
// Billete inventado, azul, con trama de seguridad propia: no copia el diseño de ningún billete real.
const ONDAS = Array.from({ length: 11 }, (_, i) => { let p = `M0 ${8 + i * 15.5}`; for (let x = 0; x <= BW; x += 11) p += ` L${x} ${(8 + i * 15.5 + Math.sin(x / 21 + i * .8) * 8).toFixed(1)}`; return p; }).join('');
const ROSA = Array.from({ length: 14 }, (_, i) => `<ellipse rx="54" ry="22" transform="rotate(${i * 180 / 14})"/>`).join('');
const CARA = `<g class="nocuenta"><rect width="${BW}" height="${BD}" rx="5" fill="url(#bill)"/><path d="${ONDAS}" fill="none" stroke="#1456A2" stroke-width="1.5" opacity=".42"/><rect x="9" y="9" width="${BW - 18}" height="${BD - 18}" rx="4" fill="none" stroke="#0F468A" stroke-width="3"/><rect x="15" y="15" width="${BW - 30}" height="${BD - 30}" rx="3" fill="none" stroke="#0F468A" stroke-width="1"/><g transform="translate(${BW * .5} ${BD * .5})"><g fill="none" stroke="#0F468A" stroke-width="1.2" opacity=".75">${ROSA}</g><circle r="35" fill="#E3EFFC" stroke="#0F468A" stroke-width="3"/>${LOGO(46, '#1456A2').replace('<svg ', '<svg x="-23" y="-23" ')}</g><rect x="${BW * .735}" y="9" width="17" height="${BD - 18}" fill="url(#holo)" opacity=".95"/><text x="27" y="62" font-family="J" font-weight="800" font-size="42" fill="#0B1A33" class="nocuenta">100</text><text x="${BW - 24}" y="${BD - 24}" text-anchor="end" font-family="J" font-weight="800" font-size="27" fill="#0B1A33" class="nocuenta">100</text><text x="27" y="${BD - 25}" font-family="J" font-weight="800" font-size="14" letter-spacing="2" fill="#0F468A" class="nocuenta">EJEMPLO</text></g>`;
PINTA.mesa = function (e, d, t) {
  const b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16), a0 = e.suave ?? 1; let cam = { zoom: e.zoom ?? 1, cx: e.cx ?? 540, cy: e.cy ?? 1150 };
  for (const c of e.camaras || []) if (t >= c.en) { const q = ease((t - c.en) / (c.dur ?? .8)); for (const n of ['zoom', 'cx', 'cy']) if (c[n] != null) cam[n] = lerp(cam[n], c[n], q); }
  let sombras = '', cuerpos = '';
  const pl = (e.pilas || []).map(P => { let n0 = P.n ?? 0, n1 = n0, t0 = -9, dur = 1; for (const c of P.cambios || []) if (t >= c.en) { n0 = n1; n1 = c.n; t0 = c.en; dur = c.dura ?? P.dura ?? 1; } const n = lerp(n0, n1, out((t - t0) / dur)); let { x, y } = P; for (const m of P.mueve || []) if (t >= m.en) { const q = ease((t - m.en) / .7); x = lerp(x, m.x, q); y = lerp(y, m.y, q); } return { P, n, x, y, cambia: t - t0 < dur && n1 > n0 }; }).sort((p, q) => (p.x + p.y) - (q.x + q.y));
  for (const { P, n, x, y, cambia } of pl) {
    const desde = P.de ?? e.ini; if (t < desde) continue; const u = t - desde;
    if (P.fantasma) { // hueco que falta: caja de cristal con las aristas discontinuas, completa por todos los lados
      const H = P.n * GR, pu = .5 + .5 * Math.sin(t * 4.5), a = clamp(u / .4), V = (X, Y, Z) => iso(x + X, y + Y, Z).map(z => z.toFixed(1)).join(' '), cara = (l, f) => `<path d="M${l.map(q => V(...q)).join(' L')} Z" fill="${f}" stroke="#1456A2" stroke-width="5" stroke-dasharray="18 11" stroke-dashoffset="${-t * 30}" stroke-linejoin="round"/>`;
      cuerpos += `<g opacity="${a}">${cara([[0, 0, 0], [BW, 0, 0], [BW, BD, 0], [0, BD, 0]], 'rgba(47,127,224,.10)')}${cara([[0, 0, 0], [BW, 0, 0], [BW, 0, H], [0, 0, H]], 'rgba(140,197,255,.10)')}${cara([[0, 0, 0], [0, BD, 0], [0, BD, H], [0, 0, H]], 'rgba(140,197,255,.10)')}${cara([[0, BD, 0], [BW, BD, 0], [BW, BD, H], [0, BD, H]], `rgba(47,127,224,${.12 + pu * .12})`)}${cara([[BW, 0, 0], [BW, BD, 0], [BW, BD, H], [BW, 0, H]], `rgba(20,86,162,${.14 + pu * .12})`)}${cara([[0, 0, H], [BW, 0, H], [BW, BD, H], [0, BD, H]], `rgba(140,197,255,${.16 + pu * .14})`)}</g>`; continue; }
    if (n < .02) continue;
    const N = Math.max(1, Math.floor(n + .001)), H = N * GR, caer = P.cae != null ? clamp((t - P.cae) / .42) : 1, alza = (1 - caer * caer) * 900, reb = P.cae != null && caer >= 1 ? Math.abs(Math.sin((t - P.cae - .42) * 13)) * 16 * Math.exp(-(t - P.cae - .42) * 6) : 0;
    const V = (X, Y, Z) => { const q = iso(x + X, y + Y, Z + alza + reb); return `${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }, S = (X, Y) => { const q = iso(x + X, y + Y, 0); return `${(q[0] - H * .42).toFixed(1)} ${(q[1] + H * .06).toFixed(1)}`; }, S0 = (X, Y) => { const q = iso(x + X, y + Y, 0); return `${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
    sombras += `<path d="M${S0(0, 0)} L${S0(BW, 0)} L${S0(BW, BD)} L${S0(0, BD)} L${S(0, BD)} L${S(0, 0)} Z" fill="#0A1B38" opacity="${.44 * caer}" filter="url(#blanda)"/><path d="M${S0(-6, -6)} L${S0(BW + 6, -6)} L${S0(BW + 8, BD + 8)} L${S0(-6, BD + 8)} Z" fill="#0A1B38" opacity="${.3 * caer}" filter="url(#blanda)"/>`;
    const cara = (l, f) => `<path d="M${l.map(q => V(...q)).join(' L')} Z" fill="${f}" stroke="#0F3468" stroke-width="1.6" stroke-linejoin="round"/>`; let c = cara([[0, BD, 0], [BW, BD, 0], [BW, BD, H], [0, BD, H]], 'url(#ladoA)') + cara([[BW, 0, 0], [BW, BD, 0], [BW, BD, H], [BW, 0, H]], 'url(#ladoB)'), l1 = '', l2 = '';
    for (let i = 1; i < N; i++) { const j = (azar(i * 3.7 + (P.semilla || 0)) - .5) * 5, z = i * GR, tr2 = `M${V(j, BD + 1.5, z)} L${V(BW + j, BD + 1.5, z)} L${V(BW + 1.5, BD, z)} L${V(BW + 1.5, -j, z)}`; if (i % 10 === 0) l2 += tr2; else l1 += tr2; }
    c += `<path d="${l1}" fill="none" stroke="#3C77BD" stroke-width="1.5" opacity=".75"/><path d="${l2}" fill="none" stroke="#0B2A57" stroke-width="3.6"/>`;
    for (let z = 10; z <= N; z += 10) { const a = (z - 10) * GR + 1.5, h = z * GR - 1.5, m0 = BW * .40, m1 = BW * .60; c += `<path d="M${V(m0, BD + 1, a)} L${V(m1, BD + 1, a)} L${V(m1, BD + 1, h)} L${V(m0, BD + 1, h)} Z" fill="url(#faja)" stroke="#8A98AB" stroke-width="1.4"/>`; }
    const o = iso(x, y, H + alza + reb), M = `matrix(${ISO.c} ${ISO.s} ${-ISO.c} ${ISO.s} ${o[0]} ${o[1]})`; c += `<g transform="${M}">${CARA}</g>`;
    if (cambia) for (let i = 0; i < 3; i++) { const q = ((t * 5 + i / 3) % 1), oz = iso(x + (azar(i + Math.floor(t * 5)) - .5) * 26, y, H + (1 - q) * 56 + 4); c += `<g transform="matrix(${ISO.c} ${ISO.s} ${-ISO.c} ${ISO.s} ${oz[0]} ${oz[1]}) rotate(${(1 - q) * (i - 1) * 16})" opacity="${clamp(q * 4)}">${CARA}</g>`; }
    cuerpos += `<g ${P.sinCuerpo ? '' : 'class="cuerpo"'}>${c}</g>`;
  }
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${clamp((t - e.ini) / .12) * (1 - b)}`;
  d.innerHTML = `<svg width="1080" height="1920" style="overflow:hidden"><g transform="translate(${cam.cx} ${cam.cy}) scale(${cam.zoom})">${sombras}${cuerpos}</g></svg>`;
};

// ── Editorial en la paleta de Nokfi ──
const rotuloEd = (f) => (e, d, t) => { f(e, d, t); d.innerHTML = d.innerHTML.replaceAll('#E3120B', e.oscuro ? '#8CC5FF' : '#1456A2').replaceAll('rgb(227, 18, 11)', e.oscuro ? '#8CC5FF' : '#1456A2').replaceAll('#FFD43B', '#8CC5FF').replaceAll('rgb(255, 212, 59)', '#8CC5FF').replaceAll('rgb(227,18,11)', '#1456A2'); };
for (const n of ['titular', 'dato', 'meses', 'reparto']) PINTA[n] = rotuloEd(PINTA[n]);
// Hoja de calendario en perspectiva suave, con papel, anillas y página que se arranca.
PINTA.hojaCal = function (e, d, t) {
  const u = t - e.ini, b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16), m = muelle(u / .55), w = e.w || 460, x = e.x ?? 540, y = e.y ?? 800, ar = e.arranca != null ? ease((t - e.arranca) / .6) : 0;
  const pag = (mes, dia, sem, ex = '') => `<div style="position:absolute;inset:0;border-radius:26px;overflow:hidden;background:linear-gradient(#fff,#E9F0F8);box-shadow:0 22px 50px rgba(6,18,42,.4),inset 0 -6px 0 #C9D3E0;text-align:center;${ex}"><div style="background:linear-gradient(#2F7FE0,#1456A2);color:#fff;font-weight:800;font-size:${w * .135}px;padding:${w * .085}px 0 ${w * .045}px;letter-spacing:2px">${mes}</div><div style="font-weight:800;font-size:${w * .48}px;line-height:1.02;letter-spacing:-.04em;color:${V3.marino}">${dia}</div><div style="font-weight:800;font-size:${w * .115}px;color:#44546A">${sem}</div></div>`;
  d.style.cssText += `;left:${x - w / 2}px;top:${y - w * .55}px;width:${w}px;height:${w * 1.08}px;opacity:${clamp(u / .1) * (1 - b)};transform:rotate(${(1 - m) * -10 + Math.sin(t * 1.6) * 1.2}deg) scale(${.5 + .5 * m})`;
  const A = e.pagina, B = e.despues; d.innerHTML = (B ? pag(...B) : '') + (ar < 1 ? pag(...A, `transform-origin:20% 0;transform:translate(${ar * (e.va || [20, 700])[0]}px,${ar * ar * (e.va || [20, 700])[1]}px) rotate(${ar * (e.va ? 40 : 14)}deg);opacity:${1 - clamp((ar - .6) / .4)}`) : '') + [.1, .9].map(k => `<div style="position:absolute;left:${w * k - 11}px;top:-26px;width:22px;height:62px;border-radius:12px;opacity:${B ? 1 : 1 - ar};background:linear-gradient(90deg,#8A98AB,#fff 45%,#6C7B90)"></div>`).join('');
};

// ── Móvil: marco de metal, cristal, calendario en pantalla y avisos que empujan ──
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
PINTA.movil = function (e, d, t) {
  const u = t - e.ini, b = e.queda ? 0 : ease((t - (e.fin - .3)) / .3), { x, y, w, h } = e, ent = muelle(u / .75); let vib = 0;
  for (const v of e.vibra || []) { const q = t - v; if (q >= 0 && q < .45) vib += Math.sin(q * 100) * 10 * (1 - q / .45); }
  const est = (e.estados || []).filter(c => t >= c.en).at(-1) || {}, kE = est.en != null ? out((t - est.en) / .35) : 1, fecha = est.fecha || e.fecha, hora = est.hora || e.hora || '09:41', cal = est.cal || e.cal;
  const notis = (e.notis || []).map(n => ({ ...n, en: n.en + ((e.notis || []).some(o => o.quita === n.en) ? .14 : 0) })).filter(n => t >= n.en && (n.quita == null || t < n.quita + .14)).slice().reverse(); let yN = 0;
  const tar = notis.map(n => { const m = muelle((t - n.en) / .5), f = n.quita != null ? ease((t - n.quita) / .12) : 0, H = n.alto || 196, yy = yN; yN += (H + 18) * clamp((t - n.en) / .3) * (1 - f);
    const ic = n.app === 'Correo' ? `<svg viewBox="0 0 200 200" width="64" height="64">${recolor(ICONOS.sobre())}</svg>` : `<svg viewBox="0 0 200 200" width="66" height="66">${recolor(ICONOS.calendario())}</svg>`;
    return `<div style="position:absolute;left:0;right:0;top:${yy}px;height:${H}px;display:flex;gap:22px;align-items:center;background:linear-gradient(rgba(255,255,255,.97),rgba(233,241,251,.95));border-radius:38px;padding:20px 28px;box-shadow:0 14px 34px rgba(4,14,34,.36);opacity:${clamp(m * 2) * (1 - f)};transform:translateY(${(1 - m) * -70}px) scale(${.86 + .14 * m})"><div style="flex:none;width:92px;height:92px;border-radius:24px;background:${n.app === 'Correo' ? 'linear-gradient(#3F8FEE,#1456A2)' : 'linear-gradient(#fff,#D5E1F0)'};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(6,18,42,.25)">${ic}</div><div style="flex:1;color:#0B1526"><div style="font-weight:600;font-size:31px;color:#44546A">${n.app} · ahora</div><div style="font-weight:800;font-size:47px;line-height:1.08;letter-spacing:-.02em">${n.titulo}</div><div style="font-weight:600;font-size:39px;line-height:1.16;color:#22304A">${acentos(n.txt, '#1456A2')}</div></div></div>`; }).join('');
  let grid = '';
  if (cal && !est.app) { const pri = cal.primero, cel = (w - 130) / 7; for (let i = 0; i < 7; i++) grid += `<div style="position:absolute;left:${i * cel}px;top:74px;width:${cel}px;text-align:center;font-weight:800;font-size:30px;color:#B9D6F7">${DIAS[i]}</div>`;
    for (let n = 1; n <= cal.dias; n++) { const c = pri + n - 1, X = (c % 7) * cel, Y = 120 + Math.floor(c / 7) * 66, M = (cal.marcas || []).find(q => q.dia === n && t >= q.en), k = M ? muelle((t - M.en) / .45) : 0; grid += `${M ? `<div style="position:absolute;left:${X + cel / 2 - 33}px;top:${Y - 6}px;width:66px;height:66px;border-radius:50%;background:${M.tacha ? 'transparent' : '#fff'};border:6px solid #fff;transform:scale(${k})"></div>` : ''}<div style="position:absolute;left:${X}px;top:${Y}px;width:${cel}px;height:54px;line-height:54px;text-align:center;font-weight:800;font-size:38px;color:${M && !M.tacha ? '#0B1A33' : '#fff'}">${n}</div>${M?.tacha ? `<div style="position:absolute;left:${X + cel / 2 - 42}px;top:${Y + 23}px;width:${84 * clamp((t - M.en) / .3)}px;height:8px;border-radius:4px;background:#fff;transform:rotate(-24deg)"></div>` : ''}`; }
    grid = `<div style="position:absolute;left:34px;right:34px;top:${e.yCal || 330}px;height:${cal.alto || 470}px;border-radius:40px;background:rgba(8,24,56,.62);box-shadow:inset 0 1px 0 rgba(255,255,255,.25);opacity:${kE}"><div style="position:absolute;left:34px;top:22px;font-weight:800;font-size:38px;color:#fff">${cal.mes}</div><div style="position:absolute;left:5px;top:0">${grid}</div></div>`; }
  d.style.cssText += `;left:${x}px;top:${y}px;width:${w}px;height:${h}px;opacity:${clamp(u / .12) * (1 - b)};transform-origin:50% 60%;transform:perspective(1800px) translate(${vib}px,${(1 - ent) * 900}px) rotateY(${Math.sin(t * .8) * 2.4}deg) rotateX(${(1 - ent) * 34 + Math.cos(t * .7) * 1.4}deg) rotate(${vib * .14}deg)`;
  d.innerHTML = `<div style="position:absolute;right:-9px;top:300px;width:12px;height:170px;border-radius:6px;background:linear-gradient(90deg,#8A98AB,#3B4656)"></div><div style="position:absolute;left:-9px;top:250px;width:12px;height:110px;border-radius:6px;background:linear-gradient(90deg,#3B4656,#8A98AB)"></div><div style="position:absolute;inset:0;border-radius:108px;background:linear-gradient(100deg,#5C6A7E,#E6ECF4 8%,#7F8DA1 18%,#2B3442 50%,#7F8DA1 84%,#F2F6FB 93%,#566478);box-shadow:0 50px 110px rgba(2,8,22,.6)"></div><div style="position:absolute;inset:10px;border-radius:98px;background:#05070B"></div>
    <div style="position:absolute;inset:26px;border-radius:84px;overflow:hidden;background:${est.app ? '#0F0F0F' : `radial-gradient(90% 50% at 20% 10%,#4D9BF2,transparent 70%),radial-gradient(80% 50% at 90% 60%,#1C63BC,transparent 70%),linear-gradient(165deg,#123E7C,#0B1A33 70%,#081427)`}"><div style="position:absolute;left:50%;top:22px;width:200px;height:52px;margin-left:-100px;border-radius:30px;background:#000"></div><div style="position:absolute;left:0;right:0;top:104px;text-align:center;color:#fff;font-weight:800;font-size:50px;opacity:${est.app ? 0 : kE};transform:translateY(${(1 - kE) * -24}px)">${fecha}</div><div style="position:absolute;left:0;right:0;top:162px;text-align:center;color:#fff;font-weight:800;font-size:${e.tamHora || 150}px;opacity:${est.app ? 0 : 1};letter-spacing:-5px;line-height:1">${hora}</div>${grid}<div style="position:absolute;left:34px;right:34px;top:${e.yNotis || 830}px;height:10px">${tar}</div><div style="position:absolute;inset:0;background:linear-gradient(118deg,rgba(255,255,255,.16) 0 18%,transparent 18.4% 60%,rgba(255,255,255,.05) 60.4% 72%,transparent 72.4%)"></div></div>`;
};
// Aviso «sobre» la app con marco: la etiqueta va en su propia banda, fuera de la captura.
PINTA.marco = function (e, d, t) {
  const c = CAM[e.sobre]; if (!c) return; const [rx, ry, rw, rh] = e.rect, k = muelle((t - e.ini) / .45), b = ease((t - (e.fin - .16)) / .16), p = 8;
  d.style.cssText += `;left:${c.bx + c.ox + rx * c.S - p}px;top:${c.by + c.oy + ry * c.S - p}px;width:${rw * c.S + 2 * p}px;height:${rh * c.S + 2 * p}px;opacity:${clamp(k * 2) * (1 - b)};transform:scale(${1.2 - .2 * k})`;
  d.innerHTML = `<div style="position:absolute;inset:0;border:6px solid #2F7FE0;border-radius:16px;box-shadow:0 0 ${14 + Math.sin(t * 6) * 6}px #2F7FE0"></div>`;
};
// Cierre y subtítulos en la paleta.
pintaCierre = function (t) {
  const el = $('cierre'), u = t - D.iniCierre; if (u < 0) { el.style.display = 'none'; return; }
  const a = muelle(u / .6), b = muelle((u - .18) / .6), c = muelle((u - .36) / .6); el.style.display = 'block'; el.style.background = FONDOS.marino; el.style.clipPath = `circle(${out(u / .4) * 2300}px at 540px 820px)`;
  el.innerHTML = `<div style="position:absolute;inset:-400px;background:repeating-conic-gradient(from ${t * 10}deg at 50% 46%,rgba(255,255,255,.045) 0 9deg,transparent 9deg 18deg)"></div><div class="fila" style="position:absolute;left:0;width:1080px;top:540px;justify-content:center;gap:24px;font-weight:800;font-size:132px;letter-spacing:-4px;color:#fff;opacity:${clamp(a * 2)};transform:scale(${.6 + .4 * a})"><div style="width:164px;height:164px;border-radius:44px;background:linear-gradient(#3F8FEE,#1456A2);display:flex;align-items:center;justify-content:center;box-shadow:0 20px 60px rgba(47,127,224,.5),inset 0 2px 0 rgba(255,255,255,.4)">${LOGO(122)}</div>nokfi</div><div style="position:absolute;left:80px;width:920px;top:790px;text-align:center;font-weight:800;font-size:74px;line-height:1.1;color:#fff;opacity:${clamp(b * 2)};transform:translateY(${(1 - b) * 50}px)">${acentos(D.cierre.linea || '', '#8CC5FF')}</div><div style="position:absolute;left:0;width:1080px;top:1030px;text-align:center;opacity:${clamp(c * 2)};transform:scale(${(.7 + .3 * c) * (1 + Math.sin(t * 5) * .02)})"><span style="display:inline-block;font-weight:800;font-size:72px;padding:26px 66px;border-radius:999px;background:linear-gradient(#fff,#DCE8F6);color:#1456A2">nokfi.app</span></div><div style="position:absolute;left:80px;width:920px;top:1216px;text-align:center;font-weight:600;font-size:42px;color:#DCE8F6;opacity:${clamp(c * 2)}">${D.cierre.pie || ''}</div>`;
};
document.head.insertAdjacentHTML('beforeend', `<style>#subs p{font-size:70px!important;line-height:1.1!important;background:rgba(8,20,39,.94);border-radius:26px;padding:16px 22px;box-shadow:0 14px 34px rgba(4,12,28,.35),inset 0 1px 0 rgba(255,255,255,.16)}#subs span{-webkit-text-stroke:0!important;text-shadow:none!important;margin:0!important;padding:2px 13px!important;border-radius:14px;background:none!important}#subs span.on{background:#2F7FE0!important}#demo{top:224px;right:auto;left:0;width:1080px;text-align:center;background:none!important;color:inherit;padding:0}#demo b{display:inline-block;font-weight:800;font-size:30px;padding:7px 20px;border-radius:99px;background:rgba(8,20,39,.9);color:#fff}</style>`);
$('demo').innerHTML = '<b>Datos de ejemplo</b>';
window.subsV3 = (s, t) => `<p>${s.pal.map(w => `<span class="${t >= w.ini && t < w.fin + .04 ? 'on' : ''}" style="color:${t >= w.ini ? '#fff' : '#9DB0C9'}">${w.txt}</span>`).join('')}</p>`;

// Orden: fondos y efectos detrás; todo lo que se lee, delante.
D.els.forEach((e, i) => { if (['ficha', 'nota', 'bocadillo', 'titular', 'dato', 'meses', 'tacha', 'marco'].includes(e.tipo)) NODO[e.id].style.zIndex = 500 + i; });
