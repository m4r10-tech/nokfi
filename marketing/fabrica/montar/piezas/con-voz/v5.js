// Piezas de los planes del lote 11 (IA de Nokfi, ronda 5: r034, r037, r038, r040, r041; 2026-12-06). Se cargan detrás de
// piezas/con-voz/v4.js con "piezas": "v3". Solo cambian algo si el guion usa los parámetros nuevos:
//   · opciones: pasos { activa: i } (casilla iluminada sin ✓ que pasa de una a otra), { buena: [i…] } (varias con ✓),
//     { apaga: 1 } (todas vuelven a blanco), { golpe: i | [i…] } (bote suave al nombrarla);
//   · objeto forma «calculadora» (el rótulo txt va en la pantalla);
//   · hojaCalculo (tipo nuevo): hoja de cálculo azul con cuadrícula blanca que se alarga, foco, total que cambia, fórmula;
//   · mesa con papel: true (pilas de facturas en vez de billetes; desorden; pilas[].grises);
//   · movil con pantallas (subir · nube con contador) y notis con { icono: 'pregunta', ok: en } (✓ azul).
const p5Mezcla = (a, b, k) => { const h = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(k)))).join(',')})`; };
const p5Ok = (s, k) => k > 0 ? `<svg width="${s}" height="${s}" viewBox="0 0 90 90" style="transform:scale(${k})"><circle cx="45" cy="45" r="40" fill="#fff" stroke="#0B1A33" stroke-width="5"/><path d="M26 47 l13 13 l25 -29" stroke="#1456A2" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '';

// ════════ opciones con luz que pasa de una tarjeta a otra ════════
const opcionesP4 = PINTA.opciones;
const p5Luz = (p) => p.apaga ? [] : p.activa != null ? [].concat(p.activa) : [].concat(p.buena);
PINTA.opciones = function (e, d, t) {
  const ps = e.pasos || [];
  if (!ps.some(p => p.activa != null || p.apaga || p.golpe != null || Array.isArray(p.buena))) return opcionesP4(e, d, t);
  const n = e.items.length, fila = !!e.fila, W = e.w || (fila ? 960 : 860), x0 = e.x ?? (540 - W / 2), hueco = e.hueco ?? (fila ? 20 : 30);
  const wc = fila ? (W - hueco * (n - 1)) / n : W, hc = e.alto || (fila ? 210 : 170), tam = e.tam || (fila ? 58 : 64), y0 = e.y0 ?? e.y ?? 700, b = p4Sale(e, t);
  const tachadas = new Map(); for (const p of p4Pasos(e, t, p => p.tacha != null)) for (const i of [].concat(p.tacha)) if (!tachadas.has(i)) tachadas.set(i, p.en);
  const L = ps.filter(p => p.activa != null || p.buena != null || p.apaga), c = L.filter(p => t >= p.en).length - 1, cur = L[c], prev = L[c - 1];
  const desde = (i, f) => { let k = c; while (k > 0 && f(L[k - 1]) && p5Luz(L[k - 1]).includes(i)) k--; return L[k].en; };
  const hayLuz = cur && p5Luz(cur).length;
  let h = '';
  e.items.forEach((txt, i) => {
    const x = fila ? x0 + i * (wc + hueco) : x0, y = fila ? y0 : y0 + i * (hc + hueco), m = muelle((t - e.ini - i * .15) / .5);
    const te = tachadas.get(i), kt = te != null ? out((t - te) / .3) : 0, enCur = cur && p5Luz(cur).includes(i);
    let lvl = 0, kb = 0, kc = 0;
    if (enCur) { const s = desde(i, () => true); lvl = clamp((t - s) / .22); kb = muelle((t - s) / .5); if (cur.buena != null) kc = muelle((t - desde(i, p => p.buena != null)) / .5); }
    else if (prev && p5Luz(prev).includes(i)) { lvl = 1 - clamp((t - cur.en) / .3); kb = lvl; }
    const gp = p4Pasos(e, t, p => p.golpe != null && [].concat(p.golpe).includes(i)).at(-1), kg = gp ? Math.sin(Math.PI * clamp((t - gp.en) / .35)) : 0;
    const op = clamp(m * 3) * (te != null ? 1 - .6 * ease((t - te - .3) / .25) : 1) * (hayLuz && !enCur && te == null && e.apagaResto ? .45 : 1);
    const [cab, ...resto] = String(txt).split('\n'), mm = cab.match(/^(\S{1,3}) · (.+)$/), letra = mm ? mm[1] : null, texto = mm ? mm[2] : cab;
    const colT = p5Mezcla(V3.marino, '#FFFFFF', lvl), col2 = p5Mezcla('#33455F', '#DCEBFD', lvl), acT = lvl > .5 ? '#fff' : V3.marca;
    const brillo = `<i style="position:absolute;top:0;bottom:0;left:${((t * .5 + i * .3) % 1.8) * 100 - 40}%;width:14%;background:linear-gradient(100deg,transparent,rgba(255,255,255,${lerp(.85, .3, lvl)}),transparent)"></i>`;
    const badge = letra ? `<div style="flex:none;width:${hc * .56}px;height:${hc * .56}px;border-radius:50%;background:${lvl > .5 ? '#fff' : 'linear-gradient(#173561,#0B1A33)'};color:${lvl > .5 ? '#1456A2' : '#fff'};font-weight:800;font-size:${hc * .32}px;line-height:${hc * .56}px;text-align:center;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)">${letra}</div>` : '';
    const cuerpoTxt = `<div style="${fila ? 'text-align:center' : ''}"><div style="font-weight:800;font-size:${tam}px;line-height:1.05;letter-spacing:-.02em;color:${colT}">${acentos(texto, acT)}</div>${resto.length ? `<div style="font-weight:600;font-size:${Math.round(tam * .62)}px;line-height:1.15;margin-top:6px;color:${col2}">${acentos(resto.join('<br>'), acT)}</div>` : ''}</div>`;
    const yT = hc / 2, ancho = wc - (letra ? hc * .56 + 70 : 40);
    h += `<div style="position:absolute;left:${x}px;top:${y}px;width:${wc}px;height:${hc}px;opacity:${op};transform-origin:50% 50%;transform:translateX(${(1 - m) * 760}px) scale(${1 + (fila ? .03 : .06) * kb + .06 * kg}) rotate(${(e.giros?.[i] ?? 0) + Math.sin(t * 1.6 + i) * .25}deg)">
      <div class="cuerpo" style="position:absolute;inset:0;border-radius:24px;overflow:hidden;background:linear-gradient(#FFFFFF,#E7EEF8);border:5px solid ${p5Mezcla('#0B1A33', '#8CC5FF', lvl)};box-shadow:0 18px 40px rgba(2,8,20,.45)${lvl > 0 ? `,0 0 ${(44 + 18 * Math.sin(t * 5)) * lvl}px rgba(140,197,255,${.8 * lvl})` : ''},inset 0 -7px 0 rgba(11,26,51,.12)"><div style="position:absolute;inset:0;background:${P4.azulG};opacity:${lvl}"></div>${brillo}</div>
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:${fila ? 'center' : 'flex-start'};gap:28px;padding:0 ${fila ? 12 : 30}px">${badge}${cuerpoTxt}</div>
      ${kt ? `<svg width="${wc}" height="${hc}" style="position:absolute;left:0;top:0;overflow:visible">${p4Raya(letra && !fila ? hc * .56 + 40 : 22, letra && !fila ? hc * .56 + 40 + ancho : wc - 22, yT, kt, 18, P4.tacha, i * 7)}</svg>` : ''}
      ${kc > 0 ? `<div style="position:absolute;right:${fila ? wc / 2 - 45 : 26}px;top:${fila ? -58 : hc / 2 - 45}px;width:90px;height:90px">${p5Ok(90, kc)}</div>` : ''}
    </div>`;
  });
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${1 - b}`;
  d.innerHTML = h;
};

// ════════ objeto forma «calculadora»: el rótulo (txt) va en la pantalla; tamTxt para cifras largas ════════
P4F.calculadora = () => ({ vb: [240, 330], caja: [34, 34, 172, 70, 54], svg: `<rect x="8" y="8" width="224" height="314" rx="30" fill="url(#p4pantalla)" stroke="${TINTA}" stroke-width="8"/><rect x="28" y="28" width="184" height="82" rx="12" fill="#EAF2FF" stroke="${TINTA}" stroke-width="6"/>${[0, 1, 2, 3].map(f => [0, 1, 2, 3].map(c => `<rect x="${30 + c * 46}" y="${132 + f * 46}" width="36" height="36" rx="9" fill="${c === 3 ? '#2F7FE0' : '#DCE4EE'}" stroke="${TINTA}" stroke-width="4"/>`).join('')).join('')}<path d="M40 40 h40" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>` });

// ════════ hojaCalculo: hoja de cálculo dibujada (cuadrícula blanca sobre azul; sin marcas) ════════
// { x: 160, y: 640, w: 760, nFilas: 8 (filas al empezar; «filas» no: con-voz.mjs la trata como lista de pasos), alto: 62 (alto de fila), cols: ['Producto', 'Uds.', 'Importe'], anchos: [1.6, .7, 1],
//   datos: [[…], …] (si faltan, filas «Producto n» inventadas), total: '12.480,50 €', tam: 34, altoMax: 860 (alto máximo al alargarse) }
// Pasos: { en, alarga: n } (la hoja crece hacia abajo hasta n filas; las que no caben se ven como barras) ·
//   { en, foco: [desde, hasta], txt: 'solo mira esto' } (el resto se oscurece) · { en, foco: null } ·
//   { en, total: '…' } (el total cambia y tiembla) · { en, ok: 1 } (✓ junto al total) · { en, formula: '=SUMA(B2:B2000)' } (se escribe arriba)
PINTA.hojaCalculo = function (e, d, t) {
  const u = t - e.ini, b = p4Sale(e, t), m = muelle(u / .5), W = e.w || 760, x = e.x ?? (540 - W / 2), y = e.y ?? 640, tam = e.tam || 34;
  const cols = e.cols || ['Producto', 'Uds.', 'Importe'], an = e.anchos || [1.6, .7, 1], sA = an.reduce((s, v) => s + v, 0), cw = an.map(v => (W - 70) * v / sA);
  const fAl = p4Pasos(e, t, p => p.alarga != null), n0 = e.nFilas || 8, a1 = fAl.at(-1), a0 = fAl.at(-2);
  const nF = a1 ? lerp(a0 ? a0.alarga : n0, a1.alarga, out((t - a1.en) / 1.1)) : n0, h0 = e.alto || 62, hMax = e.altoMax || 860;
  const hCab = h0, hFx = 70, hTot = h0 * 1.1, hF = Math.min(h0, (hMax - hCab - hFx - hTot) / nF), N = Math.ceil(nF), H = hFx + hCab + hF * nF + hTot;
  const fx = p4Pasos(e, t, p => p.formula != null).at(-1), fxN = fx ? Math.floor(clamp((t - fx.en) / Math.max(.4, fx.formula.length * .05)) * fx.formula.length) : 0;
  const to = p4Pasos(e, t, p => p.total != null).at(-1), total = to ? to.total : e.total, kTo = to ? Math.exp(-(t - to.en) * 6) : 0, tie = to && to.quieto ? 0 : Math.sin((t - (to?.en || 0)) * 55) * 10 * kTo;
  const ok = p4Pasos(e, t, p => p.ok).at(-1), kOk = ok ? muelle((t - ok.en) / .5) : 0;
  const fo = p4Pasos(e, t, p => p.foco !== undefined).at(-1), kFo = fo && fo.foco ? out((t - fo.en) / .4) : 0;
  const yF = (i) => hFx + hCab + i * hF, celda = (txt, k, cls = 'nocuenta', peso = 600, c = '#fff') => `<div class="${cls}" style="flex:none;width:${cw[k]}px;padding:0 12px;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-align:${k ? 'right' : 'left'};font-weight:${peso};color:${c}">${txt}</div>`;
  // con muchas filas no caben letras: se dibujan «filas visuales» de 16 px con barras, como una hoja vista de lejos
  const texto = hF > tam * 1.05, hv = texto ? hF : 16, NV = texto ? N : Math.ceil(nF * hF / hv), yV = (i) => hFx + hCab + i * hv;
  let filas = '';
  for (let i = 0; i < NV; i++) {
    const op = texto ? clamp(nF - i) : clamp(nF * hF / hv - i), yy = yV(i), dat = e.datos?.[i] || [`Producto ${i + 1}`, String(1 + (i * 7) % 9), `${eur(40 + (i * 137) % 460, 2)} €`];
    filas += texto ? `<div style="position:absolute;left:70px;top:${yy}px;height:${hF}px;display:flex;align-items:center;font-size:${tam}px;opacity:${op}">${dat.map((v, k) => celda(v, k)).join('')}</div>`
      : `<div style="position:absolute;left:84px;top:${yy + 5}px;height:6px;width:${cw[0] * .45 + (i * 37) % 70}px;border-radius:3px;background:rgba(255,255,255,.7);opacity:${op}"></div><div style="position:absolute;left:${70 + cw[0] + cw[1] * .6}px;top:${yy + 5}px;height:6px;width:${cw[1] * .25}px;border-radius:3px;background:rgba(255,255,255,.5);opacity:${op}"></div><div style="position:absolute;left:${W - 18 - cw[2] * .5}px;top:${yy + 5}px;height:6px;width:${cw[2] * .4 - (i * 23) % 30}px;border-radius:3px;background:rgba(255,255,255,.7);opacity:${op}"></div>`;
  }
  let rejilla = ''; for (let i = 0; i <= NV; i++) rejilla += `<path d="M0 ${Math.min(yV(i), H - hTot)} H${W}" stroke="rgba(255,255,255,${texto ? .55 : .3})" stroke-width="${texto ? 2 : 1.5}"/>`;
  let xc = 70; rejilla += `<path d="M70 ${hFx} V${H - hTot}" stroke="rgba(255,255,255,.55)" stroke-width="2"/>`; for (const w of cw.slice(0, -1)) { xc += w; rejilla += `<path d="M${xc} ${hFx} V${H - hTot}" stroke="rgba(255,255,255,.55)" stroke-width="2"/>`; }
  const numFila = hF > tam * .8 ? [...Array(N)].map((_, i) => `<div class="nocuenta" style="position:absolute;left:0;top:${yF(i)}px;width:70px;height:${hF}px;line-height:${hF}px;text-align:center;font-weight:700;font-size:${tam * .72}px;color:#B9D6F7;opacity:${clamp(nF - i)}">${i + 2}</div>`).join('') : '';
  const [f0, f1] = fo?.foco || [0, 0], yA = yF(f0), yB = Math.min(H - hTot, Math.max(yF(f1 + 1), yA + 140));
  const foco = kFo > 0 ? `<div style="position:absolute;left:0;right:0;top:${hFx + hCab}px;height:${yA - hFx - hCab}px;background:rgba(4,12,28,${.62 * kFo})"></div><div style="position:absolute;left:0;right:0;top:${yB}px;height:${H - hTot - yB}px;background:rgba(4,12,28,${.62 * kFo})"></div><div style="position:absolute;left:-6px;right:-6px;top:${yA - 4}px;height:${yB - yA + 8}px;border:6px solid #8CC5FF;border-radius:12px;box-shadow:0 0 ${30 * kFo}px rgba(140,197,255,.9);opacity:${kFo}"></div>`
    + (fo.txt ? `<div style="position:absolute;left:${W - 20}px;top:${(yA + yB) / 2 - 40}px;transform:translateX(-100%) scale(${.6 + .4 * kFo});transform-origin:100% 50%;opacity:${kFo};white-space:nowrap;font-weight:800;font-size:${tam * 1.15}px;padding:8px 24px;border-radius:999px;background:#fff;color:#1456A2;box-shadow:0 10px 26px rgba(4,12,28,.4)">${fo.txt}</div>` : '') : '';
  d.style.cssText += `;left:${x}px;top:${y}px;width:${W}px;height:${H}px;opacity:${clamp(m * 2) * (1 - b)};transform-origin:50% 0;transform:scale(${.85 + .15 * m}) rotate(${(e.giro || 0) + Math.sin(t * 1.3) * .3}deg)`;
  d.innerHTML = `<div class="cuerpo" style="position:absolute;inset:0;border-radius:22px;overflow:hidden;background:linear-gradient(#2F7FE0,#1C63BC);border:6px solid #0B1A33;box-shadow:0 26px 60px rgba(2,8,20,.5)">
      <div style="position:absolute;left:0;right:0;top:0;height:${hFx}px;background:#0B1A33;display:flex;align-items:center;gap:18px;padding:0 22px;font-size:${tam}px"><span class="nocuenta" style="font-style:italic;font-weight:800;color:#8CC5FF">fx</span><span style="font-weight:800;color:#fff;white-space:nowrap">${fx ? fx.formula.slice(0, fxN) : ''}${fx && fxN < fx.formula.length ? '<span style="display:inline-block;width:4px;height:1em;background:#8CC5FF;vertical-align:middle"></span>' : ''}</span></div>
      <div style="position:absolute;left:0;right:0;top:${hFx}px;height:${hCab}px;background:#1456A2;display:flex;align-items:center;padding-left:70px;font-size:${tam}px">${cols.map((v, k) => celda(v, k, 'nocuenta', 800, '#DCEBFD')).join('')}</div>
      <svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${rejilla}</svg>${numFila}${filas}${foco}
      <div style="position:absolute;left:0;right:0;bottom:0;height:${hTot}px;background:#0B1A33;display:flex;align-items:center;justify-content:space-between;padding:0 24px;font-size:${tam * 1.15}px"><span style="font-weight:800;color:#8CC5FF">TOTAL</span><span style="font-weight:800;color:#fff;display:inline-block;transform:translateX(${tie}px) scale(${1 + .15 * kTo})">${total || ''}</span></div>
    </div>${kOk > 0 ? `<div style="position:absolute;right:-104px;bottom:${hTot / 2 - 45}px;width:90px;height:90px">${p5Ok(90, kOk)}</div>` : ''}`;
};

// ════════ mesa con papel: true → pilas de facturas (hojas en 3D isométrico, sin billetes) ════════
// pilas[]: { x, y, n, cambios, mueve, cae, semilla, de } como la mesa de billetes, más desorden: 0-1 (montaña revuelta)
//   y grises: [{ en, n }] (las n de arriba se levantan un poco y se ponen grises: «sin pagar»).
const mesaP1 = PINTA.mesa, PW = 236, PD = 300, GP = 3.4;
const p5Hoja = (gris, k = 1) => { const f = p5Mezcla('#FFFFFF', '#AEB9C8', gris), cab = p5Mezcla('#2F7FE0', '#5C6A7E', gris), l = p5Mezcla('#C9D3E0', '#7D8CA0', gris);
  return `<rect width="${PW}" height="${PD}" rx="5" fill="${f}" stroke="#5C6A7E" stroke-width="1.6"/><rect x="16" y="16" width="${PW - 32}" height="42" rx="4" fill="${cab}"/><text x="${PW / 2}" y="46" text-anchor="middle" font-family="J" font-weight="800" font-size="24" letter-spacing="2" fill="#fff" class="nocuenta">FACTURA</text>${[86, 112, 138, 164, 190].map((yy, i) => `<path d="M22 ${yy} H${PW - 22 - (i % 2) * 60}" stroke="${l}" stroke-width="7" stroke-linecap="round"/>`).join('')}<rect x="${PW - 120}" y="${PD - 70}" width="100" height="40" rx="5" fill="none" stroke="${cab}" stroke-width="4"/><path d="M${PW - 108} ${PD - 50} H${PW - 32}" stroke="${cab}" stroke-width="7" stroke-linecap="round"/><text x="22" y="${PD - 22}" font-family="J" font-weight="800" font-size="13" letter-spacing="2" fill="${l}" class="nocuenta">EJEMPLO</text>`; };
PINTA.mesa = function (e, d, t) {
  if (!e.papel) return mesaP1(e, d, t);
  const b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16); let cam = { zoom: e.zoom ?? 1, cx: e.cx ?? 540, cy: e.cy ?? 1150 };
  for (const c of e.camaras || []) if (t >= c.en) { const q = ease((t - c.en) / (c.dur ?? .8)); for (const n of ['zoom', 'cx', 'cy']) if (c[n] != null) cam[n] = lerp(cam[n], c[n], q); }
  const M = (o) => `matrix(${ISO.c} ${ISO.s} ${-ISO.c} ${ISO.s} ${o[0].toFixed(1)} ${o[1].toFixed(1)})`;
  let sombras = '', cuerpos = '';
  const pl = (e.pilas || []).map(P => { let n0 = P.n ?? 0, n1 = n0, t0 = -9, dur = 1; for (const c of P.cambios || []) if (t >= c.en) { n0 = n1; n1 = c.n; t0 = c.en; dur = c.dura ?? P.dura ?? 1; } const n = lerp(n0, n1, out((t - t0) / dur)); let { x, y } = P; for (const m of P.mueve || []) if (t >= m.en) { const q = ease((t - m.en) / (m.dur ?? .7)); x = lerp(x, m.x, q); y = lerp(y, m.y, q); } return { P, n, x, y, cambia: t - t0 < dur && n1 > n0 }; }).sort((p, q) => (p.x + p.y) - (q.x + q.y));
  for (const { P, n, x, y, cambia } of pl) {
    const desde = P.de ?? e.ini; if (t < desde || n < .02) continue;
    const N = Math.max(1, Math.floor(n + .001)), des = P.desorden || 0, sem = P.semilla || 0, H = N * GP;
    const caer = P.cae != null ? clamp((t - P.cae) / .42) : 1, alza = (1 - caer * caer) * 900, reb = P.cae != null && caer >= 1 ? Math.abs(Math.sin((t - P.cae - .42) * 13)) * 16 * Math.exp(-(t - P.cae - .42) * 6) : 0;
    const gr = (P.grises || []).filter(g => t >= g.en).at(-1), nG = gr ? Math.min(N, gr.n) : 0, kG = gr ? ease((t - gr.en) / .5) : 0;
    const R = Math.max(PW, PD) * (.62 + des * .5), so = iso(x + PW / 2, y + PD / 2, 0);
    sombras += `<ellipse cx="${so[0] - H * .2}" cy="${so[1] + 6}" rx="${R * ISO.c * 1.15 + H * .3}" ry="${R * ISO.s * 1.15 + H * .1}" fill="#0A1B38" opacity="${.38 * caer}" filter="url(#blanda)"/>`;
    let c = '';
    for (let i = 0; i < N; i++) {
      const jx = (azar(i * 3.7 + sem) - .5) * (6 + des * 120), jy = (azar(i * 5.3 + sem + 9) - .5) * (6 + des * 120), rot = (azar(i * 2.1 + sem + 4) - .5) * (4 + des * 50);
      const esG = i >= N - nG, lift = esG ? 46 * kG + Math.sin(t * 3 + i) * 3 * kG : 0, z = i * GP + alza + reb + lift;
      const g = `<g transform="translate(${(x + jx).toFixed(1)} ${(y + jy).toFixed(1)}) rotate(${rot.toFixed(1)} ${PW / 2} ${PD / 2})">`;
      c += `<g transform="${M(iso(0, 0, z - GP * .7))}">${g}<rect width="${PW}" height="${PD}" rx="5" fill="${esG ? p5Mezcla('#8A98AB', '#5C6A7E', kG) : '#8A98AB'}"/></g></g>`;
      c += `<g transform="${M(iso(0, 0, z))}">${g}${i === N - 1 || (esG && i === N - nG) || i % 6 === 5 || des > .3 ? p5Hoja(esG ? kG : 0) : `<rect width="${PW}" height="${PD}" rx="5" fill="#F4F7FA" stroke="#8A98AB" stroke-width="1.4"/>`}</g></g>`;
    }
    if (cambia) for (let i = 0; i < 3; i++) { const q = ((t * 5 + i / 3) % 1), oz = iso(x + (azar(i + Math.floor(t * 5)) - .5) * 40, y, H + (1 - q) * 70 + 4); c += `<g transform="${M(oz)} rotate(${(1 - q) * (i - 1) * 18})" opacity="${clamp(q * 4)}">${p5Hoja(0)}</g>`; }
    cuerpos += `<g ${P.sinCuerpo ? '' : 'class="cuerpo"'}>${c}</g>`;
  }
  d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${clamp((t - e.ini) / .12) * (1 - b)}`;
  d.innerHTML = `<svg width="1080" height="1920" style="overflow:hidden"><g transform="translate(${cam.cx} ${cam.cy}) scale(${cam.zoom})">${sombras}${cuerpos}</g></svg>`;
};

// ════════ móvil con pantallas dibujadas y notificaciones con ✓ ════════
// pantallas: [{ en, tipo: 'subir' | 'nube' | 'nada', cuenta: [{ en, n }], txt }] (la última que ha empezado; 'nada' = pantalla de bloqueo)
//   · subir: factura genérica con el cliente y el NIF difuminados y un botón «Subir» (txt cambia el botón)
//   · nube: hojas que vuelan a una nube y un contador (cuenta) con «facturas» debajo (txt cambia la palabra)
// notis[]: además de lo de siempre, icono: 'pregunta' (círculo azul con «?») y ok: en (✓ azul a la derecha).
const movilP1 = PINTA.movil;
PINTA.movil = function (e, d, t) {
  if (!e.pantallas && !(e.notis || []).some(n => n.ok != null || n.icono)) return movilP1(e, d, t);
  const notis0 = e.notis;
  movilP1({ ...e, notis: (notis0 || []).map(n => ({ ...n, icono: undefined })) }, d, t);
  const pant = d.children[4]; if (!pant) return;
  // ✓ e iconos en las notificaciones (mismo orden que pinta movil: las activas, de la última a la primera)
  const act = (notis0 || []).map(n => ({ ...n, en: n.en + ((notis0 || []).some(o => o.quita === n.en) ? .14 : 0) })).filter(n => t >= n.en && (n.quita == null || t < n.quita + .14)).slice().reverse();
  const tarj = pant.querySelector(`div[style*="top:${e.yNotis || 830}px"]`)?.children || [];
  act.forEach((n, i) => { const el = tarj[i]; if (!el) return;
    if (n.icono === 'pregunta') { const ic = el.firstElementChild; ic.style.background = 'linear-gradient(#3F8FEE,#1456A2)'; ic.innerHTML = '<div style="font-weight:800;font-size:62px;color:#fff;line-height:1">?</div>'; }
    if (n.ok != null && t >= n.ok) el.insertAdjacentHTML('beforeend', `<div style="flex:none;width:84px;height:84px">${p5Ok(84, muelle((t - n.ok) / .5))}</div>`); });
  const ps = (e.pantallas || []).filter(p => t >= p.en), P = ps.at(-1); if (!P) return;
  const k = out((t - P.en) / .35), A = ps.at(-2), W = e.w - 52, HP = e.h - 52;
  const capa = (Q, op) => {
    if (!Q || Q.tipo === 'nada') return '';
    if (Q.tipo === 'subir') return `<div style="position:absolute;inset:0;opacity:${op};background:linear-gradient(165deg,#123E7C,#0B1A33 70%,#081427)"><div style="position:absolute;left:0;right:0;top:120px;text-align:center;font-weight:800;font-size:52px;color:#fff">Subir archivo</div>
      <div style="position:absolute;left:${W / 2 - 250}px;top:${HP * .15}px;width:500px;height:640px;border-radius:24px;background:#fff;box-shadow:0 20px 50px rgba(2,8,20,.5);transform:rotate(-2deg)"><div style="margin:28px;height:64px;border-radius:12px;background:#2F7FE0;color:#fff;font-weight:800;font-size:38px;line-height:64px;text-align:center;letter-spacing:3px">FACTURA</div>
        ${[['Cliente', 'Nombre Apellido Apellido'], ['NIF', 'B 1234 5678'], ['Importe', '1.234,56 €']].map(([a, v]) => `<div style="margin:0 34px 26px"><div style="font-weight:700;font-size:28px;color:#5C6A7E">${a}</div><div class="nocuenta" style="font-weight:800;font-size:40px;color:#0B1A33;filter:blur(9px)">${v}</div></div>`).join('')}
        ${[0, 1, 2].map(i => `<div style="margin:0 34px 20px;height:14px;border-radius:7px;background:#DCE4EE;width:${[380, 300, 340][i]}px"></div>`).join('')}</div>
      <div style="position:absolute;left:${W / 2 - 190}px;top:${HP * .15 + 700}px;width:380px;height:120px;border-radius:60px;background:linear-gradient(#3F8FEE,#1456A2);box-shadow:0 0 ${30 + 14 * Math.sin(t * 5)}px rgba(140,197,255,.7);color:#fff;font-weight:800;font-size:56px;line-height:120px;text-align:center;transform:scale(${1 + .03 * Math.sin(t * 5)})">↑ ${Q.txt || 'Subir'}</div></div>`;
    if (Q.tipo === 'nube') {
      const cs = (Q.cuenta || []).filter(c => t >= c.en), c1 = cs.at(-1), c0 = cs.at(-2), nn = c1 ? Math.round(lerp(c0 ? c0.n : 0, c1.n, out((t - c1.en) / .5))) : 0, pulso = c1 ? 1 + .12 * Math.exp(-(t - c1.en) * 7) : 1;
      let hojas = ''; for (let i = 0; i < 6; i++) { const q = (t * .9 + i / 6) % 1, hx = W / 2 + (azar(i * 4.1) - .5) * 520 * (1 - q), hy = HP * .74 - q * HP * .44; hojas += `<div style="position:absolute;left:${hx - 45}px;top:${hy - 58}px;width:90px;height:116px;border-radius:8px;background:#fff;border:3px solid #8A98AB;opacity:${clamp((1 - q) * 4) * clamp(q * 6)};transform:rotate(${(azar(i) - .5) * 40 + q * 30}deg) scale(${1 - .5 * q})"><div style="margin:10px;height:16px;border-radius:4px;background:#2F7FE0"></div><div style="margin:0 10px 8px;height:7px;border-radius:4px;background:#C9D3E0"></div><div style="margin:0 10px;height:7px;width:46px;border-radius:4px;background:#C9D3E0"></div></div>`; }
      return `<div style="position:absolute;inset:0;opacity:${op};background:linear-gradient(165deg,#123E7C,#0B1A33 70%,#081427)"><svg viewBox="0 0 400 240" width="560" height="336" style="position:absolute;left:${W / 2 - 280}px;top:${HP * .15}px"><path d="M90 210 Q20 210 22 150 Q26 96 86 96 Q100 30 172 30 Q236 30 258 84 Q290 60 324 78 Q372 100 366 150 Q392 168 384 196 Q378 210 350 210 Z" fill="#DCEBFD" stroke="#0B1526" stroke-width="10" stroke-linejoin="round"/><path d="M70 120 Q84 106 104 106" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/></svg>${hojas}
        <div style="position:absolute;left:0;right:0;top:${HP * .76}px;text-align:center;font-weight:800;font-size:150px;letter-spacing:-5px;line-height:1;color:#fff;transform:scale(${pulso})">${nn}</div><div style="position:absolute;left:0;right:0;top:${HP * .76 + 160}px;text-align:center;font-weight:800;font-size:52px;color:#8CC5FF">${Q.txt || 'facturas'}</div></div>`;
    }
    return '';
  };
  // las pantallas tapan reloj y fecha, pero no las notificaciones
  const tapa = (A && A.tipo !== 'nada' ? capa(A, 1 - k) : '') + capa(P, k), avisos = pant.querySelector(`div[style*="top:${e.yNotis || 830}px"]`);
  if (tapa) (avisos || pant.lastElementChild).insertAdjacentHTML('beforebegin', `<div style="position:absolute;inset:0">${tapa}</div>`);
};

D.els.forEach((e, i) => { if (['hojaCalculo'].includes(e.tipo)) NODO[e.id].style.zIndex = 500 + i; });
