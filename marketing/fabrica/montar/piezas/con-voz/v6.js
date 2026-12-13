// Piezas del modelo G1 «el dueño al límite» (lote 12: g1, g2, g3; ronda 6, 2026-12-08). Se cargan detrás de
// piezas/con-voz/v5.js con "piezas": "v3". Solo cambian algo si el guion usa los tipos, poses o complementos nuevos:
//   · palito: poses «grita», «cortocircuito», «respira», «duerme»; complemento «delantal» (gafas y gorra ya existían en v3);
//     «aplasta»: id de un «hincha» (los bocadillos lo aplastan); «tiembla»: true en cualquier pose.
//   · efectos: flash · apagon · cortocircuito (y variante «remolino») · lluvia · reloj · bucle · foco · grano · acerca ·
//     hincha · diagonal. Catálogo T1-T20: docs/investigacion/REFERENCIAS.md («Efectos de tensión: catálogo»).
// El flash va en una capa entre #mundo y #subs; el apagón tapa también los subtítulos (y con-voz.mjs quita TODO el sonido).
// Los subtítulos están fuera de #mundo: el temblor, el golpe de zoom y el acercamiento lento no los mueven.
(() => {
  const NUEVAS = new Set(['grita', 'cortocircuito', 'respira', 'duerme']);
  const TIPOS6 = ['flash', 'apagon', 'cortocircuito', 'lluvia', 'reloj', 'bucle', 'foco', 'grano', 'acerca', 'hincha', 'diagonal'];
  const usa6 = D.els.some(e => TIPOS6.includes(e.tipo));
  const C6 = { azulE: '#3D8BFF', marino: '#0B1A33', gris: '#A3B3CA', papel: '#FFFFFF' };
  const H6 = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // ── Capas globales (solo si el guion usa los efectos): flash entre #mundo y #subs; negro por encima de todo salvo el cierre ──
  let capaFlash = null, capaNegro = null;
  if (usa6) {
    capaFlash = document.createElement('div'); capaFlash.id = 'flash6';
    capaFlash.style.cssText = 'position:absolute;inset:0;z-index:870;pointer-events:none;opacity:0';
    capaNegro = document.createElement('div'); capaNegro.id = 'negro6';
    capaNegro.style.cssText = 'position:absolute;inset:0;z-index:940;pointer-events:none;background:#000;display:none';
    $('mundo').after(capaFlash); document.body.appendChild(capaNegro);
    document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute"><defs>
      <linearGradient id="f6carton" x2="0" y2="1"><stop offset="0" stop-color="#C3CEDC"/><stop offset="1" stop-color="#97A6BA"/></linearGradient>
      <linearGradient id="f6tapa" x2="0" y2="1"><stop offset="0" stop-color="#E2E8F0"/><stop offset="1" stop-color="#C3CEDC"/></linearGradient>
      <filter id="f6blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter></defs></svg>`);
  }

  // ── Cámara: acercamiento lento (T5) y reinicio de las capas globales en cada fotograma ──
  const camaraV3 = camaraGlobal;
  camaraGlobal = function (t) {
    camaraV3(t);
    if (!usa6) return;
    capaFlash.style.opacity = 0; capaNegro.style.display = 'none';
    let k = 1;
    for (const e of D.els) if (e.tipo === 'acerca' && t >= e.ini) k *= 1 + (e.ritmo ?? 0.015) * (Math.min(t, e.fin) - e.ini) * (t < e.fin || e.queda ? 1 : 0);
    if (k !== 1) $('mundo').style.transform += ` scale(${k})`;
  };

  // ════════ Monigote: poses nuevas y delantal ════════
  Object.assign(PP, {
    grita: { i: [218, 250], d: [-38, -70], ce: -10, b: 'grito', ojo: 1.6, tiembla: 1 },
    cortocircuito: { i: [240, 280], d: [300, 260], ce: -12, b: 'zig', ojo: 1.6, tiembla: 1, garabato: 1, vapor: 1 },
    respira: { i: [100, 93], d: [80, 87], ce: 3, b: 'son', cerrados: 1, respira: 1, hombros: 10 },
    duerme: { i: [104, 96], d: [76, 84], ce: 0, b: 'pla', cerrados: 1, cab: 14, zzz: 1 },
  });
  const palitoV3 = PINTA.palito;
  const hinchaN = (h, t) => { if (!h) return 0; const ex = h.explota != null && t >= h.explota ? 1 - clamp((t - h.explota) / 0.25) : 1; return (h.items || []).reduce((s, it) => s + clamp((t - it.en) / 0.4), 0) * ex; };
  function garabato(cx, cy, t, w = 92, h = 42) {   // nube de garabato que «hierve» 8 veces por segundo
    const f = Math.floor(t * 8); let p = '';
    for (let k = 0; k <= 30; k++) { const a = k * 0.9 + azar(f * 3 + k) * 1.2, r = 0.55 + azar(f * 7 + k * 5) * 0.45, x = cx + Math.cos(a) * w * r, y = cy + Math.sin(a) * h * r; p += k ? ` Q${(cx + x) / 2 + (azar(k + f) - .5) * 40} ${(cy + y) / 2 + (azar(k * 2 + f) - .5) * 30} ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`; }
    const chispa = (x, y, s) => `<path d="M${x} ${y} l${8 * s} ${-14} l${-6 * s} 2 l${10 * s} ${-16}" stroke="${C6.azulE}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<path d="${p}" fill="none" stroke="${TINTA}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${chispa(cx - w - 6, cy + 6, -1)}${chispa(cx + w + 6, cy + 6, 1)}${f % 2 ? chispa(cx + 20, cy - h - 8, 1) : chispa(cx - 26, cy - h - 8, -1)}`;
  }
  function vapor(Y, t) {   // bocanadas que salen por los lados de la cabeza (T14)
    let s = '';
    for (const l of [-1, 1]) for (let n = 0; n < 3; n++) { const k = ((t * 1.3 + n / 3 + (l > 0 ? .17 : 0)) % 1), r = 10 + k * 18; s += `<circle cx="${l * (70 + k * 60)}" cy="${Y - 8 - k * 70}" r="${r}" fill="#FFFFFF" stroke="#8A98AB" stroke-width="4" opacity="${(1 - k) * .9}"/>`; }
    return s;
  }
  function palito6(e, d, t) {
    const ps = e.poses; let k = ps.findLastIndex(p => t >= p.en); if (k < 0) k = 0; const P = { ...PP[ps[k].pose], ...ps[k] }, A = k ? { ...PP[ps[k - 1].pose], ...ps[k - 1] } : P, u = t - e.ini, up = t - ps[k].en;
    const q = clamp(up / .4), o = 1 - Math.exp(-6.5 * q) * Math.cos(8 * q), b = e.queda ? 0 : ease((t - (e.fin - .14)) / .14), s = (e.alto || 560) / 480, L = (f, z = 0) => lerp(f(A) ?? z, f(P) ?? z, q >= 1 ? 1 : o);
    const ent = e.entra ? clamp(u / .65) : 1, dir = e.entra === 'der' ? 1 : -1, paso = ent < 1 ? Math.sin(u * 17) : 0;
    const tiem = P.tiembla || e.tiembla ? Math.sin(t * 57) * 5 + Math.sin(t * 91) * 3 : 0, x = e.x + (1 - out(ent)) * dir * 620 + tiem;
    const bote = (P.salto ? 34 * 4 * clamp(up / .4) * (1 - clamp(up / .4)) : 0) + (P.bote ? Math.abs(Math.sin(up * 6)) * 12 * Math.exp(-up * .7) : 0), y = (e.y ?? 1380) - bote - Math.abs(paso) * 8;
    const v = (n) => vivo(t, n + (e.semilla || 0) * 17) * .8, R = Math.PI / 180, pol = (p, a, l) => [p[0] + Math.cos(a * R) * l, p[1] + Math.sin(a * R) * l], C = TINTA;
    const ges = P.gesto ? Math.sin(t * 6) * 16 : P.gesto2 ? Math.sin(t * 4) * 8 : Math.sin(t * 1.8) * 2, lean = Math.sin(t * 1.5 + (e.semilla || 0)) * 1.3 + paso * 2;
    const hom = L(p => p.hombros), hI = [-40, -292 + hom], hD = [40, -292 + hom], cI = pol(hI, L(p => p.i[0]) - ges * .4, 72), mI = pol(cI, L(p => p.i[1]) - ges, 70), cD = pol(hD, L(p => p.d[0]) + ges * .5, 72), mD = pol(cD, L(p => p.d[1]) + ges, 70);
    const tinta = (ds, w = 9, f = 'none') => `<path d="${ds}" fill="${f}" stroke="${C}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const ropa = e.ropa || V3.azul, manga = (h, c, m) => `<path d="M${h} L${c} L${m}" fill="none" stroke="${C}" stroke-width="33" stroke-linecap="round" stroke-linejoin="round"/><path d="M${h} L${c} L${m}" fill="none" stroke="${ropa}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${m[0]}" cy="${m[1]}" r="14" fill="#fff" stroke="${C}" stroke-width="7"/>`;
    const pie = P.pie ? Math.max(0, Math.sin(t * 8)) * 12 : 0, pierna = (l) => { const z = paso * l * 34, ro = [l * 34 + z * .6, -88], to = [l * 42 + z, -6]; return `<path d="M${l * 20} -172 Q${ro} ${to}" fill="none" stroke="${C}" stroke-width="31" stroke-linecap="round"/><path d="M${l * 20} -172 Q${ro} ${to}" fill="none" stroke="#33415A" stroke-width="18" stroke-linecap="round"/><path d="M${to[0] - 16} 2 q20 -26 ${l > 0 ? 46 : 22} ${l > 0 ? -pie : 0} l0 ${l > 0 ? pie : 0} Z" fill="${C}" stroke="${C}" stroke-width="8" stroke-linejoin="round"/>`; };
    const torso = `M-46 -304 Q0 -322 46 -304 L38 -160 Q0 -148 -38 -160 Z`;
    let s1 = pierna(-1) + pierna(1) + (P.cruza ? '' : manga(hI, cI, mI)) + `<path d="${torso}" fill="${ropa}" stroke="none"/><path d="${torso}" fill="#fff" opacity=".22" filter="url(#cera)"/>${[0, 1, 2, 3, 4].map(n => `<path d="M${14 + n * 5} ${-296 + n * 27} l22 18" stroke="#0B1A33" stroke-width="3.4" opacity=".42" stroke-linecap="round"/>`).join('')}` + tinta(torso, 9) + tinta(`M-45 ${-303 + v(1)} Q0 ${-320 + v(2)} 46 ${-303 + v(3)} L${38 + v(4)} -160`, 3);
    const co = e.complementos || [];
    if (co.includes('corbata')) s1 += `<path d="M-24 -312 L0 -286 L24 -312" fill="#fff" stroke="${C}" stroke-width="6"/><path d="M0 -288 l-13 22 l13 78 l13 -78 Z" fill="${V3.marino}" stroke="${C}" stroke-width="5" stroke-linejoin="round"/>`;
    else if (co.includes('delantal')) {   // delantal de tienda: peto blanco con bolsillo azul, tirantes al cuello y lazos en la cintura
      const del = `M-30 -296 L30 -296 L44 -146 Q0 -136 -44 -146 Z`;
      s1 += `<path d="M-16 -312 q16 18 32 0" fill="#fff" stroke="${C}" stroke-width="6"/><path d="M-26 -296 L-12 -334 M26 -296 L12 -334" stroke="${C}" stroke-width="6" stroke-linecap="round"/><path d="${del}" fill="#FFFFFF"/><path d="${del}" fill="#C9D3E0" opacity=".45" filter="url(#cera)"/>` + tinta(del, 7) +
        `<path d="M-40 -232 h80" stroke="${V3.marca}" stroke-width="7" stroke-linecap="round"/><path d="M-40 -232 l-22 14 M-40 -232 l-16 22 M40 -232 l22 14 M40 -232 l16 22" stroke="${C}" stroke-width="5" stroke-linecap="round"/><rect x="-24" y="-212" width="48" height="34" rx="6" fill="${V3.hielo}" stroke="${V3.marca}" stroke-width="5"/>`;
    } else s1 += `<path d="M-16 -312 q16 18 32 0" fill="#fff" stroke="${C}" stroke-width="6"/><rect x="-32" y="-266" width="26" height="28" rx="4" fill="none" stroke="${C}" stroke-width="5"/>`;
    if (P.cruza) s1 += manga(hI, cI, mI) + `<path d="M40 -292 L88 -246 L96 -196" fill="none" stroke="${C}" stroke-width="33" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 -292 L88 -246 L96 -196" fill="none" stroke="${ropa}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`;
    else s1 += manga(hD, cD, mD);
    if (P.movil) s1 += `<g transform="translate(${mD[0]} ${mD[1] - 20}) rotate(8)"><rect x="-19" y="-34" width="38" height="66" rx="8" fill="#141A24" stroke="${C}" stroke-width="5"/><rect x="-13" y="-25" width="26" height="46" rx="3" fill="#8CC5FF"/></g>`;
    if (P.taza) s1 += `<g transform="translate(${mD[0] + 4} ${mD[1] - 16})"><path d="M-20 -22 h42 v26 q0 16 -21 16 q-21 0 -21 -16 Z" fill="#fff" stroke="${C}" stroke-width="6"/><path d="M22 -14 q18 0 14 14 q-4 8 -14 6" fill="none" stroke="${C}" stroke-width="6"/>${[0, 1].map(n => `<path d="M${-8 + n * 18} -32 q-9 -12 0 -24 q9 -12 0 -24" stroke="#8A98AB" stroke-width="5" fill="none" stroke-linecap="round" opacity="${.4 + .4 * Math.sin(t * 4 + n)}"/>`).join('')}</g>`;
    const Y = -392 + L(p => p.cab), inc = lean * 1.6 + (P.ce < -6 ? 5 : 0) + Math.sin(t * 2.2 + (e.semilla || 0)) * 1.5, voz = e.habla && t >= (e.hablaDe ?? 0) && t < (e.hablaA ?? 99) ? hablando(t) : 0, ce = L(p => p.ce), par = ((t + (e.semilla || 0) * 1.3) % 3.1) < .13;
    const oj = L(p => p.ojo, 1) || 1, cerr = (q > .5 ? P.cerrados : A.cerrados) || false;
    let c = `<path d="M0 -322 L0 -338" stroke="${C}" stroke-width="26"/><path d="M0 -318 L0 -340" stroke="#fff" stroke-width="13"/><g transform="rotate(${inc} 0 -330)"><circle cx="0" cy="${Y}" r="62" fill="#fff"/><path d="M22 ${Y - 48} A62 62 0 0 1 20 ${Y + 50} A82 82 0 0 0 22 ${Y - 48}" fill="#C9D3E0" filter="url(#cera)"/>` + tinta(`M-62 ${Y + v(5)} a62 62 0 1 0 124 0 a62 62 0 1 0 -124 0`, 9) + tinta(`M-61 ${Y - 3 + v(6)} a61 63 0 0 1 118 ${-14 + v(7)}`, 3);
    for (const l of [-1, 1]) {
      const X = l * 22 + 3, rx = (P.b === 'o' ? 12 : 10) * oj, ry = (P.b === 'o' ? 15 : 12) * oj;
      c += co.includes('gafas') ? '' : cerr ? `<path d="M${X - 11} ${Y - 8} q11 9 22 0" stroke="${C}" stroke-width="6" fill="none" stroke-linecap="round"/>` : par && oj < 1.2 ? `<path d="M${X - 10} ${Y - 6} h20" stroke="${C}" stroke-width="6" stroke-linecap="round"/>` : `<ellipse cx="${X}" cy="${Y - 7 - (oj - 1) * 6}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${C}" stroke-width="5"/><circle cx="${X + (e.mira || 0) * 4 + (oj > 1.2 ? Math.sin(t * 40 + l) * 1.5 : 0)}" cy="${Y - 6 - (oj - 1) * 6}" r="${oj > 1.2 ? 4.2 : 5.4}" fill="${C}"/>`;
      const cy = Y - 28 - ce - (oj - 1) * 14; c += `<path d="M${X - 13} ${cy + (ce < 0 ? -l * ce * .8 : 0)} Q${X} ${cy - 6} ${X + 13} ${cy + (ce < 0 ? l * ce * .8 : 0)}" stroke="${C}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    }
    if (co.includes('gafas')) c += `<rect x="-42" y="${Y - 20}" width="38" height="25" rx="8" fill="${C}"/><rect x="8" y="${Y - 20}" width="38" height="25" rx="8" fill="${C}"/><path d="M-4 ${Y - 13} h12 M-36 ${Y - 14} l10 0 M14 ${Y - 14} l10 0" stroke="#8CC5FF" stroke-width="4" stroke-linecap="round"/>`;
    const boca = q > .5 ? P.b : A.b;
    if (boca === 'grito') { const a = 1 + voz * .35 + Math.sin(t * 23) * .04; c += `<ellipse cx="3" cy="${Y + 30}" rx="${25 * a}" ry="${22 * a}" fill="#14233F" stroke="${C}" stroke-width="6"/><path d="M${3 - 17 * a} ${Y + 16} h${34 * a}" stroke="#fff" stroke-width="7" stroke-linecap="round"/><ellipse cx="3" cy="${Y + 30 + 12 * a}" rx="${12 * a}" ry="${6 * a}" fill="#8CC5FF"/>`; }
    else if (boca === 'zig') c += `<path d="M-21 ${Y + 28} l7 -8 l7 8 l7 -8 l7 8 l7 -8 l7 8" stroke="${C}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    else c += voz > .2 ? `<ellipse cx="3" cy="${Y + 27}" rx="${14 + voz * 3}" ry="${4 + voz * 13}" fill="#14233F" stroke="${C}" stroke-width="5"/><ellipse cx="3" cy="${Y + 31 + voz * 5}" rx="8" ry="${voz * 5}" fill="#8CC5FF"/>` : { son: tinta(`M-19 ${Y + 18} q22 24 44 0`, 6), pla: tinta(`M-13 ${Y + 25} q16 -4 32 1`, 6), tri: tinta(`M-17 ${Y + 35} q20 -18 40 0`, 6), o: `<ellipse cx="3" cy="${Y + 28}" rx="11" ry="15" fill="#14233F" stroke="${C}" stroke-width="5"/>` }[boca] || '';
    if (co.includes('gorra')) c += `<path d="M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z" fill="${V3.marca}"/><path d="M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z" fill="#fff" opacity=".25" filter="url(#cera)"/>` + tinta(`M-62 ${Y - 20} q4 -62 62 -62 q58 0 62 62 Z`, 8) + `<path d="M40 ${Y - 24} q46 -4 66 14 q-40 8 -70 2 Z" fill="${V3.marino}" stroke="${C}" stroke-width="7" stroke-linejoin="round"/>`;
    if (co.includes('pelo')) c += `<path d="M-64 ${Y - 10} q-4 -66 62 -70 q68 -2 66 70 q-14 -38 -46 -40 q-48 6 -82 40 Z" fill="#2B3648" stroke="${C}" stroke-width="7" stroke-linejoin="round"/><path d="M-34 ${Y - 50} q24 -20 52 -18" stroke="#8A98AB" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    if (window.palitoExtra && (e.lleva || co.includes('casco'))) { const x4 = window.palitoExtra(e, P, { mI, mD, Y, t }); s1 += x4.mano; c += x4.cabeza; }
    if (P.vapor && q > .2) c += vapor(Y, t);
    if (P.garabato && q > .15) c += `<g opacity="${clamp((q - .15) * 3)}">${garabato(0, Y - 128, t)}</g>`;
    if (P.zzz) for (let n = 0; n < 3; n++) { const kz = ((t * .45 + n / 3) % 1); c += `<text x="${70 + kz * 60 + n * 6}" y="${Y - 60 - kz * 120}" font-family="M" font-size="${34 + kz * 30}" fill="${V3.marca}" opacity="${Math.sin(kz * Math.PI)}">Z</text>`; }
    // Respira: el pecho sube y baja (escala vertical desde los pies). Aplasta: los bocadillos lo hunden.
    const n6 = e.aplasta ? hinchaN(D.els.find(z => z.id === e.aplasta), t) : 0, resp = P.respira ? 1 + .018 * Math.sin(up * 2.6) * clamp(up / .5) : 1;
    const sx = 1 + .05 * n6, sy = Math.max(.68, 1 - .065 * n6) * resp;
    d.style.cssText += `;left:${x - 300 * s}px;top:${y - 520 * s}px;opacity:${1 - b}`;
    d.innerHTML = `<svg viewBox="-300 -520 600 560" width="${600 * s}" height="${560 * s}" style="overflow:visible"><ellipse cx="0" cy="${6 + bote / s}" rx="${92 * sx}" ry="13" fill="#0B1A33" opacity=".26"/><g transform="scale(${sx} ${sy})"><g transform="rotate(${lean})"><g class="cuerpo">${s1}${c}</g></g></g></g></svg>`;
  }
  PINTA.palito = function (e, d, t) {
    const nuevo = (e.complementos || []).includes('delantal') || e.aplasta || e.tiembla || (e.poses || []).some(p => NUEVAS.has(p.pose));
    return nuevo ? palito6(e, d, t) : palitoV3(e, d, t);
  };

  // ════════ Efectos de tensión ════════
  // T4 · flash: 2 fotogramas a «fuerza» (0,8) y 0,2 s de caída. Blanco o azul eléctrico (#3D8BFF al 70 %); nunca rojo.
  PINTA.flash = function (e, d, t) {
    d.style.display = 'none';
    const u = t - e.ini, f = e.fuerza ?? (e.color === 'azul' ? .7 : .8), op = u < 2 / 30 ? f : f * (1 - clamp((u - 2 / 30) / (e.cae ?? .2)));
    capaFlash.style.background = e.color === 'azul' ? C6.azulE : '#FFFFFF';
    capaFlash.style.opacity = Math.max(+capaFlash.style.opacity || 0, op);
  };
  // T11 · apagón: negro total durante «dur» (0,5 s); con-voz.mjs quita además todo el sonido en ese tramo.
  PINTA.apagon = function (e, d, t) { d.style.display = 'none'; capaNegro.style.display = 'block'; };
  // T5 · acercamiento lento: lo hace camaraGlobal (arriba); el elemento no dibuja nada.
  PINTA.acerca = function (e, d) { d.style.display = 'none'; };
  // T17 · grano fino (sobre el oscuro, evita bandas al comprimir).
  PINTA.grano = function (e, d, t) {
    const sem = Math.floor(t * 30) % 89 + 1;
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;pointer-events:none;opacity:${e.fuerza ?? .09};mix-blend-mode:${e.mezcla || 'screen'}`;
    d.innerHTML = `<svg width="1080" height="1920"><filter id="g6${e.id}"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${sem}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -.35"/></filter><rect width="1080" height="1920" filter="url(#g6${e.id})"/></svg>`;
  };

  // T6 · foco cenital: todo negro salvo un cono de luz sobre (x, y); en «enciende» se encienden todas las luces en 0,3 s.
  PINTA.foco = function (e, d, t) {
    const x = e.x ?? 540, y = e.y ?? 1400, an = e.ancho ?? 560, tope = e.tope ?? 0, k = e.enciende != null ? 1 - out((t - e.enciende) / .3) : 1;
    const entra = clamp((t - e.ini) / (e.entra ?? .25)), id = `f6${e.id}`, osc = (e.oscuridad ?? .93) * entra * k;
    if (osc <= .001) { d.style.display = 'none'; return; }
    const cono = `M${x - 46} ${tope} L${x + 46} ${tope} L${x + an / 2} ${y} L${x - an / 2} ${y} Z`;
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;pointer-events:none`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0"><defs><linearGradient id="${id}h" x2="0" y2="1"><stop offset="0" stop-color="#EAF2FF" stop-opacity=".55"/><stop offset="1" stop-color="#EAF2FF" stop-opacity=".1"/></linearGradient>
      <mask id="${id}m"><rect width="1080" height="1920" fill="#fff"/><g filter="url(#f6blur)"><path d="${cono}" fill="#000"/><ellipse cx="${x}" cy="${y}" rx="${an * .62}" ry="${an * .2}" fill="#000"/></g></mask></defs>
      <rect width="1080" height="1920" fill="#02050B" opacity="${osc}" mask="url(#${id}m)"/><path d="${cono}" fill="url(#${id}h)" opacity="${.35 * entra * k * (1 + .08 * Math.sin(t * 11) * Math.sin(t * 3.3))}" filter="url(#f6blur)"/>
      ${e.lampara ? `<path d="M${x} 0 V${tope - 40}" stroke="#2B3648" stroke-width="5" opacity="${k}"/><path d="M${x - 60} ${tope} Q${x} ${tope - 70} ${x + 60} ${tope} Z" fill="#2B3648" opacity="${k}"/>` : ''}</svg>`;
  };

  // T10 · cortocircuito: línea discontinua que se enreda desde (x, y) hasta tapar la pantalla en «dura» (1,2 s).
  //   variante: «remolino» → además, «n» facturas que giran cada vez más deprisa y se cierran hacia el centro.
  const caminos6 = {};
  function enredo(e) {
    if (caminos6[e.id]) return caminos6[e.id];
    const sem = (e.semilla || 1) * 101, N = e.n2 ?? 110; let x = e.x ?? 540, y = e.y ?? 1000, a = azar(sem) * 6.28, p = `M${x} ${y}`;
    const [x0, x1, y0, y1] = e.zona || [30, 1050, 440, 1880];
    for (let k = 0; k < N; k++) {
      a += (azar(sem + k * 3.7) - .5) * 2.6 + .55; const L = 40 + Math.min(k, 60) * 7 * (.6 + azar(sem + k) * .8);
      let nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
      if (nx < x0 || nx > x1) { a = Math.PI - a; nx = clamp(nx, x0, x1); } if (ny < y0 || ny > y1) { a = -a; ny = clamp(ny, y0, y1); }
      const cx = x + Math.cos(a + 1.2) * L * .7, cy = y + Math.sin(a + 1.2) * L * .7;
      p += ` Q${cx.toFixed(1)} ${cy.toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`; x = nx; y = ny;
    }
    return (caminos6[e.id] = p);
  }
  PINTA.cortocircuito = function (e, d, t) {
    const u = t - e.ini, dura = e.dura ?? 1.2, k = clamp(u / dura), kk = k * k * (1.6 - .6 * k), col = e.color || '#FFFFFF', w = 9 + 30 * k * k, id = `c6${e.id}`;
    const tapa = clamp((k - .72) / .28);
    let s = '';
    if (e.variante === 'remolino') {
      const n = e.n || 10, cx = e.x ?? 540, cy = e.y ?? 1000;
      for (let i = 0; i < n; i++) {
        const fase = i / n * 6.283, vel = 1.5 + 14 * k * k, ang = fase + u * vel + azar(i) * .6, r = lerp(e.radio ?? 440, 70, k * k) * (.75 + azar(i * 3) * .4), px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r * .82;
        s += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(ang * 57 + i * 40).toFixed(1)})"><rect x="-55" y="-70" width="110" height="140" rx="8" fill="#fff" stroke="${TINTA}" stroke-width="6"/><rect x="-38" y="-52" width="46" height="12" rx="6" fill="${V3.azul}"/><path d="M-38 -22 h76 M-38 0 h76 M-38 22 h50" stroke="#C9D3E0" stroke-width="8" stroke-linecap="round"/><rect x="-38" y="38" width="76" height="16" rx="5" fill="${V3.marca}"/></g>`;
      }
    }
    const p = enredo(e);
    s += `<defs><mask id="${id}"><path d="${p}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - kk}" fill="none" stroke="#fff" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>
      <path d="${p}" mask="url(#${id})" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${(28 + 30 * k).toFixed(0)} ${(18 - 10 * k).toFixed(0)}" stroke-linecap="round" stroke-linejoin="round"/>
      ${tapa ? `<rect width="1080" height="1920" fill="${col}" opacity="${tapa * (e.tapa ?? 1)}"/>` : ''}`;
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;pointer-events:none`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible">${s}</svg>`;
  };

  // T16 · lluvia de cajas (o facturas) que caen con rebote y se apilan en columnas sobre «suelo».
  function cajaSVG(w, h, txt) {
    const tp = h * .32;
    return `<path d="M0 ${tp} L${w * .16} 0 L${w * 1.16} 0 L${w} ${tp} Z" fill="url(#f6tapa)" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M${w} ${tp} L${w * 1.16} 0 L${w * 1.16} ${h} L${w} ${h + tp} Z" fill="#7D8CA0" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/>
      <rect x="0" y="${tp}" width="${w}" height="${h}" fill="url(#f6carton)" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M${w * .42} ${tp} L${w * .58} 0 L${w * .7} 0 L${w * .54} ${tp} Z" fill="${V3.azul}"/><rect x="${w * .42}" y="${tp}" width="${w * .12}" height="${h * .42}" fill="${V3.azul}"/>
      <rect x="${w * .06}" y="${tp + h * .5}" width="${w * .56}" height="${h * .3}" rx="4" fill="#fff" stroke="${TINTA}" stroke-width="3"/>${txt ? `<text x="${w * .34}" y="${tp + h * .7}" text-anchor="middle" font-family="J" font-weight="800" font-size="${h * .17}" fill="${TINTA}">${H6(txt)}</text>` : ''}`;
  }
  function hojaSVG(w, h) { return `<rect x="0" y="0" width="${w}" height="${h}" rx="5" fill="#fff" stroke="${TINTA}" stroke-width="5"/><rect x="${w * .1}" y="${h * .25}" width="${w * .3}" height="${h * .22}" rx="3" fill="${V3.azul}"/><path d="M${w * .5} ${h * .36} h${w * .38}" stroke="#C9D3E0" stroke-width="${h * .14}" stroke-linecap="round"/>`; }
  function lluviaCajas(e) {
    if (e._cajas) return e._cajas;
    const n = e.n || 12, x0 = e.x0 ?? 140, x1 = e.x1 ?? 940, w = e.tam || 150, hoja = e.forma === 'factura', h = hoja ? w * .16 : w * .72, cols = Math.max(1, Math.floor((x1 - x0) / (w * 1.2))), alt = Array(cols).fill(0), r = [];
    for (let k = 0; k < n; k++) {
      let c = Math.floor(azar((e.semilla || 1) * 13 + k * 7.3) * cols); if (alt[c] > Math.min(...alt) + 1) c = alt.indexOf(Math.min(...alt));
      const x = x0 + c * (x1 - x0 - w) / Math.max(1, cols - 1) + (azar(k * 5.1) - .5) * 16;
      r.push({ x: cols === 1 ? (x0 + x1 - w) / 2 : x, y: (e.suelo ?? 1380) - (alt[c] + 1) * h - (hoja ? 0 : h * .32), en: e.ini + k * (e.cada ?? .12), gira: (azar(k * 9.7) - .5) * (hoja ? 14 : 6) });
      alt[c]++;
    }
    return (e._cajas = { r, w, h, hoja });
  }
  PINTA.lluvia = function (e, d, t) {
    const { r, w, h, hoja } = lluviaCajas(e), cae = e.caida ?? .42;
    let s = '';
    for (const c of r) {
      const u = t - c.en; if (u < 0) continue;
      const p = clamp(u / cae), yy = lerp(-260 - h, c.y, p * p), bo = u > cae ? Math.sin((u - cae) * 22) * Math.exp(-(u - cae) * 9) : 0;
      s += `<g transform="translate(${c.x.toFixed(1)} ${(yy - bo * 10).toFixed(1)}) rotate(${(c.gira * (1 - p * .7)).toFixed(1)} ${w / 2} ${h / 2}) translate(${w / 2} ${h}) scale(${1 + bo * .06} ${1 - bo * .08}) translate(${-w / 2} ${-h})">${hoja ? hojaSVG(w, h) : cajaSVG(w, h, e.rotulo)}</g>`;
    }
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;pointer-events:none`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible"><g class="cuerpo">${s}</g></svg>`;
  };

  // T8 · reloj que corre: de «de» a «a» (pasa la medianoche) en «dura» s, acelerando. Rótulo «Ejemplo» debajo, en su base.
  const aMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  PINTA.reloj = function (e, d, t) {
    const u = t - e.ini, dura = e.dura ?? 3, k = clamp(u / dura), m0 = aMin(e.de || '21:00'), dm = ((aMin(e.a || '01:40') - m0) + 1440) % 1440, m = (m0 + Math.round(dm * Math.pow(k, 1.6))) % 1440;
    const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0'), R = (e.tam || 260) / 2, ent = muelle(u / .45), b = e.queda ? 0 : ease((t - (e.fin - .18)) / .18);
    const aM = (m % 60) * 6 + (k < 1 ? Math.sin(t * 40) * 1.5 : 0), aH = ((m / 60) % 12) * 30;
    const mano = (a, L, w, c) => `<path d="M0 0 L${(Math.sin(a * Math.PI / 180) * L).toFixed(1)} ${(-Math.cos(a * Math.PI / 180) * L).toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    const marcas = Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; return `<path d="M${(Math.sin(a) * R * .78).toFixed(1)} ${(-Math.cos(a) * R * .78).toFixed(1)} L${(Math.sin(a) * R * .9).toFixed(1)} ${(-Math.cos(a) * R * .9).toFixed(1)}" stroke="${TINTA}" stroke-width="${i % 3 ? 4 : 8}" stroke-linecap="round"/>`; }).join('');
    d.style.cssText += `;left:${(e.x ?? 800) - R - 40}px;top:${(e.y ?? 900) - R}px;width:${2 * R + 80}px;opacity:${clamp(ent * 2) * (1 - b)};transform:scale(${.5 + .5 * ent}) rotate(${k < 1 && u > 0 ? Math.sin(t * 50) * 1.2 * k : 0}deg)`;
    d.innerHTML = `<svg width="${2 * R + 80}" height="${2 * R + 20}" style="overflow:visible" class="cuerpo"><g transform="translate(${R + 40} ${R + 10})"><circle r="${R}" fill="#fff" stroke="${TINTA}" stroke-width="10"/><circle r="${R}" fill="#C9D3E0" opacity=".35" filter="url(#cera)"/>${marcas}${mano(aH, R * .48, 13, TINTA)}${mano(aM, R * .72, 8, V3.azul)}<circle r="11" fill="${TINTA}"/>
      <rect x="${-R * .32}" y="${-R - 26}" width="${R * .64}" height="22" rx="8" fill="${V3.marca}" stroke="${TINTA}" stroke-width="5"/></g></svg>
      <div style="margin-top:14px;text-align:center"><div style="display:inline-block;padding:10px 26px 8px;border-radius:20px;background:${C6.marino};box-shadow:0 12px 30px rgba(4,12,28,.35)"><div style="font:800 ${e.tamHora || 70}px J;color:#fff;letter-spacing:-1px;line-height:1">${hh}:${mm}</div>${e.ejemplo === false ? '' : `<div style="font:600 30px J;color:${C6.gris};margin-top:2px">Ejemplo</div>`}</div></div>`;
  };

  // T9 · bucle de iconos que acelera: un punto azul recorre el círculo y cada vuelta dura un «acelera» (0,7) de la anterior.
  const ICO6 = {
    pedido: `<path d="M18 46 L60 30 L102 46 L60 62 Z" fill="url(#f6tapa)" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M18 46 V88 L60 104 V62 Z" fill="url(#f6carton)" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M102 46 V88 L60 104 V62 Z" fill="#7D8CA0" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M39 38 L81 54 V70" stroke="${V3.azul}" stroke-width="9" fill="none"/>`,
    factura: `<path d="M28 12 h50 l18 18 v80 h-68 Z" fill="#fff" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><rect x="38" y="30" width="30" height="10" rx="5" fill="${V3.azul}"/><path d="M38 56 h46 M38 70 h46 M38 84 h30" stroke="#C9D3E0" stroke-width="7" stroke-linecap="round"/>`,
    pdf: `<path d="M28 12 h50 l18 18 v80 h-68 Z" fill="#fff" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M38 40 h46 M38 54 h30" stroke="#C9D3E0" stroke-width="7" stroke-linecap="round"/><rect x="20" y="66" width="62" height="30" rx="7" fill="${V3.marca}" stroke="${TINTA}" stroke-width="5"/><text x="51" y="89" text-anchor="middle" font-family="J" font-weight="800" font-size="20" fill="#fff" class="nocuenta">PDF</text>`,
    sobre: `<rect x="12" y="30" width="96" height="64" rx="8" fill="#fff" stroke="${TINTA}" stroke-width="6"/><path d="M15 34 L60 68 L105 34" fill="none" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><path d="M15 34 L60 68 L105 34" fill="none" stroke="${V3.azul}" stroke-width="2"/>`,
    hoja: `<rect x="14" y="14" width="92" height="92" rx="10" fill="#fff" stroke="${TINTA}" stroke-width="6"/><path d="M14 40 h92 M14 66 h92 M46 14 v92" stroke="${V3.azul}" stroke-width="5"/>`,
    chat: `<path d="M16 22 h88 v56 h-54 l-20 18 v-18 h-14 Z" fill="#fff" stroke="${TINTA}" stroke-width="6" stroke-linejoin="round"/><circle cx="42" cy="50" r="6" fill="${V3.azul}"/><circle cx="60" cy="50" r="6" fill="${V3.azul}"/><circle cx="78" cy="50" r="6" fill="${V3.azul}"/>`,
  };
  window.ICO6 = ICO6;
  const vueltas6 = (e, u) => { const n = e.vueltas ?? 3, ac = e.acelera ?? .7, dura = e.dura ?? 4.5, d0 = dura / ((1 - Math.pow(ac, n)) / (1 - ac)); let tt = 0, dv = d0, k = 0; while (tt + dv <= u) { tt += dv; k++; if (k >= n) dv = Math.max(dv * ac, .18); else dv *= ac; } return { vuelta: k, frac: (u - tt) / dv, d0 }; };
  PINTA.bucle = function (e, d, t) {
    const u = t - e.ini, R = e.r ?? 270, cx = e.x ?? 540, cy = e.y ?? 1000, items = e.iconos || ['pedido', 'factura', 'pdf', 'sobre'], n = items.length, ent = muelle(u / .5), b = e.queda ? 0 : ease((t - (e.fin - .2)) / .2);
    const { vuelta, frac } = vueltas6(e, Math.max(0, u)), ang = -90 + 360 * (vuelta + frac), tam = e.tamIcono ?? 150;
    let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${e.colorLinea || V3.cielo}" stroke-width="8" stroke-dasharray="22 18" stroke-dashoffset="${(-ang * R * Math.PI / 180).toFixed(1)}" opacity=".85"/>`;
    const px = cx + Math.cos(ang * Math.PI / 180) * R, py = cy + Math.sin(ang * Math.PI / 180) * R;
    s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="20" fill="${V3.azul}" stroke="#fff" stroke-width="6"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="34" fill="${V3.azul}" opacity=".25"/>`;
    items.forEach((ic, i) => {
      const a = -90 + i * 360 / n, x = cx + Math.cos(a * Math.PI / 180) * R, y = cy + Math.sin(a * Math.PI / 180) * R, dif = ((ang - a) % 360 + 360) % 360, pop = dif < 40 ? 1 + .22 * (1 - dif / 40) : 1, k = clamp((u - i * .08) / .35);
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(pop * muelle(k * 1.6)).toFixed(3)})"><circle r="${tam * .58}" fill="#fff" stroke="${TINTA}" stroke-width="6"/><g transform="translate(${-tam / 2} ${-tam / 2}) scale(${tam / 120})">${ICO6[ic] || ''}</g></g>`;
      if (e.etiquetas?.[i]) s += `<text x="${x.toFixed(1)}" y="${(y + tam * .58 + 44).toFixed(1)}" text-anchor="middle" font-family="J" font-weight="800" font-size="${e.tamEtq || 34}" fill="${e.colorEtq || '#FFFFFF'}" opacity="${k}">${H6(e.etiquetas[i])}</text>`;
    });
    if (e.centro) s += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" font-family="J" font-weight="800" font-size="${e.tamCentro || 56}" fill="${e.colorEtq || '#FFFFFF'}">${H6(typeof e.centro === 'string' ? e.centro : `× ${vuelta + 1}`)}</text>`;
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${clamp(ent * 2) * (1 - b)}`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible">${s}</svg>`;
  };

  // T15 · bocadillos de pensamiento que se hinchan uno a uno (items: [{ en, txt, x, y, w, h }]); con el palito «aplasta: id»
  // lo hunden. «explota»: ancla en la que revientan todos.
  function nube(w, h, sem) {
    const n = 11; let p = '';
    for (let k = 0; k <= n; k++) { const a = k / n * 6.2832, x = Math.cos(a) * w / 2, y = Math.sin(a) * h / 2; if (!k) { p = `M${x.toFixed(1)} ${y.toFixed(1)}`; continue; } const a0 = (k - 1) / n * 6.2832, ch = Math.hypot(x - Math.cos(a0) * w / 2, y - Math.sin(a0) * h / 2); p += ` A${(ch * (.58 + azar(sem + k) * .1)).toFixed(1)} ${(ch * (.58 + azar(sem + k) * .1)).toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`; }
    return p + ' Z';
  }
  PINTA.hincha = function (e, d, t) {
    const ex = e.explota != null ? clamp((t - e.explota) / .28) : 0, b = e.queda ? 0 : ease((t - (e.fin - .16)) / .16);
    let s = '', txt = '';
    (e.items || []).forEach((it, i) => {
      const u = t - it.en; if (u < 0) return;
      const w = it.w || 440, h = it.h || 200, sc = (.3 + .7 * muelle(u / .5)) * (1 + .07 * clamp(u / 3)) * (1 + .5 * ex), op = clamp(u / .1) * (1 - ex);
      const [tx, ty] = e.cola || [540, 1100], dx = tx - it.x, dy = ty - it.y, dd = Math.hypot(dx, dy) || 1;
      s += `<g opacity="${op.toFixed(3)}"><g transform="translate(${it.x} ${it.y}) scale(${sc.toFixed(3)})"><path d="${nube(w, h, i * 7 + 3)}" transform="translate(8 12)" fill="#0B1A33" opacity=".14"/><path d="${nube(w, h, i * 7 + 3)}" fill="#fff" stroke="${TINTA}" stroke-width="8" stroke-linejoin="round"/></g>
        ${[.55, .78].map((f, j) => `<circle cx="${(it.x + dx * f * (1 - (h / 2) / dd * (1 - f))).toFixed(1)}" cy="${(it.y + dy * f).toFixed(1)}" r="${(j ? 10 : 17) * Math.min(1, sc)}" fill="#fff" stroke="${TINTA}" stroke-width="6"/>`).join('')}</g>`;
      if (ex > .3) s += Array.from({ length: 8 }, (_, k) => { const a = k * .785, r0 = w * .55 * sc, r1 = r0 + 60 * ex; return `<path d="M${(it.x + Math.cos(a) * r0).toFixed(1)} ${(it.y + Math.sin(a) * r0 * .6).toFixed(1)} L${(it.x + Math.cos(a) * r1).toFixed(1)} ${(it.y + Math.sin(a) * r1 * .6).toFixed(1)}" stroke="${TINTA}" stroke-width="7" stroke-linecap="round" opacity="${1 - ex}"/>`; }).join('');
      txt += `<div style="position:absolute;left:${it.x - w / 2 + 26}px;top:${it.y - h / 2}px;width:${w - 52}px;height:${h}px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:M;font-size:${it.tam || e.tam || 52}px;line-height:1.02;color:${TINTA};opacity:${op.toFixed(3)};transform:scale(${sc.toFixed(3)})">${acentos(it.txt, V3.marca)}</div>`;
    });
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${1 - b}`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible">${s}</svg>${txt}`;
  };

  // T19 · pantalla partida en diagonal: «izq» arriba a la izquierda (agobio) y «der» abajo a la derecha (calma); la línea
  // se dibuja de (1080, y0) a (0, y1). izq/der: { fondo, txt, en: [x, y], color }.
  PINTA.diagonal = function (e, d, t) {
    const u = t - e.ini, y0 = e.y0 ?? 560, y1 = e.y1 ?? 1500, k = out(u / (e.entra ?? .5)), kl = out((u - .15) / (e.dibuja ?? .55)), b = e.queda ? 0 : ease((t - (e.fin - .2)) / .2);
    const I = e.izq || {}, Dr = e.der || {}, v = (i) => vivo(t, i + 31);
    const etq = (o, kk) => o.txt ? `<text x="${o.en[0]}" y="${o.en[1]}" text-anchor="middle" font-family="J" font-weight="800" font-size="${o.tam || 54}" fill="${o.color || '#FFFFFF'}" opacity="${kk}">${H6(o.txt)}</text>` : '';
    d.style.cssText += `;left:0;top:0;width:1080px;height:1920px;opacity:${1 - b}`;
    d.innerHTML = `<svg width="1080" height="1920" style="position:absolute;left:0;top:0">
      <path d="M0 0 H1080 V${y0} L0 ${y1} Z" fill="${I.fondo || C6.marino}" transform="translate(${-(1 - k) * 1100} 0)"/>
      <path d="M1080 ${y0} V1920 H0 V${y1} Z" fill="${Dr.fondo || '#EEF2F8'}" transform="translate(${(1 - k) * 1100} 0)"/>
      ${etq(I, k)}${etq(Dr, k)}
      <path d="M${1100 + v(1)} ${y0 - 14} L${-20 + v(2)} ${y1 - 14}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - kl}" stroke="${TINTA}" stroke-width="22" stroke-linecap="round" fill="none"/>
      <path d="M${1100 + v(1)} ${y0 - 14} L${-20 + v(2)} ${y1 - 14}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - kl}" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" fill="none"/></svg>`;
  };

  // Orden: lo que se lee, delante; el foco y el grano, por encima de la escena (z según su sitio en el guion + 400).
  D.els.forEach((e, i) => { if (['hincha', 'reloj'].includes(e.tipo)) NODO[e.id].style.zIndex = 500 + i; if (['foco', 'grano', 'cortocircuito'].includes(e.tipo)) NODO[e.id].style.zIndex = 400 + i; });
})();
