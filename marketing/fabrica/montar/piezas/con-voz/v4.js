// Piezas de los planes S1 «Escena con truco» y S2 «Reto» (lotes 09 y 10, 2026-12-06). Se cargan detrás de
// piezas/con-voz/v3.js con "piezas": "v3". Son tipos nuevos (opciones, linea, plano, objeto, apunte); «tacha» y «palito»
// solo cambian si el guion usa los parámetros nuevos (tacha.rect, palito.lleva, complemento «casco»).
// Todos los tiempos de los pasos van en pasos[].en (anclas de con-voz.mjs). Colores de Nokfi; la tacha, gris oscuro.
const P4 = { tacha: '#3A4150', azulG: 'linear-gradient(#3F8FEE,#1C63BC)', gris: '#5C6A7E', suelo: '#F3F6FA' };
const p4Pasos = (e, t, f) => (e.pasos || []).filter(p => t >= p.en && f(p));
const p4Sale = (e, t, dur = .16) => e.queda ? 0 : ease((t - (e.fin - dur)) / dur);
// Raya a mano (gruesa, con temblor) de (x1, y) a (x2, y), dibujada hasta k (0-1).
const p4Raya = (x1, x2, y, k, w = 16, c = P4.tacha, sem = 0) => { if (k <= 0) return ''; const xe = lerp(x1, x2, k); return `<path d="M${x1} ${y + (azar(sem) - .5) * 8} Q${(x1 + xe) / 2} ${y - 7 + (azar(sem + 1) - .5) * 8} ${xe} ${y + 3}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`; };

// ════════ opciones: tarjetas de concurso (S2). Pasos: { en, tacha: i | [i…] } · { en, buena: i } ════════
// { items: ["A · Cuando pueda", …] (la letra antes de « · » va en un círculo; «\n» = segunda línea pequeña),
//   y0: 700, alto: 170, hueco: 30, w: 860, x, tam: 64, fila: false (en fila: cajas una al lado de otra), apagaResto }
PINTA.opciones = function (e, d, t) {
  const n = e.items.length, fila = !!e.fila, W = e.w || (fila ? 960 : 860), x0 = e.x ?? (540 - W / 2), hueco = e.hueco ?? (fila ? 20 : 30);
  const wc = fila ? (W - hueco * (n - 1)) / n : W, hc = e.alto || (fila ? 210 : 170), tam = e.tam || (fila ? 58 : 64), y0 = e.y0 ?? e.y ?? 700, b = p4Sale(e, t);
  const tachadas = new Map(); for (const p of p4Pasos(e, t, p => p.tacha != null)) for (const i of [].concat(p.tacha)) if (!tachadas.has(i)) tachadas.set(i, p.en);
  const bu = p4Pasos(e, t, p => p.buena != null).at(-1);
  let h = '';
  e.items.forEach((txt, i) => {
    const x = fila ? x0 + i * (wc + hueco) : x0, y = fila ? y0 : y0 + i * (hc + hueco), m = muelle((t - e.ini - i * .15) / .5);
    const te = tachadas.get(i), kt = te != null ? out((t - te) / .3) : 0, esB = bu?.buena === i, kb = esB ? muelle((t - bu.en) / .5) : 0;
    const op = clamp(m * 3) * (te != null ? 1 - .6 * ease((t - te - .3) / .25) : 1) * (bu && !esB && te == null && e.apagaResto ? .45 : 1);
    const [cab, ...resto] = String(txt).split('\n'), mm = cab.match(/^(\S{1,3}) · (.+)$/), letra = mm ? mm[1] : null, texto = mm ? mm[2] : cab;
    const colT = esB ? '#fff' : V3.marino, brillo = `<i style="position:absolute;top:0;bottom:0;left:${((t * .5 + i * .3) % 1.8) * 100 - 40}%;width:14%;background:linear-gradient(100deg,transparent,rgba(255,255,255,${esB ? .3 : .85}),transparent)"></i>`;
    const badge = letra ? `<div style="flex:none;width:${hc * .56}px;height:${hc * .56}px;border-radius:50%;background:${esB ? '#fff' : 'linear-gradient(#173561,#0B1A33)'};color:${esB ? '#1456A2' : '#fff'};font-weight:800;font-size:${hc * .32}px;line-height:${hc * .56}px;text-align:center;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)">${letra}</div>` : '';
    const cuerpoTxt = `<div style="${fila ? 'text-align:center' : ''}"><div style="font-weight:800;font-size:${tam}px;line-height:1.05;letter-spacing:-.02em;color:${colT}">${acentos(texto, esB ? '#fff' : V3.marca)}</div>${resto.length ? `<div style="font-weight:600;font-size:${Math.round(tam * .62)}px;line-height:1.15;margin-top:6px;color:${esB ? '#DCEBFD' : '#33455F'}">${acentos(resto.join('<br>'), esB ? '#fff' : V3.marca)}</div>` : ''}</div>`;
    const yT = hc / 2, ancho = wc - (letra ? hc * .56 + 70 : 40);
    h += `<div style="position:absolute;left:${x}px;top:${y}px;width:${wc}px;height:${hc}px;opacity:${op};transform-origin:50% 50%;transform:translateX(${(1 - m) * 760}px) scale(${1 + (fila ? .03 : .06) * kb}) rotate(${(e.giros?.[i] ?? 0) + Math.sin(t * 1.6 + i) * .25}deg)">
      <div class="cuerpo" style="position:absolute;inset:0;border-radius:24px;overflow:hidden;background:${esB ? P4.azulG : 'linear-gradient(#FFFFFF,#E7EEF8)'};border:5px solid ${esB ? '#8CC5FF' : '#0B1A33'};box-shadow:0 18px 40px rgba(2,8,20,.45)${esB ? `,0 0 ${44 + 18 * Math.sin(t * 5)}px rgba(140,197,255,.8)` : ''},inset 0 -7px 0 rgba(11,26,51,.12)">${brillo}</div>
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:${fila ? 'center' : 'flex-start'};gap:28px;padding:0 ${fila ? 12 : 30}px">${badge}${cuerpoTxt}</div>
      ${kt ? `<svg width="${wc}" height="${hc}" style="position:absolute;left:0;top:0;overflow:visible">${p4Raya(letra && !fila ? hc * .56 + 40 : 22, letra && !fila ? hc * .56 + 40 + ancho : wc - 22, yT, kt, 18, P4.tacha, i * 7)}</svg>` : ''}
      ${kb > 0 ? `<svg width="90" height="90" viewBox="0 0 90 90" style="position:absolute;right:${fila ? wc / 2 - 45 : 26}px;top:${fila ? -58 : hc / 2 - 45}px;transform:scale(${kb})"><circle cx="45" cy="45" r="40" fill="#fff" stroke="#0B1A33" stroke-width="5"/><path d="M26 47 l13 13 l25 -29" stroke="#1456A2" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ''}
    </div>`;
  });
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${1 - b}`;
  d.innerHTML = h;
};

// ════════ linea: línea de tiempo dibujada a mano. Pasos: { en, marca: { pos, txt, sub, lado: 'arriba'|'abajo', color: 'azul', alinea } }
//   · { en, tramo: [de, a], color: 'azul'|'gris', txt, lado } · { en, candado: pos }
// { y: 1000, x0: 110, x1: 970, rango: [0, 1] (unidades de pos), tam: 54, tono: 'oscuro' (sobre fondo marino: tinta blanca) } ════════
PINTA.linea = function (e, d, t) {
  const os = e.tono === 'oscuro', INK = os ? '#FFFFFF' : TINTA, AZT = os ? '#8CC5FF' : V3.marca, SUB = os ? '#C9D3E0' : '#33455F', u = t - e.ini, b = p4Sale(e, t, .2), x0 = e.x0 ?? 110, x1 = e.x1 ?? 970, y = e.y ?? 1000, [r0, r1] = e.rango || [0, 1], X = (v) => x0 + (v - r0) / (r1 - r0) * (x1 - x0), tam = e.tam || 54;
  let s = '', lab = '';
  const etiqueta = (xm, lado, txt, sub, color, alinea, k, dy = 0) => {
    const tx = alinea === 'izq' ? '0' : alinea === 'der' ? '-100%' : '-50%', ta = alinea === 'izq' ? 'left' : alinea === 'der' ? 'right' : 'center';
    const pos = lado === 'abajo' ? `top:${y + 44 + dy}px` : `bottom:${1920 - y + 44 + dy}px`;
    return `<div style="position:absolute;left:${xm}px;${pos};transform:translateX(${tx}) translateY(${(1 - k) * (lado === 'abajo' ? -30 : 30)}px);opacity:${clamp(k * 2)};white-space:nowrap;text-align:${ta};font-family:M;line-height:1.02"><div style="font-size:${tam}px;color:${color}">${acentos(txt || '', V3.marca)}</div>${sub ? `<div style="font-size:${Math.round(tam * .7)}px;color:${SUB}">${acentos(sub, V3.marca)}</div>` : ''}</div>`;
  };
  for (const p of p4Pasos(e, t, p => p.tramo)) {
    const [a, c] = p.tramo, k = out((t - p.en) / .5), xa = X(a), xb = lerp(xa, X(c), k), gris = p.color === 'gris';
    s += `<rect x="${xa}" y="${y - 17}" width="${Math.max(0, xb - xa)}" height="34" rx="17" fill="${gris ? 'url(#p4raya)' : V3.azul}" stroke="${INK}" stroke-width="5"/>`;
    if (!gris) s += `<rect x="${xa + 10}" y="${y - 11}" width="${Math.max(0, xb - xa - 20)}" height="8" rx="4" fill="#fff" opacity=".35"/>`;
    if (p.txt) lab += etiqueta((xa + X(c)) / 2, p.lado || 'arriba', p.txt, p.sub, gris ? (os ? '#B7C4D4' : P4.gris) : AZT, null, clamp((t - p.en - .3) / .3), p.dy || 0);
  }
  s = tr(`M${x0} ${y + vivo(t, 1) * .4} L${x1} ${y + vivo(t, 2) * .4}`, INK, 8, u, 0) + tr(`M${x1 - 26} ${y - 18} L${x1 + 4} ${y} L${x1 - 26} ${y + 18}`, INK, 8, u - .35, 0) + s;
  for (const p of p4Pasos(e, t, p => p.marca)) {
    const M = p.marca, xm = X(M.pos), k = muelle((t - p.en) / .45), az = M.color === 'azul';
    s += `<path d="M${xm} ${y - 30} V${y + 30}" stroke="${INK}" stroke-width="7" stroke-linecap="round" opacity="${clamp(k * 2)}"/><circle cx="${xm}" cy="${y}" r="${20 * k}" fill="${az ? V3.azul : os ? '#0B1A33' : '#fff'}" stroke="${INK}" stroke-width="6"/>`;
    if (M.txt || M.sub) lab += etiqueta(xm + (M.alinea ? 0 : M.pos <= r0 ? -22 : M.pos >= r1 ? 22 : 0), M.lado || 'arriba', M.txt, M.sub, az ? AZT : INK, M.alinea || (M.pos <= r0 ? 'izq' : M.pos >= r1 ? 'der' : null), k, M.dy || 0);
  }
  for (const p of p4Pasos(e, t, p => p.candado != null)) {
    const xm = X(p.candado), k = muelle((t - p.en) / .45), sh = Math.sin((t - p.en) * 40) * 6 * Math.exp(-(t - p.en) * 6);
    s += `<g transform="translate(${xm + sh} ${y - 8}) scale(${k})"><path d="M-20 -22 v-16 a20 20 0 0 1 40 0 v16" fill="none" stroke="${TINTA}" stroke-width="16" stroke-linecap="round"/><path d="M-20 -22 v-16 a20 20 0 0 1 40 0 v16" fill="none" stroke="#8A98AB" stroke-width="6" stroke-linecap="round"/><rect x="-34" y="-26" width="68" height="56" rx="10" fill="#22304A" stroke="${INK}" stroke-width="6"/><rect x="-26" y="-20" width="52" height="10" rx="5" fill="#fff" opacity=".22"/><circle cx="0" cy="2" r="7" fill="#8CC5FF"/><path d="M0 4 v12" stroke="#8CC5FF" stroke-width="6" stroke-linecap="round"/></g>`;
  }
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${clamp(u / .12) * (1 - b)}`;
  d.innerHTML = `<div class="cuerpo" style="position:absolute;left:${x0}px;top:${y - 20}px;width:${x1 - x0}px;height:40px"></div><svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible"><defs><pattern id="p4raya" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="#D5DDE7"/><rect width="9" height="22" fill="#B7C4D4"/></pattern></defs>${s}</svg>${lab}`;
};

// ════════ plano: casa vista desde arriba con la zona de trabajo en azul. Pasos: { en, zona: 1 } (si no hay, sale a los 0,4 s)
// { x, y (esquina de arriba a la izquierda), ancho: 620, alto: 460, zona: { x, y, ancho, alto } en fracciones,
//   etiquetas: [arriba, abajo], muebles: true (para la zona por defecto, arriba a la izquierda) } ════════
PINTA.plano = function (e, d, t) {
  const u = t - e.ini, b = p4Sale(e, t), W = e.ancho || 620, H = e.alto || 460, x = e.x ?? 540 - W / 2, y = e.y ?? 800, m = muelle(u / .5);
  const Z = { x: 0, y: 0, ancho: .4, alto: .5, ...(e.zona || {}) }, zp = p4Pasos(e, t, p => p.zona).at(-1), kz = (e.pasos || []).some(p => p.zona) ? (zp ? out((t - zp.en) / .55) : 0) : out((u - .4) / .55);
  const zx = Z.x * W, zy = Z.y * H, zw = Z.ancho * W, zh = Z.alto * H, L = (d2, w = 3, c = P4.gris) => `<path d="${d2}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let s = `<rect width="${W}" height="${H}" fill="url(#p4suelo${e.id})"/>`;
  if (e.muebles !== false) {
    s += `<path d="M${W * .62} 0 V${H * .2} M${W * .62} ${H * .36} V${H * .55} H${W * .74} M${W * .88} ${H * .55} H${W}" stroke="${P4.gris}" stroke-width="10" fill="none"/>`;   // tabique del dormitorio con puerta
    s += `<rect x="${W * .7}" y="${H * .08}" width="${W * .24}" height="${H * .32}" rx="8" fill="#fff" stroke="${TINTA}" stroke-width="4"/><rect x="${W * .72}" y="${H * .1}" width="${W * .2}" height="${H * .07}" rx="6" fill="#DCEBFD" stroke="${TINTA}" stroke-width="3"/><path d="M${W * .7} ${H * .22} H${W * .94}" stroke="#8CC5FF" stroke-width="5"/>`;   // cama
    s += `<rect x="${W * .44}" y="${H * .62}" width="${W * .38}" height="${H * .2}" rx="14" fill="#E4ECF6" stroke="#C9D3E0" stroke-width="3"/>`;   // alfombra
    s += `<rect x="${W * .46}" y="${H * .84}" width="${W * .4}" height="${H * .12}" rx="10" fill="#8A98AB" stroke="${TINTA}" stroke-width="4"/><rect x="${W * .48}" y="${H * .86}" width="${W * .36}" height="${H * .05}" rx="6" fill="#B7C4D4"/>`;   // sofá
    s += `<rect x="${W * .025}" y="${H * .6}" width="${W * .09}" height="${H * .36}" rx="4" fill="#fff" stroke="${TINTA}" stroke-width="4"/><circle cx="${W * .07}" cy="${H * .7}" r="${W * .018}" fill="none" stroke="${P4.gris}" stroke-width="3"/><circle cx="${W * .07}" cy="${H * .8}" r="${W * .018}" fill="none" stroke="${P4.gris}" stroke-width="3"/>`;   // encimera
  }
  // zona de trabajo: barrido de izquierda a derecha, escritorio, silla y el monigote visto desde arriba
  s += `<clipPath id="p4zc${e.id}"><rect x="${zx}" y="${zy}" width="${zw * kz}" height="${zh}"/></clipPath><g clip-path="url(#p4zc${e.id})"><rect x="${zx}" y="${zy}" width="${zw}" height="${zh}" fill="${V3.azul}" opacity=".35"/>`;
  s += `<rect x="${zx + zw * .12}" y="${zy + zh * .1}" width="${zw * .62}" height="${zh * .24}" rx="6" fill="#fff" stroke="${TINTA}" stroke-width="4"/><rect x="${zx + zw * .3}" y="${zy + zh * .14}" width="${zw * .26}" height="${zh * .09}" rx="3" fill="#22304A"/>`;
  const fx = zx + zw * .43, fy = zy + zh * .5;
  s += `<rect x="${fx - zw * .11}" y="${fy + zh * .02}" width="${zw * .22}" height="${zh * .18}" rx="12" fill="#C9D3E0" stroke="${TINTA}" stroke-width="3"/><path d="M${fx - zw * .15} ${fy - zh * .02} L${fx - zw * .1} ${fy - zh * .15} M${fx + zw * .15} ${fy - zh * .02} L${fx + zw * .1} ${fy - zh * .15}" stroke="${TINTA}" stroke-width="13" stroke-linecap="round"/><path d="M${fx - zw * .15} ${fy - zh * .02} L${fx - zw * .1} ${fy - zh * .15} M${fx + zw * .15} ${fy - zh * .02} L${fx + zw * .1} ${fy - zh * .15}" stroke="${V3.marca}" stroke-width="7" stroke-linecap="round"/><rect x="${fx - zw * .17}" y="${fy - zh * .06}" width="${zw * .34}" height="${zh * .1}" rx="${zh * .05}" fill="${V3.marca}" stroke="${TINTA}" stroke-width="4"/><circle cx="${fx}" cy="${fy - zh * .02}" r="${zh * .06}" fill="#2B3648" stroke="${TINTA}" stroke-width="4"/></g>`;
  if (kz > 0) s += `<rect x="${zx + 3}" y="${zy + 3}" width="${Math.max(0, zw * kz - 6)}" height="${zh - 6}" fill="none" stroke="${V3.marca}" stroke-width="6" stroke-dasharray="18 12"/>`;
  // paredes: muro gris con canto negro y la puerta (hueco con su arco) abajo a la derecha
  const px = W * .9, pw = W * .08;
  s += `<path d="M${px} ${H} H0 V0 H${W} V${H} H${px + pw}" fill="none" stroke="${TINTA}" stroke-width="22" stroke-linejoin="round"/><path d="M${px} ${H} H0 V0 H${W} V${H} H${px + pw}" fill="none" stroke="#8A98AB" stroke-width="12" stroke-linejoin="round"/>`;
  s += L(`M${px} ${H} A${pw} ${pw} 0 0 1 ${px + pw} ${H - pw}`, 3) + L(`M${px + pw} ${H} V${H - pw}`, 4, TINTA);
  s += `<path d="M${W * .2} -1 H${W * .42}" stroke="#DCEBFD" stroke-width="10"/><path d="M${W * .2} -6 H${W * .42} M${W * .2} 5 H${W * .42}" stroke="${TINTA}" stroke-width="3"/>`;   // ventana
  const [eA, eB] = e.etiquetas || [], ke = clamp((u - .25) / .3), kz2 = clamp(kz * 2);
  d.style.cssText += `;left:${x}px;top:${y}px;width:${W}px;height:${H}px;opacity:${clamp(m * 2) * (1 - b)};transform:scale(${.85 + .15 * m}) rotate(${Math.sin(t * 1.2) * .3}deg)`;
  d.innerHTML = `<svg class="cuerpo" width="${W}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 18px 26px rgba(6,18,42,.28))"><defs><pattern id="p4suelo${e.id}" width="${W}" height="38" patternUnits="userSpaceOnUse"><rect width="${W}" height="38" fill="${P4.suelo}"/><path d="M0 37 H${W}" stroke="#DCE4EE" stroke-width="2"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${(i * 173 + 60) % W} 0 V37" stroke="#E4EAF2" stroke-width="2"/>`).join('')}</pattern></defs>${s}</svg>`
    + (eA ? `<div style="position:absolute;left:0;width:${W}px;bottom:${H + 26}px;text-align:center;font-family:M;font-size:${e.tam || 60}px;line-height:1;color:${TINTA};opacity:${ke}">${acentos(eA, V3.marca)}</div>` : '')
    + (eB ? `<div style="position:absolute;left:0;width:${W}px;top:${H + 26}px;text-align:center;font-family:M;font-size:${e.tam || 60}px;line-height:1;color:${V3.marca};opacity:${kz2}">${acentos(eB, TINTA)}</div>` : '');
};

// ════════ objeto: dibujos con su rótulo dentro (el texto no pisa nada porque es del propio objeto) ════════
// formas: caja · papelera · cajon · calendario · tique · sobre · factura · maquina · ordenador · estante · bano
// { forma, x, y (centro), tam (ancho en px), txt, cab (calendario: cabecera; factura: número), tamTxt, lleno (caja con papeles),
//   pdf (factura), anim: 'cae' | 'pop' | 'nada', giro }
// Pasos: { en, mueve: [x, y], dur: .7, arco: -160, gira } · { en, tiembla: 1 } · { en, txt } · { en, oculta: 1 }
//   · { en, gris: 1 } · { en, rompe: 1 } · { en, parte: { txt, hasta: [x, y], w } } (tique: un trozo azul se va)
const P4F = {
  caja: (o) => ({ vb: [300, 250], caja: [62, 128, 176, 78, 46], svg: `${o.lleno ? `<g transform="rotate(-8 120 70)"><rect x="80" y="20" width="80" height="96" fill="#fff" stroke="${TINTA}" stroke-width="5"/><path d="M92 44 h56 M92 62 h56 M92 80 h36" stroke="#9AA3AE" stroke-width="5"/></g><g transform="rotate(9 190 70)"><rect x="150" y="28" width="74" height="90" fill="#F4F7FA" stroke="${TINTA}" stroke-width="5"/><path d="M162 50 h50 M162 68 h50" stroke="#9AA3AE" stroke-width="5"/></g>` : ''}<path d="M30 92 L4 50 L58 40 L70 92 Z" fill="#C9D3E0" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M270 92 L296 50 L242 40 L230 92 Z" fill="#B7C4D4" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M30 92 H270 V236 H30 Z" fill="url(#p4carton)" stroke="${TINTA}" stroke-width="7" stroke-linejoin="round"/><path d="M30 92 H270 L256 112 H44 Z" fill="#5C6A7E" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/><path d="M150 112 V236" stroke="#8A98AB" stroke-width="3" opacity=".5"/><rect x="58" y="124" width="184" height="86" rx="6" fill="#fff" stroke="${TINTA}" stroke-width="5"/><path d="M58 124 h184" stroke="#8CC5FF" stroke-width="7"/>` }),
  papelera: () => ({ vb: [200, 240], svg: `<path d="M26 44 H174 L156 232 H44 Z" fill="url(#p4metal)" stroke="${TINTA}" stroke-width="7" stroke-linejoin="round"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${52 + i * 24} 64 L${56 + i * 22} 212" stroke="#22304A" stroke-width="8" stroke-linecap="round" opacity=".55"/>`).join('')}<ellipse cx="100" cy="44" rx="78" ry="16" fill="#22304A" stroke="${TINTA}" stroke-width="7"/><ellipse cx="100" cy="42" rx="64" ry="9" fill="#0B1A33"/>` }),
  cajon: () => ({ vb: [300, 260], caja: [50, 66, 200, 46, 34], svg: `<rect x="40" y="26" width="220" height="226" rx="8" fill="url(#p4metal)" stroke="${TINTA}" stroke-width="7"/><rect x="54" y="30" width="192" height="26" fill="#0B1A33"/><path d="M48 44 h204" stroke="#22304A" stroke-width="6"/><rect x="26" y="56" width="248" height="68" rx="8" fill="#E4EAF2" stroke="${TINTA}" stroke-width="7"/><rect x="56" y="140" width="188" height="44" rx="6" fill="#C9D3E0" stroke="${TINTA}" stroke-width="5"/><rect x="124" y="154" width="52" height="14" rx="7" fill="#22304A"/><rect x="56" y="196" width="188" height="44" rx="6" fill="#C9D3E0" stroke="${TINTA}" stroke-width="5"/><rect x="124" y="210" width="52" height="14" rx="7" fill="#22304A"/>` }),
  calendario: (o) => ({ vb: [220, 240], caja: [20, 92, 180, 128, 92], cab: [20, 34, 180, 46, 38], svg: `<rect x="14" y="26" width="192" height="206" rx="16" fill="#fff" stroke="${TINTA}" stroke-width="7"/><rect x="14" y="26" width="192" height="60" rx="14" fill="${V3.azul}" stroke="${TINTA}" stroke-width="7"/><rect x="14" y="66" width="192" height="20" fill="${V3.azul}"/><path d="M14 86 H206" stroke="${TINTA}" stroke-width="6"/>${[56, 110, 164].map(x => `<rect x="${x - 7}" y="10" width="14" height="34" rx="7" fill="#22304A" stroke="${TINTA}" stroke-width="4"/>`).join('')}<path d="M40 214 h140" stroke="#DCE4EE" stroke-width="4"/>` }),
  tique: () => ({ vb: [200, 260], caja: [14, 40, 172, 160, 58], svg: `<path d="M18 10 H182 V236 l-14 14 l-14 -14 l-14 14 l-14 -14 l-14 14 l-14 -14 l-14 14 l-14 -14 l-14 14 l-14 -14 l-14 14 l-14 -14 Z" fill="#fff" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M40 28 h120" stroke="#C9D3E0" stroke-width="6" stroke-dasharray="10 8"/><path d="M40 206 h120" stroke="#C9D3E0" stroke-width="6" stroke-dasharray="10 8"/>` }),
  sobre: () => ({ vb: [240, 170], caja: [30, 98, 180, 60, 46], svg: `<rect x="10" y="10" width="220" height="150" rx="10" fill="#fff" stroke="${TINTA}" stroke-width="7"/><path d="M14 16 L120 92 L226 16" fill="#EAF2FF" stroke="${TINTA}" stroke-width="7" stroke-linejoin="round"/>` }),
  factura: (o) => ({ vb: [220, 290], caja: [26, 110, 168, 120, 36], cab: [26, 66, 168, 40, 30], svg: `<path d="M12 10 H170 L208 48 V280 H12 Z" fill="#F9FBFE" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M170 10 V48 H208" fill="#C9D9EC" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/><rect x="26" y="22" width="120" height="34" rx="7" fill="${V3.marca}"/><path d="M40 39 h92" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M30 246 h160" stroke="${TINTA}" stroke-width="4"/>${o.pdf ? `<rect x="122" y="252" width="74" height="22" rx="5" fill="#22304A"/>` : ''}` }),
  maquina: (o, t) => ({ vb: [320, 240], svg: `<rect x="16" y="120" width="288" height="30" rx="6" fill="url(#p4metal)" stroke="${TINTA}" stroke-width="7"/><path d="M40 150 L30 234 M280 150 L290 234 M44 200 H276" stroke="${TINTA}" stroke-width="10" stroke-linecap="round"/><path d="M40 150 L30 234 M280 150 L290 234" stroke="#8A98AB" stroke-width="4" stroke-linecap="round"/><g transform="translate(160 112) rotate(${t * 400})"><circle r="62" fill="#DCE4EE" stroke="${TINTA}" stroke-width="6"/>${[...Array(16)].map((_, i) => `<path d="M0 -62 l7 -10 l5 12" fill="#DCE4EE" stroke="${TINTA}" stroke-width="3" transform="rotate(${i * 22.5})"/>`).join('')}<circle r="12" fill="#22304A"/></g><rect x="16" y="112" width="288" height="12" fill="url(#p4metal)"/><path d="M86 44 Q160 18 234 44" fill="none" stroke="${TINTA}" stroke-width="7" stroke-linecap="round"/><path d="M160 26 V8" stroke="${TINTA}" stroke-width="7"/><rect x="40" y="150" width="70" height="40" rx="8" fill="${V3.azul}" stroke="${TINTA}" stroke-width="6"/><circle cx="58" cy="170" r="8" fill="#fff"/>` }),
  ordenador: () => ({ vb: [300, 260], svg: `<rect x="20" y="10" width="260" height="168" rx="14" fill="#22304A" stroke="${TINTA}" stroke-width="7"/><rect x="36" y="26" width="228" height="132" rx="6" fill="url(#p4pantalla)"/><path d="M56 56 h120 M56 82 h170 M56 108 h90" stroke="#8CC5FF" stroke-width="9" stroke-linecap="round" opacity=".8"/><path d="M130 178 L120 214 H180 L170 178" fill="#8A98AB" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><rect x="40" y="222" width="220" height="30" rx="8" fill="#DCE4EE" stroke="${TINTA}" stroke-width="6"/><path d="M58 237 h184" stroke="#8A98AB" stroke-width="5" stroke-dasharray="12 6"/>` }),
  estante: () => ({ vb: [420, 90], svg: `<path d="M60 40 V84 L100 40 M360 40 V84 L320 40" stroke="${TINTA}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="20" width="408" height="26" rx="6" fill="url(#p4metal)" stroke="${TINTA}" stroke-width="7"/>` }),
  bano: () => ({ vb: [360, 300], svg: `<rect x="10" y="10" width="340" height="280" rx="6" fill="#F4F7FA" stroke="#C9D3E0" stroke-width="4"/>${[...Array(8)].map((_, i) => `<path d="M10 ${40 + i * 34} H350" stroke="#DCE4EE" stroke-width="3"/>`).join('')}${[...Array(9)].map((_, i) => `<path d="M${46 + i * 38} 10 V180" stroke="#DCE4EE" stroke-width="3"/>`).join('')}<path d="M20 180 H340 V214 Q340 270 280 270 H80 Q20 270 20 214 Z" fill="#fff" stroke="${TINTA}" stroke-width="7" stroke-linejoin="round"/><path d="M40 196 H320" stroke="#8CC5FF" stroke-width="8" stroke-linecap="round"/><path d="M290 180 V120 Q290 96 266 96 H244" fill="none" stroke="${TINTA}" stroke-width="8" stroke-linecap="round"/><path d="M226 92 h36 l-6 14 h-24 Z" fill="#8A98AB" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/><path d="M80 270 v18 M280 270 v18" stroke="${TINTA}" stroke-width="8" stroke-linecap="round"/>` }),
};
const P4DEFS = `<defs><linearGradient id="p4carton" x2="0" y2="1"><stop offset="0" stop-color="#C3CEDC"/><stop offset="1" stop-color="#97A6BA"/></linearGradient><linearGradient id="p4metal" x2="1" y2="1"><stop offset="0" stop-color="#D5DDE7"/><stop offset=".5" stop-color="#A7B4C4"/><stop offset="1" stop-color="#7D8CA0"/></linearGradient><linearGradient id="p4pantalla" x2="0" y2="1"><stop offset="0" stop-color="#173561"/><stop offset="1" stop-color="#0B1A33"/></linearGradient></defs>`;
PINTA.objeto = function (e, d, t) {
  const u = t - e.ini, b = p4Sale(e, t), F = P4F[e.forma](e, t), [vw, vh] = F.vb, w = e.tam || 260, sc = w / vw, h = vh * sc;
  let x = e.x ?? 540, y = e.y ?? 1100, rot = (e.giro || 0) + vivo(t, 5 + (e.semilla || 0)) * .4, sy = 1, esc = 1, op = 1, prev = [x, y];
  const m = e.anim === 'nada' ? 1 : muelle(u / .45);
  if (e.anim === 'cae') { const k = clamp(u / .32); y -= (1 - k * k) * Math.min(900, Math.max(140, y - h / 2 - 430)); if (u > .32) sy = 1 - Math.sin((u - .32) * 20) * Math.exp(-(u - .32) * 7) * .14; esc = 1; prev = [e.x, e.y]; }
  else esc = .4 + .6 * m;
  for (const p of p4Pasos(e, t, p => p.mueve)) {
    const k = ease((t - p.en) / (p.dur ?? .7)), [hx, hy] = p.mueve;
    x = lerp(prev[0], hx, k); y = lerp(prev[1], hy, k) + (p.arco ?? -160) * 4 * k * (1 - k); rot += (p.gira ?? 0) * k + Math.sin(k * Math.PI) * (p.vaiven ?? 8); prev = [hx, hy];
  }
  const tb = p4Pasos(e, t, p => p.tiembla).at(-1); if (tb) x += Math.sin((t - tb.en) * 60) * 12 * Math.exp(-(t - tb.en) * 7);
  const oc = p4Pasos(e, t, p => p.oculta).at(-1); if (oc) { const k = ease((t - oc.en) / .3); esc *= 1 - .45 * k; op *= 1 - k; }
  const gr = p4Pasos(e, t, p => p.gris).at(-1), kg = gr ? clamp((t - gr.en) / .3) : 0;
  const tc = p4Pasos(e, t, p => p.txt != null).at(-1), txt = tc ? tc.txt : e.txt, ktx = tc ? 1 + .18 * Math.exp(-(t - tc.en) * 9) : 1;
  const pa = p4Pasos(e, t, p => p.parte).at(-1), ro = p4Pasos(e, t, p => p.rompe).at(-1);
  const rotulo = (box, s2, color, k2 = 1) => { if (!box || !s2) return ''; const [bx, by, bw, bh, ft] = box; return `<div style="position:absolute;left:${bx * sc}px;top:${by * sc}px;width:${bw * sc}px;height:${bh * sc}px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:M;font-size:${(e.tamTxt || ft) * sc}px;line-height:.98;color:${color};transform:scale(${k2})"><div>${acentos(String(s2), V3.marca)}</div></div>`; };
  const dentro = `<svg class="cuerpo" viewBox="0 0 ${vw} ${vh}" width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible">${P4DEFS}<g style="filter:drop-shadow(6px 10px 0 rgba(11,26,51,.18))">${F.svg}</g><g opacity=".18" filter="url(#cera)">${F.svg.replace(/fill="(#[0-9A-Fa-f]{6}|url\(#[^)]+\))"/g, 'fill="#fff"')}</g></svg>`
    + rotulo(F.cab, e.cab, e.forma === 'calendario' ? '#fff' : TINTA) + rotulo(F.caja, txt, TINTA, ktx)
    + (e.forma === 'factura' && e.pdf ? `<div class="nocuenta" style="position:absolute;left:${122 * sc}px;top:${252 * sc}px;width:${74 * sc}px;height:${22 * sc}px;line-height:${22 * sc}px;text-align:center;font-weight:800;font-size:${17 * sc}px;color:#fff">PDF</div>` : '');
  let html;
  if (ro) {   // se rompe en dos mitades por una línea en zigzag
    const k = out((t - ro.en) / .7), zz = [...Array(9)].map((_, i) => `${48 + (i % 2 ? 6 : -6)}% ${i * 12.5}%`).join(','), zzR = [...Array(9)].map((_, i) => `${48 + (i % 2 ? 6 : -6)}% ${(8 - i) * 12.5}%`).join(',');
    html = `<div style="position:absolute;inset:0;clip-path:polygon(0 0,${zz},0 100%);transform-origin:20% 100%;transform:translate(${-50 * k}px,${50 * k}px) rotate(${-14 * k}deg)">${dentro}</div><div style="position:absolute;inset:0;clip-path:polygon(100% 0,100% 100%,${zzR});transform-origin:80% 100%;transform:translate(${50 * k}px,${60 * k}px) rotate(${15 * k}deg)">${dentro}</div>`;
  } else html = `<div style="position:absolute;inset:0;${pa ? 'clip-path:polygon(0 0,100% 0,100% 62%,90% 66%,80% 62%,72% 70%,64% 66%,62% 100%,0 100%)' : ''}">${dentro}</div>`;
  let trozo = '';
  if (pa) {   // el trozo azul sale de la esquina y vuela a «hasta» (coordenadas de la pantalla)
    const P = pa.parte, k = ease((t - pa.en - .15) / (P.dur ?? .8)), fw = (P.w || 150), fh = fw * .78, sx0 = x + w * .32, sy0 = y + h * .3, [hx, hy] = P.hasta || [sx0 + 200, sy0], tx = lerp(sx0, hx, k), ty = lerp(sy0, hy, k) + (P.arco ?? -140) * 4 * k * (1 - k), sal = muelle((t - pa.en) / .4);
    trozo = `<div style="position:absolute;left:${tx - fw / 2 - (x - w / 2)}px;top:${ty - fh / 2 - (y - h / 2)}px;width:${fw}px;height:${fh}px;transform:rotate(${-6 + Math.sin(k * Math.PI) * 14}deg) scale(${.5 + .5 * sal})"><svg class="cuerpo" width="${fw}" height="${fh}" viewBox="0 0 100 78" preserveAspectRatio="none" style="position:absolute;inset:0;overflow:visible;filter:drop-shadow(5px 8px 0 rgba(11,26,51,.2))"><path d="M4 6 L28 2 L40 9 L58 3 L74 8 L96 4 L94 74 H6 Z" fill="${V3.azul}" stroke="${TINTA}" stroke-width="3.5" stroke-linejoin="round"/></svg><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:M;font-size:${fh * .5}px;color:#fff">${acentos(P.txt || '', '#fff')}</div></div>`;
  }
  d.style.cssText += `;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;opacity:${clamp(m * 2) * op * (1 - b)}`;
  d.innerHTML = `<div style="position:absolute;inset:0;transform-origin:50% 90%;transform:rotate(${rot}deg) scale(${e.anim === 'cae' ? 1 / sy : esc},${e.anim === 'cae' ? sy * esc : esc});filter:grayscale(${kg}) brightness(${1 - .1 * kg})${pa ? ' grayscale(1) brightness(.92)' : ''}">${html}</div>${trozo}`;
};

// ════════ apunte: hoja de libreta donde se escriben cuentas a mano. Pasos: { en, escribe: "texto", tam, color, dura, centro }
//   · { en, tacha: i } (tacha lo marcado con [[…]] en la línea i de la hoja actual, o la línea entera; { entera: true } la fuerza)
//   · { en, rodea: i } (círculo azul alrededor de la línea i) · { en, limpia: 1 } (se borra y empieza hoja nueva)
// { x, y (esquina de arriba a la izquierda), w: 820, alto: 420, tam: 66, giro, titulo } · **texto** = azul Nokfi ════════
PINTA.apunte = function (e, d, t) {
  const u = t - e.ini, b = p4Sale(e, t), m = muelle(u / .45), w = e.w || 820, H = e.alto || 420, tam = e.tam || 66, lh = Math.round(tam * 1.3), top0 = e.titulo ? 40 + tam * .9 : 34;
  const pasos = (e.pasos || []).filter(p => p.en <= t), lim = pasos.filter(p => p.limpia).at(-1), lim0 = lim ? lim.en : -1;
  const hoja = (desde, hasta) => (e.pasos || []).filter(p => p.en >= desde && p.en < hasta && p.en <= t);
  const pinta = (ps, opH) => {
    const lins = ps.filter(p => p.escribe != null); let h = '', s = '';
    lins.forEach((p, i) => {
      const n = p.escribe.replace(/\[\[|\]\]|\*\*/g, '').length, k = clamp((t - p.en) / (p.dura ?? Math.min(.9, .035 * n + .2))), tt = p.tam || tam;
      const html = acentos(p.escribe.replace(/\[\[(.+?)\]\]/g, '<span class="p4t">$1</span>'), V3.marca);
      h += `<div class="p4l" style="position:absolute;left:${p.centro ? 0 : 66}px;${p.centro ? `width:${w}px;text-align:center;` : ''}top:${top0 + i * lh + (lh - tt * 1.05) / 2 + (p.dy || 0)}px;white-space:nowrap;font-family:M;font-size:${tt}px;line-height:1.05;color:${col(p.color || TINTA)}"><span class="p4i" style="display:inline-block;clip-path:inset(-20px ${(1 - k) * 100}% -20px -20px)">${html}</span></div>`;
    });
    return { h, lins };
  };
  const ahora = pinta(hoja(lim0, 1e9), 1), antes = lim ? pinta(hoja(-1, lim0), 1) : null, kl = lim ? ease((t - lim.en) / .3) : 1;
  let rayas = ''; for (let yy = top0 + lh - 6; yy < H - 10; yy += lh) rayas += `<path d="M18 ${yy} H${w - 18}" stroke="#C9DDF5" stroke-width="3"/>`;
  d.style.cssText += `;left:${e.x ?? 540 - w / 2}px;top:${e.y ?? 700}px;width:${w}px;height:${H}px;opacity:${clamp(m * 2) * (1 - b)};transform:rotate(${(e.giro ?? -1) + (1 - m) * 4}deg) scale(${.85 + .15 * m})`;
  d.innerHTML = `<div class="cuerpo" style="position:absolute;inset:0;border-radius:6px 6px 10px 14px;background:linear-gradient(#FFFFFF,#F1F5FA);border:5px solid ${TINTA};box-shadow:8px 12px 0 rgba(11,26,51,.16)"><svg width="${w}" height="${H}" style="position:absolute;left:-5px;top:-5px">${rayas}<path d="M50 0 V${H}" stroke="#8CC5FF" stroke-width="3"/></svg><div style="position:absolute;inset:0;background:url(RECURSOS/texturas/grano.png) 0 0/1080px 1920px;opacity:.5"></div></div>`
    + (e.titulo ? `<div style="position:absolute;left:66px;top:14px;font-family:M;font-size:${tam * .75}px;color:${V3.marca}">${acentos(e.titulo, TINTA)}</div>` : '')
    + (antes && kl < 1 ? `<div style="position:absolute;inset:0;opacity:${1 - kl};transform:translateY(${-30 * kl}px)">${antes.h}</div>` : '')
    + `<div class="p4ahora" style="position:absolute;inset:0">${lim && kl < 1 ? '' : ahora.h}</div><svg class="p4tx" width="${w}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible"></svg>`;
  // tachas y círculos: se miden sobre el texto ya colocado
  // (offsetLeft/offsetTop: posición en la hoja sin el giro ni la cámara)
  const Ls = d.querySelectorAll('.p4ahora .p4l'), pasosH = hoja(lim0, 1e9), cen = (L, el) => [L.offsetLeft + el.offsetLeft + el.offsetWidth / 2, L.offsetTop + el.offsetTop + el.offsetHeight / 2];
  let sv = '';
  for (const p of pasosH.filter(p => p.tacha != null)) for (const i of [].concat(p.tacha)) {
    const L = Ls[i]; if (!L) continue; const sp = !p.entera && L.querySelector('.p4t'), el = sp || L.querySelector('.p4i'), k = out((t - p.en) / .3);
    const anc = el.offsetWidth, [cx, cy] = cen(L, el); (sp || L).style.opacity = 1 - .45 * k;
    sv += p4Raya(cx - anc / 2 - 12, cx + anc / 2 + 12, cy + 4, k, Math.max(10, tam * .2), P4.tacha, i * 3);
  }
  for (const p of pasosH.filter(p => p.rodea != null)) {
    const L = Ls[p.rodea]; if (!L) continue; const el = L.querySelector('.p4t') || L.querySelector('.p4i'), [cx, cy] = cen(L, el), rx = el.offsetWidth / 2 + 46, ry = el.offsetHeight / 2 + 16;
    sv += tr(`M${cx - rx} ${cy} C${cx - rx} ${cy - ry * 1.35} ${cx + rx} ${cy - ry * 1.35} ${cx + rx} ${cy} C${cx + rx} ${cy + ry * 1.35} ${cx - rx * .9} ${cy + ry * 1.4} ${cx - rx * 1.05} ${cy - ry * .3}`, V3.azul, 9, t - p.en, 0);
  }
  d.querySelector('.p4tx').innerHTML = sv;
};

// ════════ tacha con «rect»: [x, y, w, h] en la pantalla (sirve para bocadillos y para varias cosas a la vez); forma: 'raya' | 'cruz' ════════
const tachaP4 = PINTA.tacha;
PINTA.tacha = function (e, d, t) {
  if (!e.rect) return tachaP4(e, d, t);
  const [x, y, w, h] = e.rect, k = out((t - e.ini) / .35), b = p4Sale(e, t, .2), c = col(e.color || P4.tacha), g = e.grosor || 16;
  let s = e.forma === 'cruz' ? `<path d="M8 8 L${8 + (w - 16) * clamp(k * 2)} ${8 + (h - 16) * clamp(k * 2)}" stroke="${c}" stroke-width="${g}" stroke-linecap="round"/>${k > .5 ? `<path d="M${w - 8} 8 L${w - 8 - (w - 16) * clamp(k * 2 - 1)} ${8 + (h - 16) * clamp(k * 2 - 1)}" stroke="${c}" stroke-width="${g}" stroke-linecap="round"/>` : ''}` : p4Raya(0, w, h / 2, k, g, c, 5);
  d.style.cssText += `;left:${x}px;top:${y}px;width:${w}px;height:${h}px;opacity:${1 - b}`;
  d.innerHTML = `<svg width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible">${s}</svg>`;
};

// ════════ monigote: casco (complementos: ["casco"]) y un objeto en la mano (lleva: camara · diccionario · carpeta · sierra · tijeras;
// mano: 'izq' por defecto | 'der'). Lo llama PINTA.palito de piezas/con-voz/v1.js solo si el guion los pide. ════════
window.palitoExtra = (e, P, { mI, mD, Y, t }) => {
  const C = TINTA, co = e.complementos || [];
  let cabeza = '', mano = '';
  if (co.includes('casco')) cabeza = `<path d="M-64 ${Y - 18} Q-62 ${Y - 86} 0 ${Y - 88} Q62 ${Y - 86} 64 ${Y - 18} Z" fill="${V3.azul}"/><path d="M-64 ${Y - 18} Q-62 ${Y - 86} 0 ${Y - 88} Q62 ${Y - 86} 64 ${Y - 18} Z" fill="#fff" opacity=".22" filter="url(#cera)"/><path d="M-64 ${Y - 18} Q-62 ${Y - 86} 0 ${Y - 88} Q62 ${Y - 86} 64 ${Y - 18} Z" fill="none" stroke="${C}" stroke-width="8" stroke-linejoin="round"/><path d="M-12 ${Y - 86} h24 v-6 h-24 Z M0 ${Y - 86} V${Y - 22}" stroke="${C}" stroke-width="6" fill="none"/><path d="M-82 ${Y - 16} H82" stroke="${C}" stroke-width="16" stroke-linecap="round"/><path d="M-80 ${Y - 17} H80" stroke="${V3.marca}" stroke-width="7" stroke-linecap="round"/><path d="M-38 ${Y - 62} q10 -12 26 -16" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const [hx, hy] = e.mano === 'der' ? mD : mI, lado = e.mano === 'der' ? 1 : -1;
  const OBJ = {
    camara: `<rect x="-38" y="-24" width="76" height="52" rx="10" fill="#22304A" stroke="${C}" stroke-width="6"/><rect x="-18" y="-36" width="28" height="14" rx="4" fill="#22304A" stroke="${C}" stroke-width="5"/><circle cx="4" cy="2" r="18" fill="#8CC5FF" stroke="${C}" stroke-width="6"/><circle cx="4" cy="2" r="7" fill="#0B1A33"/><circle cx="-1" cy="-3" r="3" fill="#fff"/><rect x="22" y="-18" width="10" height="7" rx="2" fill="#fff" opacity=".6"/>`,
    diccionario: `<rect x="-30" y="-44" width="60" height="80" rx="6" fill="${V3.marca}" stroke="${C}" stroke-width="6"/><rect x="22" y="-38" width="10" height="70" fill="#fff" stroke="${C}" stroke-width="3"/><path d="M-22 -44 V36" stroke="#0B1A33" stroke-width="6"/><rect x="-12" y="-26" width="28" height="14" rx="3" fill="#fff" opacity=".85"/>`,
    carpeta: `<path d="M-44 -30 h32 l8 -10 h48 v76 h-88 Z" fill="${V3.marca}" stroke="${C}" stroke-width="6" stroke-linejoin="round"/><rect x="-32" y="-46" width="64" height="40" fill="#fff" stroke="${C}" stroke-width="4"/><path d="M-44 -18 h88 v54 h-88 Z" fill="${V3.azul}" stroke="${C}" stroke-width="6" stroke-linejoin="round"/>`,
    sierra: `<g transform="scale(${-lado} 1)"><path d="M-10 -18 L120 -6 L120 22 L-10 22 Z" fill="#DCE4EE" stroke="${C}" stroke-width="6" stroke-linejoin="round"/><path d="M0 22 ${[...Array(10)].map((_, i) => `l6 9 l6 -9`).join(' ')}" fill="#DCE4EE" stroke="${C}" stroke-width="4" stroke-linejoin="round"/><path d="M8 -8 L110 2" stroke="#fff" stroke-width="5" opacity=".7"/><rect x="-46" y="-26" width="44" height="54" rx="14" fill="${V3.azul}" stroke="${C}" stroke-width="6"/><rect x="-36" y="-12" width="24" height="24" rx="8" fill="#fff" stroke="${C}" stroke-width="4"/></g>`,
    tijeras: `<g transform="rotate(${lado * 30 + Math.sin(t * 6) * 6})"><path d="M-6 -8 L-14 -80 L2 -12 Z" fill="#DCE4EE" stroke="${C}" stroke-width="5" stroke-linejoin="round"/><path d="M6 -8 L16 -80 L-2 -12 Z" fill="#C9D3E0" stroke="${C}" stroke-width="5" stroke-linejoin="round"/><circle cx="-14" cy="10" r="13" fill="none" stroke="${C}" stroke-width="12"/><circle cx="-14" cy="10" r="13" fill="none" stroke="${V3.azul}" stroke-width="6"/><circle cx="14" cy="10" r="13" fill="none" stroke="${C}" stroke-width="12"/><circle cx="14" cy="10" r="13" fill="none" stroke="${V3.azul}" stroke-width="6"/><circle r="4" fill="#0B1A33"/></g>`,
  };
  if (e.lleva && OBJ[e.lleva]) mano = `<g transform="translate(${hx} ${hy + 8})">${OBJ[e.lleva]}</g>`;
  return { cabeza, mano };
};

// Orden: lo que se lee, delante (como en piezas/con-voz/v1.js).
D.els.forEach((e, i) => { if (['opciones', 'apunte', 'linea'].includes(e.tipo)) NODO[e.id].style.zIndex = 500 + i; });
