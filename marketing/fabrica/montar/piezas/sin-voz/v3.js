// piezas/sin-voz/v3.js — escenas de los A11-A14 (2026-12-08), que sin-voz.mjs copia como piezas3.js.
// Estilos NO futuristas (regla de Mario del 2026-12-07): solo se activan si el guion lleva "estilo" (tipografico · maqueta ·
// plano · luz). Entonces este archivo pinta el fotograma entero a su manera: fondo liso ("fondo": "liso", color en
// "colorFondo"), sin rejilla, sin texto que se descifra, sin viñeta ni barrido de líneas, sin desdoble de color.
// Sin "estilo" no hace nada: A1-A10 se ven igual que antes.
//   · apila (A11): filas de texto grande que entran arriba y empujan; la pila se comprime al acelerar.
//   · frase · pasos3 · cierre3: frase grande, tres cajas con flechas y ✓, cierre con logo (y empalme para el bucle).
//   · movil3d (A12): maqueta 3D del móvil que cae, se enciende, gira y se despieza en capas con etiquetas a la derecha.
//   · plano2d + encuesta + fugas2d (A13): ilustración plana (tazas, facturas, columnas, señales), encuesta y tarjeta dibujada.
//   · mapaLuz (A14): iconos con halo y líneas de luz en arco que encienden cada destino.
// Comunes a todas: "rotulos": [{ en, txt, sub, tam }] (ficha arriba, 300-560) y "pie" (rótulo de abajo, ≈ 1530).
(() => {
  if (!G.estilo) return;
  const H = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ac = (s, c = '#2F7FE0') => H(s).replace(/\*\*(.+?)\*\*/g, `<b style="color:${c};font-weight:800">$1</b>`).replace(/\n/g, '<br>');
  const CLARO = G.tema === 'claro', FONDO = G.colorFondo || (CLARO ? '#FFFFFF' : '#0B1A33');
  const K = { marino: '#0B1A33', azul: '#2F7FE0', marca: '#1456A2', cielo: '#8CC5FF', hielo: '#DCE9FA', gris: '#526178', grisC: '#A3B3CA', linea: '#C9D3E0', tacha: '#3A4150' };
  const TXT = CLARO ? K.marino : '#FFFFFF';
  const css = document.createElement('style');
  css.textContent = `
  #titulo, #vin, #flash { display: none !important; }
  #rotulo { top: 1520px !important; font: 600 30px J !important; letter-spacing: 0 !important; color: ${CLARO ? K.gris : K.grisC} !important; text-shadow: none !important; }
  .p3 { position: absolute; }
  .p3f { position: absolute; left: 60px; width: 960px; text-align: center; font: 800 96px/1.04 J; color: ${K.marino}; white-space: nowrap; letter-spacing: -2px; }
  .p3ficha { display: inline-block; padding: 22px 38px; border-radius: 30px; font: 800 72px/1.08 J; letter-spacing: -1px; }
  .p3apila b { font-size: 1.18em; }
  .p3etq { position: absolute; white-space: nowrap; font: 800 32px J; color: ${K.marino}; background: #fff; padding: 12px 22px; border-radius: 18px; box-shadow: 0 10px 28px rgba(11,26,51,.14); display: flex; align-items: center; gap: 14px; }
  .p3etq i { font-style: normal; width: 42px; height: 42px; border-radius: 50%; background: ${K.azul}; color: #fff; font: 800 26px/42px J; text-align: center; flex: none; }
  `;
  document.head.appendChild(css);
  const bgc = $('#bg').getContext('2d');
  const LOGO_A = (px, fondo = 'linear-gradient(#3F8FEE,#1456A2)') => `<div style="width:${px}px;height:${px}px;border-radius:${px * .27}px;background:${fondo};display:flex;align-items:center;justify-content:center;box-shadow:0 18px 44px rgba(20,86,162,.35)"><div style="width:${px * .66}px;height:${px * .66}px">${LOGO}</div></div>`;
  const marca = (px, color) => `<div style="display:flex;align-items:center;justify-content:center;gap:${px * .16}px;font:800 ${px * .8}px J;letter-spacing:-3px;color:${color}">${LOGO_A(px)}nokfi</div>`;
  const pop = (pe, a, d = .45) => { const p = prog(pe, a, a + d); return p <= 0 ? 0 : back(p); };
  const ck = (s, c = K.azul) => `<svg width="${s}" height="${s}" viewBox="0 0 60 60"><circle cx="30" cy="30" r="28" fill="${c}"/><path d="M17 31 l9 9 l17 -19" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // Ficha del rótulo de arriba (300-560): cambia con fundido corto; marino sobre blanco (claro) o blanco sobre marino.
  function rotulos(e, t) {
    const rs = (e.rotulos || []).filter(r => t >= r.en); if (!rs.length) return '';
    const r = rs.at(-1), u = t - r.en, ent = r.quieto ? 1 : eo(prog(u, 0, .3)), sig = (e.rotulos || []).find(x => x.en > t), sal = sig ? prog(t, sig.en - .12, sig.en) : 0;
    const fondo = r.fondo || (CLARO ? '#FFFFFF' : '#13294B'), col = r.color || TXT, borde = CLARO ? 'box-shadow:0 14px 40px rgba(11,26,51,.12),0 0 0 2px rgba(11,26,51,.06)' : 'box-shadow:0 14px 40px rgba(0,0,0,.35),0 0 0 2px rgba(140,197,255,.18)';
    return `<div class="p3" style="left:40px;width:1000px;top:${r.y ?? 320}px;text-align:center;opacity:${ent * (1 - sal)};transform:translateY(${(1 - ent) * 26}px)">
      <div class="p3ficha" style="background:${fondo};color:${col};font-size:${r.tam || 72}px;${borde}">${ac(r.txt, CLARO ? K.azul : K.cielo)}${r.sub ? `<div style="font:600 ${r.tamSub || 36}px J;color:${r.colorSub || (CLARO ? K.gris : K.cielo)};margin-top:8px;letter-spacing:0">${ac(r.sub)}</div>` : ''}</div></div>`;
  }
  function tarjetaApp(o) {   // grabación en tarjeta blanca con sombra blanda (sin barra «hacker»)
    const k = o.w / 1080, h = o.crop.h * k;
    return `<div class="p3" style="left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${h}px;border-radius:30px;overflow:hidden;background:#fff;opacity:${o.op ?? 1};transform:rotate(${o.giro || 0}deg) scale(${o.s ?? 1});box-shadow:0 0 0 10px #fff,0 0 0 12px rgba(11,26,51,.10),0 34px 80px rgba(11,26,51,${CLARO ? .22 : .55})">
      <img src="${cuadro(o.clip, fot(o.clip, o.seg))}" style="position:absolute;left:0;top:0;width:1080px;transform-origin:0 0;transform:scale(${k}) translateY(${-o.crop.y}px)"></div>`;
  }
  const segClip = (tj, pe) => { const C = D.clips[tj.clip], d0 = typeof tj.desde === 'number' ? tj.desde : 0; return Math.min(C.fin - .05, d0 + Math.max(0, pe - (tj.espera ?? .2)) * (tj.vel ?? 1)); };

  // ════════ A11 · tipográfico ════════
  const ESC3 = {};
  ESC3.blanco = () => '';
  ESC3.apila = (e, t, pe) => {
    const filas = e.filas.filter(f => t >= f.en), top = e.top ?? 430, bajo = e.bajo ?? 1360;
    let alto = e.alto ?? 128, tam = e.tam ?? 92;
    for (const c of e.comprime || []) if (t >= c.en) { const k = eo(prog(t, c.en, c.en + .25)); alto = lerp(alto, c.alto, k); tam = lerp(tam, c.tam, k); }
    const ult = filas.at(-1), p0 = ult ? eo(prog(t, ult.en, ult.en + .16)) : 1, g0 = ult ? 1 + .08 * (1 - eo(prog(t, ult.en, ult.en + .22))) : 1;
    const cab = (e.cabecera || []).filter(c => t >= c.en).at(-1);
    let s = cab ? `<div class="p3f" style="top:${top - 118}px;font-size:60px;font-weight:800;color:${K.gris};letter-spacing:-1px">${H(cab.txt)}</div>` : '';
    const n = filas.length;
    for (let i = 0; i < n; i++) {
      const f = filas[n - 1 - i], y = top + (i - 1 + p0) * alto;
      if (y > bajo + alto) break;
      const op = (i === 0 ? cl(p0 * 1.4) : 1) * (1 - prog(y, bajo - alto * .6, bajo + alto * .2));
      s += `<div class="p3f p3fila p3apila" style="top:${y.toFixed(1)}px;height:${alto}px;font-size:${tam.toFixed(1)}px;line-height:${alto}px;opacity:${op.toFixed(3)};transform:scale(${i === 0 ? g0.toFixed(3) : 1})">${ac(f.txt)}</div>`;
    }
    return s;
  };
  ESC3.frase = (e, t, pe) => {
    const g = back(prog(pe, 0, .35));
    return `<div class="p3f" style="top:${e.y ?? 600}px;font-size:${e.tam || 110}px;line-height:1.08;white-space:normal;opacity:${cl(pe / .08)};transform:scale(${lerp(1.18, 1, g)})">${e.lineas.map((l, i) => `<div class="p3fila" style="white-space:nowrap;opacity:${cl((pe - i * .18) / .12)};transform:translateY(${(1 - eo(prog(pe, i * .18, i * .18 + .3))) * 40}px)">${ac(l)}</div>`).join('')}</div>`;
  };
  ESC3.pasos3 = (e, t, pe) => {
    const y0 = e.y ?? 470, h = e.altoCaja ?? 132, hueco = e.hueco ?? 104, w = e.w ?? 760, x = (1080 - w) / 2;
    let s = '';
    e.items.forEach((txt, i) => {
      const ent = pop(pe, i * (e.cada ?? .5)), y = y0 + i * (h + hueco), hecho = e.checks?.[i] != null && pe >= e.checks[i], kc = hecho ? back(prog(pe, e.checks[i], e.checks[i] + .3)) : 0;
      s += `<div class="p3" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:6px solid ${hecho ? K.azul : '#9DB9DD'};border-radius:30px;background:#fff;display:flex;align-items:center;justify-content:center;font:800 ${e.tamCaja || 60}px J;color:${K.marino};letter-spacing:-1px;opacity:${cl(ent * 1.5)};transform:scale(${.85 + .15 * ent});box-shadow:0 14px 34px rgba(11,26,51,${hecho ? .14 : .06})">${H(txt)}</div>`;
      if (kc > 0) s += `<div class="p3" style="left:${x + w - 40}px;top:${y - 30}px;transform:scale(${kc})">${ck(76)}</div>`;
      if (i < e.items.length - 1) { const ka = eo(prog(pe, i * (e.cada ?? .5) + .3, i * (e.cada ?? .5) + .65)), yA = y + h + 12, L = hueco - 24;
        s += `<svg class="p3" style="left:510px;top:${yA}px;overflow:visible" width="60" height="${L}"><path d="M30 0 V${L - 6}" stroke="${K.azul}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${L * ka} 999"/>${ka > .9 ? `<path d="M12 ${L - 24} L30 ${L - 4} L48 ${L - 24}" stroke="${K.azul}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`; }
    });
    if (e.pie2) { const k = eo(prog(pe, e.pie2en ?? 1.6, (e.pie2en ?? 1.6) + .35)); s += `<div class="p3f" style="top:${y0 + 3 * h + 2 * hueco + 60}px;font-size:${e.tamPie2 || 66}px;opacity:${k};transform:translateY(${(1 - k) * 30}px)">${ac(e.pie2)}</div>`; }
    return s;
  };
  ESC3.cierre3 = (e, t, pe) => {
    const a = back(prog(pe, 0, .45)), b = eo(prog(pe, .2, .55)), dur = e.fin - e.ini, emp = e.empalme ? prog(pe, dur - (e.empalme.dur ?? .35) - .07, dur - .07) : 0;
    let s = `<div class="p3" style="left:0;width:1080px;top:${e.yLogo ?? 760}px;opacity:${cl(a * 1.5) * (1 - emp)};transform:scale(${.7 + .3 * a})">${marca(150, K.marino)}</div>
      <div class="p3f" style="top:${(e.yLogo ?? 760) + 200}px;font:600 ${e.tamNota || 36}px/1.3 J;letter-spacing:0;color:${K.gris};white-space:normal;opacity:${b * (1 - emp)}">${ac(e.nota || '')}</div>`;
    if (e.empalme) s += `<div class="p3f" style="top:${e.empalme.y}px;font-size:${e.empalme.tam || 60}px;color:${e.empalme.color || K.gris};letter-spacing:-1px;opacity:${emp}">${H(e.empalme.txt)}</div>`;
    return s;
  };

  // ════════ A12 · maqueta 3D del móvil ════════
  const MW = 400, MH = 820, MR = 58, GROSOR = 30;
  function pantalla(tipo, u, e) {
    if (tipo === 'apagada') return `<div style="position:absolute;inset:0;background:linear-gradient(160deg,#1A2638,#0A1220)"></div><div style="position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.10) 42%,transparent 54%)"></div>`;
    if (tipo === 'blanco') return `<div style="position:absolute;inset:0;background:#FFFFFF"></div><div style="position:absolute;left:0;right:0;top:44%;text-align:center;opacity:.12">${LOGO_A(90, '#1456A2')}</div>`;
    if (tipo === 'hoja') {
      const n = Math.floor(6 + u * 9), filas = Array.from({ length: Math.min(n, 15) }, (_, i) => `<div style="display:flex;height:46px;border-bottom:2px solid #DCE4EE;background:${i % 2 ? '#F5F8FC' : '#fff'}"><div style="width:52px;border-right:2px solid #DCE4EE;font:600 20px/46px J;color:#8A98AB;text-align:center">${i + 2}</div>${[0, 1, 2].map(k => `<div style="flex:1;border-right:2px solid #DCE4EE;padding:15px 8px"><div style="height:14px;border-radius:7px;background:#C9D3E0;width:${40 + hash(i * 7 + k) * 55}%"></div></div>`).join('')}</div>`).join('');
      return `<div style="position:absolute;inset:0;background:#fff"><div style="height:74px;background:${K.marca};display:flex;align-items:center;padding:0 22px;font:800 24px J;color:#fff;margin-top:38px">Hoja de cálculo</div><div style="display:flex;height:42px;background:#E9EFF7;border-bottom:2px solid #C9D3E0">${['', 'A', 'B', 'C'].map((c, k) => `<div style="${k ? 'flex:1' : 'width:52px'};font:800 20px/42px J;color:#526178;text-align:center;border-right:2px solid #C9D3E0">${c}</div>`).join('')}</div>${filas}</div>`;
    }
    if (tipo === 'aviso') {
      const k = back(prog(u, .2, .7));
      return `<div style="position:absolute;inset:0;background:linear-gradient(170deg,#DCE9FA,#B7CDEB)"></div><div style="position:absolute;left:0;right:0;top:120px;text-align:center;font:800 84px J;color:${K.marino};letter-spacing:-2px">08:30</div><div style="position:absolute;left:0;right:0;top:222px;text-align:center;font:600 26px J;color:${K.gris}">${H(e.fechaAviso || 'día 1')}</div>
        <div style="position:absolute;left:20px;right:20px;top:310px;border-radius:26px;background:rgba(255,255,255,.96);padding:20px;display:flex;gap:16px;align-items:center;box-shadow:0 14px 30px rgba(11,26,51,.18);transform:translateY(${(1 - k) * -60}px) scale(${.9 + .1 * k});opacity:${cl(k * 2)}">
        <div style="width:72px;height:72px;flex:none">${LOGO_A(72)}</div><div><div style="font:600 21px J;color:${K.gris}">Nokfi · correo</div><div style="font:800 30px/1.15 J;color:${K.marino}">Tu resumen del mes</div></div>
        <svg width="56" height="44" viewBox="0 0 56 44" style="margin-left:auto;flex:none"><rect x="3" y="3" width="50" height="38" rx="6" fill="#fff" stroke="${K.marca}" stroke-width="5"/><path d="M6 7 L28 25 L50 7" fill="none" stroke="${K.marca}" stroke-width="5" stroke-linejoin="round"/></svg></div>`;
    }
    return '';
  }
  const CAPAS_ICO = [
    `<rect x="10" y="44" width="16" height="30" rx="3" fill="#2F7FE0"/><rect x="34" y="30" width="16" height="44" rx="3" fill="#2F7FE0"/><rect x="58" y="14" width="16" height="60" rx="3" fill="#1456A2"/>`,
    `<circle cx="42" cy="42" r="32" fill="none" stroke="#2F7FE0" stroke-width="10"/><path d="M42 42 V10 A32 32 0 0 1 72 50 Z" fill="#1456A2"/>`,
    `<rect x="14" y="8" width="56" height="70" rx="6" fill="#fff" stroke="#2F7FE0" stroke-width="6"/><path d="M24 28 h36 M24 42 h36 M24 56 h22" stroke="#8CC5FF" stroke-width="6" stroke-linecap="round"/>`,
    `<path d="M14 42 a28 28 0 1 1 8 20" fill="none" stroke="#2F7FE0" stroke-width="9" stroke-linecap="round"/><path d="M8 52 l14 12 l8 -16" fill="none" stroke="#2F7FE0" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<rect x="10" y="14" width="64" height="60" rx="8" fill="#fff" stroke="#2F7FE0" stroke-width="6"/><rect x="10" y="14" width="64" height="18" rx="8" fill="#1456A2"/><circle cx="42" cy="52" r="9" fill="#2F7FE0"/>`,
  ];
  function capa(i, op) {
    return `<div class="p3capa" data-i="${i}" style="position:absolute;left:12px;top:12px;width:${MW - 24}px;height:${MH - 24}px;border-radius:${MR - 10}px;background:${['#FFFFFF', '#F3F7FC', '#FFFFFF', '#F3F7FC', '#FFFFFF'][i]};border:4px solid ${K.azul};box-shadow:0 0 0 2px rgba(255,255,255,.6);opacity:${op};display:flex;align-items:center;justify-content:center">
      <svg width="200" height="200" viewBox="0 0 84 84">${CAPAS_ICO[i] || ''}</svg></div>`;
  }
  ESC3.movil3d = (e, t, pe) => {
    // pasos: { en, cae } · { en, pantalla } · { en, gira: [rx, ry, rz] } · { en, despieza: [t1…] } · { en, junta } · { en, a: [x, y, s] }
    let pos = { x: 540, y: 1040, s: 1, rx: 14, ry: -20, rz: 0 }, pant = 'apagada', pantEn = e.ini, cae = null, sep = 0, tira = 0;
    for (const p of e.pasos) {
      if (t < p.en) continue;
      const k = eio(prog(t, p.en, p.en + (p.dur ?? .7)));
      if (p.cae) cae = p.en;
      if (p.pantalla) { pant = p.pantalla; pantEn = p.en; }
      if (p.gira) { pos.rx = lerp(pos.rx, p.gira[0], k); pos.ry = lerp(pos.ry, p.gira[1], k); pos.rz = lerp(pos.rz, p.gira[2], k); }
      if (p.a) { pos.x = lerp(pos.x, p.a[0], k); pos.y = lerp(pos.y, p.a[1], k); pos.s = lerp(pos.s, p.a[2], k); }
      if (p.tira != null) tira = lerp(tira, p.tira, eio(prog(t, p.en, p.en + (p.dur ?? 1.6))));
    }
    // caída con rebote
    let alto = 0;
    if (cae != null) { const u = t - cae, T1 = .5; alto = u < T1 ? (1 - (u / T1) ** 2) * 1500 : Math.abs(Math.sin((u - T1) * 9)) * 70 * Math.exp(-(u - T1) * 5.5); }
    const desp = e.pasos.find(p => p.despieza && t >= p.en), junta = e.pasos.find(p => p.junta && t >= p.en);
    const sepK = (i) => { if (!desp) return 0; const a = desp.despieza[i] ?? 1e9; let k = back(prog(t, a, a + .5)); if (junta) k *= 1 - eio(prog(t, junta.en, junta.en + .6)); return k; };
    const gap = e.gapCapas ?? 128;
    // cuerpo: láminas apiladas de metal (canto) + trasera + pantalla
    let cuerpo = '';
    for (let z = 0; z <= GROSOR; z += 3) cuerpo += `<div style="position:absolute;inset:0;border-radius:${MR}px;background:${z === 0 || z === GROSOR ? '#C3CEDC' : `linear-gradient(90deg,#7D8CA0,#D5DDE7 30%,#EEF2F8 50%,#A7B4C4 80%,#7D8CA0)`};transform:translateZ(${-z}px)"></div>`;
    const capasHTML = [0, 1, 2, 3, 4].map(i => { const k = sepK(i); return k > .001 ? `<div style="position:absolute;inset:0;transform-style:preserve-3d;transform:translateZ(${(i + 1) * gap * k + 2}px)">${capa(i, cl(k * 3))}</div>` : ''; }).join('');
    const pantallaOp = desp ? 1 - cl(sepK(0) * 2) * (junta ? 1 - eio(prog(t, junta.en, junta.en + .6)) : 1) : 1;
    const pantallaHTML = `<div style="position:absolute;left:12px;top:12px;width:${MW - 24}px;height:${MH - 24}px;border-radius:${MR - 10}px;overflow:hidden;background:#0A1220;transform:translateZ(1px)">${pantalla(pant, t - pantEn, e)}<div style="position:absolute;left:50%;top:14px;width:110px;height:30px;margin-left:-55px;border-radius:16px;background:#0B1220"></div><div style="position:absolute;inset:0;background:linear-gradient(118deg,transparent 35%,rgba(255,255,255,.16) 45%,transparent 56%);opacity:${pantallaOp}"></div></div>`;
    const tiraHTML = tira > .01 ? `<div style="position:absolute;left:40px;top:${MH - 30}px;width:${MW - 80}px;height:${tira * 520}px;background:repeating-linear-gradient(#fff 0 44px,#DCE4EE 44px 46px);box-shadow:0 16px 30px rgba(11,26,51,.18);border-radius:0 0 12px 12px;transform:translateZ(2px)"></div>` : '';
    const marco = `<div style="position:absolute;inset:0;border-radius:${MR}px;background:linear-gradient(145deg,#2B3648,#141A24);transform:translateZ(0.5px);box-shadow:inset 0 0 0 3px #5C6A7E"></div>`;
    const sombraK = 1 - cl(alto / 900);
    let s = `<div class="p3" style="left:${pos.x - 320}px;top:${pos.y + MH * .42 * pos.s}px;width:640px;height:140px;border-radius:50%;background:radial-gradient(closest-side,rgba(11,26,51,${.32 * sombraK}),rgba(11,26,51,0));transform:scale(${(.6 + .4 * sombraK) * pos.s})"></div>`;
    s += `<div class="p3" style="left:${pos.x - MW / 2}px;top:${pos.y - MH / 2 - alto}px;width:${MW}px;height:${MH}px;transform-style:preserve-3d;transform:scale(${pos.s}) rotateX(${pos.rx}deg) rotateY(${pos.ry}deg) rotateZ(${pos.rz}deg)">${cuerpo}${marco}${pantallaHTML}${tiraHTML}${capasHTML}</div>`;
    // reloj «2 h» + «Ejemplo»
    if (e.reloj && t >= e.reloj.en && t < e.reloj.hasta) { const k = back(prog(t, e.reloj.en, e.reloj.en + .4)) * (1 - prog(t, e.reloj.hasta - .2, e.reloj.hasta)), ang = (t - e.reloj.en) * 260;
      s += `<div class="p3" style="left:${e.reloj.x}px;top:${e.reloj.y}px;width:220px;text-align:center;transform:scale(${k})"><svg width="150" height="150" viewBox="-75 -75 150 150"><circle r="66" fill="#fff" stroke="${K.marino}" stroke-width="8"/><path d="M0 0 V-46" stroke="${K.azul}" stroke-width="7" stroke-linecap="round" transform="rotate(${ang})"/><path d="M0 0 V-30" stroke="${K.marino}" stroke-width="9" stroke-linecap="round" transform="rotate(${ang / 12})"/><circle r="7" fill="${K.marino}"/></svg>
        <div style="display:inline-block;margin-top:8px;padding:8px 22px;border-radius:16px;background:${K.marino}"><div style="font:800 56px J;color:#fff;line-height:1">${H(e.reloj.txt)}</div><div style="font:600 28px J;color:${K.grisC}">Ejemplo</div></div></div>`; }
    if (e.tarjeta && t >= e.tarjeta.en) { const tj = e.tarjeta, k = back(prog(t, tj.en, tj.en + .5)); s += tarjetaApp({ ...tj, seg: segClip(tj, t - tj.en), s: .8 + .2 * k, op: cl(k * 2) }); }
    return s;
  };
  // Etiquetas de las capas, en 2D a la derecha de cada capa (después de pintar: se mide dónde ha quedado cada una).
  function etiquetasCapas(e, t) {
    const capas = [...document.querySelectorAll('.p3capa')]; if (!capas.length || !e.etiquetas) return;
    const desp = e.pasos.find(p => p.despieza && t >= p.en), junta = e.pasos.find(p => p.junta && t >= p.en); if (!desp) return;
    const fuera = junta ? eio(prog(t, junta.en, junta.en + .3)) : 0;
    let h = '';
    capas.forEach((c, j) => {
      const i = +c.dataset.i, r = c.getBoundingClientRect(), a = desp.despieza[i], k = eo(prog(t, a + .25, a + .55)) * (1 - fuera);
      if (k <= 0) return;
      const yc = r.top + r.height * .5;
      h += `<div class="p3etq" style="left:${e.xEtiquetas ?? 600}px;top:${(yc - 33).toFixed(1)}px;opacity:${k};transform:translateX(${(1 - k) * 40}px)"><i>${i + 1}</i>${H(e.etiquetas[i])}</div>`;
    });
    esc.insertAdjacentHTML('beforeend', h);
  }

  // ════════ A13 · ilustración plana ════════
  const taza = (x, y, s, op = 1) => `<svg class="p3" style="left:${x - 150 * s}px;top:${y - 150 * s}px;opacity:${op}" width="${300 * s}" height="${300 * s}" viewBox="0 0 300 300">
    <ellipse cx="150" cy="246" rx="120" ry="26" fill="#B7CDEB"/><ellipse cx="150" cy="238" rx="120" ry="26" fill="#DCE9FA"/>
    <path d="M216 120 q58 0 52 46 q-6 40 -60 40" fill="none" stroke="${K.marca}" stroke-width="22" stroke-linecap="round"/>
    <path d="M62 92 h176 l-14 116 q-4 30 -36 30 h-76 q-32 0 -36 -30 Z" fill="${K.azul}"/><path d="M62 92 h176 l-3 22 h-170 Z" fill="${K.marca}"/>
    <path d="M86 116 l10 94" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".35"/>
    <path d="M118 70 q-14 -20 0 -40 M150 70 q-14 -20 0 -40 M182 70 q-14 -20 0 -40" fill="none" stroke="${K.cielo}" stroke-width="9" stroke-linecap="round"/></svg>`;
  const factura2d = (x, y, s, imp, fecha, op = 1) => `<div class="p3" style="left:${x - 170 * s}px;top:${y - 230 * s}px;width:${340 * s}px;height:${460 * s}px;opacity:${op}">
    <div style="position:absolute;left:${14 * s}px;top:${16 * s}px;width:100%;height:100%;border-radius:${22 * s}px;background:#B7CDEB"></div>
    <div style="position:absolute;inset:0;border-radius:${22 * s}px;background:#fff;overflow:hidden"><div style="height:${70 * s}px;background:${K.azul};color:#fff;font:800 ${30 * s}px/${70 * s}px J;padding-left:${24 * s}px">FACTURA</div>
    ${[0, 1, 2].map(i => `<div style="margin:${(i ? 18 : 30) * s}px ${24 * s}px 0;height:${16 * s}px;border-radius:${8 * s}px;background:${K.linea};width:${[230, 260, 170][i] * s}px"></div>`).join('')}
    <div style="position:absolute;left:0;right:0;bottom:${96 * s}px;text-align:center;font:800 ${66 * s}px J;color:${K.marino};letter-spacing:-1px">${H(imp)}</div>
    <div style="position:absolute;left:0;right:0;bottom:${40 * s}px;text-align:center;font:600 ${34 * s}px J;color:${K.gris}">${H(fecha)}</div></div></div>`;
  ESC3.plano2d = (e, t, pe) => {
    let s = '';
    if (e.mesa) s += `<div class="p3" style="left:80px;top:${e.mesa}px;width:920px;height:36px;border-radius:18px;background:${K.hielo}"></div>`;
    if (e.modo === 'tazas') {
      const k1 = back(prog(pe, e.t1 ?? 0, (e.t1 ?? 0) + .45)), k2 = e.t2 != null ? back(prog(pe, e.t2, e.t2 + .45)) : 0;
      s += taza(e.x1 ?? 340, e.y ?? 980, .95 * k1 + .001, cl(k1 * 2)) + (k2 > 0 ? taza(e.x2 ?? 740, e.y ?? 980, .95 * k2 + .001, cl(k2 * 2)) : '');
      if (e.tacha != null && pe >= e.tacha) { const k = eo(prog(pe, e.tacha, e.tacha + .35)), x0 = (e.x2 ?? 740) - 170, y0 = (e.y ?? 980) - 150;
        s += `<svg class="p3" style="left:${x0}px;top:${y0}px;overflow:visible" width="340" height="300"><path d="M10 20 L330 280" stroke="${K.tacha}" stroke-width="26" stroke-linecap="round" stroke-dasharray="${420 * k} 999"/><path d="M330 20 L10 280" stroke="${K.tacha}" stroke-width="26" stroke-linecap="round" stroke-dasharray="${420 * cl(k * 2 - 1)} 999"/></svg>`; }
    }
    if (e.modo === 'facturas') {   // las tazas se transforman (escala + fundido) en dos facturas iguales
      const m = eio(prog(pe, 0, .6)), f1 = back(prog(pe, .3, .8)), f2 = back(prog(pe, .45, .95));
      if (m < 1) s += taza(e.x1 ?? 340, e.y ?? 980, .95 * (1 - m * .7), 1 - m) + taza(e.x2 ?? 740, e.y ?? 980, .95 * (1 - m * .7), 1 - m);
      s += factura2d(e.x1 ?? 330, (e.y ?? 980) + 10, .95 * f1 + .001, e.importe, e.fechas[0], cl(f1 * 2)) + factura2d(e.x2 ?? 750, (e.y ?? 980) + 10, .95 * f2 + .001, e.importe, e.fechas[1], cl(f2 * 2));
      if (e.ejemplo) { const k = eo(prog(pe, 1.0, 1.3)); s += `<div class="p3f" style="top:${(e.y ?? 980) + 270}px;font:600 34px J;letter-spacing:0;color:${K.gris};opacity:${k}">${H(e.ejemplo)}</div>`; }
      if (e.igual != null && pe >= e.igual) { const k = back(prog(pe, e.igual, e.igual + .35)); s += `<div class="p3" style="left:490px;top:${(e.y ?? 980) - 50}px;width:100px;text-align:center;font:800 100px/100px J;color:${K.azul};transform:scale(${k})">=</div>`; }
    }
    if (e.modo === 'columnas') {   // tres meses de un proveedor y dos señales con ✓
      const base = e.yBase ?? 1010, ancho = 150;
      e.meses.forEach((mz, i) => {
        const k = eo(prog(pe, .1 + i * .18, .5 + i * .18)), x = 220 + i * 250, hb = (mz.alto ?? 200) * k;
        s += `<div class="p3" style="left:${x}px;top:${base - hb}px;width:${ancho}px;height:${hb}px;border-radius:18px 18px 6px 6px;background:${mz.doble ? `linear-gradient(${K.marca} 0 50%, #fff 50% 51%, ${K.azul} 51%)` : K.azul}"></div>
          <div class="p3" style="left:${x - 30}px;top:${base + 14}px;width:${ancho + 60}px;text-align:center;font:800 38px J;color:${K.marino};opacity:${k}">${H(mz.mes)}</div>
          <div class="p3" style="left:${x - 40}px;top:${base - hb - 56}px;width:${ancho + 80}px;text-align:center;font:800 34px J;color:${K.gris};opacity:${prog(pe, .4 + i * .18, .7 + i * .18)}">${H(mz.txt || '')}</div>`;
      });
      (e.senales || []).forEach((sn, i) => {
        const en = e.senalesEn[i], k = back(prog(pe, en, en + .4)), y = (e.ySenales ?? 1110) + i * 128;
        if (pe < en) return;
        s += `<div class="p3" style="left:90px;top:${y}px;width:900px;height:108px;border-radius:26px;background:${K.hielo};display:flex;align-items:center;gap:22px;padding:0 26px;opacity:${cl(k * 2)};transform:translateX(${(1 - k) * -60}px)">${ck(64)}<span style="font:800 42px J;color:${K.marino};white-space:nowrap">${H(sn)}</span></div>`;
      });
    }
    if (e.modo === 'final') {
      s += taza(340, e.y ?? 1040, .8, 1) + taza(740, e.y ?? 1040, .8, 1);
      const k = eo(prog(pe, .15, .45)), x0 = 570, y0 = (e.y ?? 1040) - 126;
      s += `<svg class="p3" style="left:${x0}px;top:${y0}px;overflow:visible" width="340" height="300"><path d="M10 20 L320 240" stroke="${K.tacha}" stroke-width="24" stroke-linecap="round" stroke-dasharray="${400 * k} 999"/><path d="M320 20 L10 240" stroke="${K.tacha}" stroke-width="24" stroke-linecap="round" stroke-dasharray="${400 * cl(k * 2 - 1)} 999"/></svg>`;
      const a = back(prog(pe, .3, .75)); s += `<div class="p3" style="left:0;width:1080px;top:${e.yLogo ?? 1330}px;opacity:${cl(a * 1.5)};transform:scale(${.7 + .3 * a})">${marca(110, K.marino)}</div>`;
    }
    return s;
  };
  ESC3.encuesta = (e, t, pe) => {
    let s = '';
    e.opciones.forEach((op, i) => {
      const k = back(prog(pe, .1 + i * .15, .5 + i * .15)), y = (e.y ?? 820) + i * 200, llena = op.llena ? eio(prog(pe, e.llenaEn ?? .8, (e.llenaEn ?? .8) + 1.2)) * op.llena : 0;
      s += `<div class="p3" style="left:120px;top:${y}px;width:840px;height:150px;border-radius:75px;background:#fff;border:6px solid ${op.llena ? K.azul : '#9DB9DD'};overflow:hidden;opacity:${cl(k * 2)};transform:scale(${.85 + .15 * k})">
        <div style="position:absolute;left:0;top:0;bottom:0;width:${llena * 100}%;background:${K.hielo}"></div>
        <div style="position:absolute;inset:0;display:flex;align-items:center;padding-left:54px;font:800 64px J;color:${K.marino}">${H(op.txt)}</div></div>`;
    });
    if (e.nota) s += `<div class="p3f" style="top:${(e.y ?? 820) + 420}px;font:600 34px J;letter-spacing:0;color:${K.gris};opacity:${prog(pe, 1, 1.4)}">${H(e.nota)}</div>`;
    return s;
  };
  ESC3.fugas2d = (e, t, pe) => {   // tarjeta dibujada con los textos de la app (pestaña Fugas) y el rótulo «Ejemplo»
    const k = back(prog(pe, 0, .5)), m = (a) => eo(prog(pe, a, a + .35));
    const fila = (txt, sub, a) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:20px 24px;margin:0 -8px;border-top:2px solid #E3EAF3;opacity:${m(a)};transform:translateY(${(1 - m(a)) * 20}px)"><div><div style="font:800 40px J;color:${K.marino}">${H(txt)}</div><div style="font:600 30px J;color:${K.gris};margin-top:4px">${H(sub)}</div></div><div style="font:800 40px J;color:${K.marino};white-space:nowrap">${H(e.importe)}</div></div>`;
    return `<div class="p3" style="left:90px;top:${e.y ?? 660}px;width:900px;border-radius:34px;background:#fff;padding:34px 40px 26px;opacity:${cl(k * 2)};transform:scale(${.85 + .15 * k}) rotate(-1deg);box-shadow:0 0 0 2px #E3EAF3,0 30px 70px rgba(11,26,51,.16)">
      <div style="display:flex;align-items:center;gap:16px"><div style="padding:8px 20px;border-radius:999px;background:${K.hielo};font:800 30px J;color:${K.marca}">Fugas</div><div style="margin-left:auto;padding:8px 20px;border-radius:999px;background:${K.marino};font:800 30px J;color:#fff">Ejemplo</div></div>
      <div style="font:800 50px/1.1 J;color:${K.marino};margin-top:26px">Posibles cargos duplicados</div>
      <div style="font:600 34px J;color:${K.gris};margin:8px 0 14px">mismo importe en menos de 7 días</div>
      ${fila(e.proveedor, e.fechas[0], .5)}${fila(e.proveedor, e.fechas[1], .75)}
      <div style="position:absolute;left:20px;right:20px;top:${e.marcaY ?? 300}px;height:236px;border:7px solid ${K.azul};border-radius:26px;opacity:${prog(pe, 1.2, 1.5)};box-shadow:0 0 0 ${8 * (1 - prog(pe, 1.2, 1.7))}px rgba(47,127,224,.25)"></div></div>`;
  };

  // ════════ A14 · mapa de luz (marino liso, sin rejilla) ════════
  const ICOL = {
    hoja: (c) => `<rect x="18" y="18" width="84" height="84" rx="12" fill="none" stroke="${c}" stroke-width="8"/><path d="M18 46 h84 M18 74 h84 M50 18 v84" stroke="${c}" stroke-width="7"/>`,
    correo: (c) => `<rect x="14" y="30" width="92" height="62" rx="10" fill="none" stroke="${c}" stroke-width="8"/><path d="M18 36 L60 68 L102 36" fill="none" stroke="${c}" stroke-width="8" stroke-linejoin="round"/>`,
    chat: (c) => `<path d="M16 24 h88 v54 h-52 l-22 20 v-20 h-14 Z" fill="none" stroke="${c}" stroke-width="8" stroke-linejoin="round"/><circle cx="42" cy="51" r="7" fill="${c}"/><circle cx="60" cy="51" r="7" fill="${c}"/><circle cx="78" cy="51" r="7" fill="${c}"/>`,
  };
  ESC3.mapaLuz = (e, t, pe) => {
    const C = e.centro || [540, 1020], zoom = (e.alejar ? 1 - .1 * eio(prog(t, e.alejar, e.alejar + 1)) : 1);
    let svg = '', html = '';
    const apaga = (i) => e.apagaEn ? prog(t, e.apagaEn[i], e.apagaEn[i] + .35) : 0;
    e.destinos.forEach((d, i) => {
      const ev = (e.eventos || []).find(x => x.hacia === i), [x, y] = d.en, mx = (C[0] + x) / 2 + (d.curva ?? 0) * (y - C[1]) * .35, my = (C[1] + y) / 2 - (d.curva ?? 0) * (x - C[0]) * .35;
      const path = `M${C[0]} ${C[1]} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x} ${y}`;
      let k = ev ? eio(prog(t, ev.en, ev.en + (ev.dur ?? .9))) : 0; const off = apaga(i), late = e.late != null && t >= e.late && t < e.late + 1 ? Math.exp(-((t - e.late) % .5) * 5) : 0;
      const luz = k >= 1 ? 1 - off : 0;
      svg += `<path d="${path}" fill="none" stroke="#1D3A66" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" opacity="${1 - k * .6}"/>`;
      if (k > 0 && off < 1) {
        svg += `<path d="${path}" pathLength="1" fill="none" stroke="#2F7FE0" stroke-width="${16 + 10 * late}" stroke-linecap="round" stroke-dasharray="${k} 2" opacity="${.35 * (1 - off)}" filter="url(#p3blur)"/>
          <path d="${path}" pathLength="1" fill="none" stroke="#CFE3FF" stroke-width="${6 + 3 * late}" stroke-linecap="round" stroke-dasharray="${k} 2" opacity="${1 - off}"/>`;
        if (k < 1) { const q = (a, b, c, s) => (1 - s) ** 2 * a + 2 * (1 - s) * s * b + s * s * c, hx = q(C[0], mx, x, k), hy = q(C[1], my, y, k);
          svg += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="26" fill="#8CC5FF" opacity=".45" filter="url(#p3blur)"/><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="11" fill="#FFFFFF"/>`; }
        else { const vv = ((t * .7 + i * .33) % 1); const q = (a, b, c, s) => (1 - s) ** 2 * a + 2 * (1 - s) * s * b + s * s * c;
          svg += `<circle cx="${q(C[0], mx, x, vv).toFixed(1)}" cy="${q(C[1], my, y, vv).toFixed(1)}" r="8" fill="#FFFFFF" opacity="${.85 * (1 - off)}"/>`; }
      }
      const enc = luz * (1 + .12 * late), r = 82;
      svg += `<circle cx="${x}" cy="${y}" r="${r + 40}" fill="#2F7FE0" opacity="${.35 * enc}" filter="url(#p3blur)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${enc > .5 ? '#FFFFFF' : '#10264A'}" stroke="${enc > .5 ? '#CFE3FF' : '#2F4A73'}" stroke-width="5"/>`;
      svg += `<g transform="translate(${x - 52} ${y - 52}) scale(.866)">${ICOL[d.icono]((enc > .5 ? K.marca : '#5C7BA6'))}</g>`;
      html += `<div class="p3" style="left:${x - 200}px;top:${y < C[1] ? y - r - 64 : y + r + 18}px;width:400px;text-align:center;font:800 36px J;color:${enc > .5 ? '#FFFFFF' : K.grisC}">${H(d.txt)}</div>`;
    });
    // centro: Nokfi con halo que late; al principio, una flecha de «recargar» que gira (mirar a mano)
    const pulso = .5 + .5 * Math.sin(t * 3.2);
    svg += `<circle cx="${C[0]}" cy="${C[1]}" r="${130 + 10 * pulso}" fill="#2F7FE0" opacity="${.22 + .1 * pulso}" filter="url(#p3blur)"/>`;
    html += `<div class="p3" style="left:${C[0] - 80}px;top:${C[1] - 80}px">${LOGO_A(160)}</div>`;
    if (e.recarga && t < e.recarga) { const op = 1 - prog(t, e.recarga - .3, e.recarga); svg += `<g transform="translate(${C[0] + 120} ${C[1] - 120}) rotate(${t * 220})" opacity="${op}"><path d="M-30 0 a30 30 0 1 1 9 21" fill="none" stroke="#8CC5FF" stroke-width="9" stroke-linecap="round"/><path d="M-40 6 l10 -16 l12 15" fill="none" stroke="#8CC5FF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
    let s = `<div class="p3" style="left:0;top:0;width:1080px;height:1920px;transform-origin:${C[0]}px ${C[1]}px;transform:scale(${zoom})"><svg class="p3" style="left:0;top:0" width="1080" height="1920"><defs><filter id="p3blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter></defs>${svg}</svg>${html}</div>`;
    if (e.tarjeta && t >= e.tarjeta.en && t < (e.tarjeta.hasta ?? 1e9)) { const tj = e.tarjeta, k = back(prog(t, tj.en, tj.en + .5)) * (1 - prog(t, (tj.hasta ?? 1e9) - .25, tj.hasta ?? 1e9));
      s += `<div class="p3" style="left:0;top:0;width:1080px;height:1920px;background:rgba(6,14,30,${.88 * cl(k)})"></div>` + tarjetaApp({ ...tj, seg: segClip(tj, t - tj.en), s: .8 + .2 * k, op: cl(k * 2) }); }
    if (e.cierre && t >= e.cierre) { const a = back(prog(t, e.cierre, e.cierre + .5)), sal = e.cierreHasta ? prog(t, e.cierreHasta - .3, e.cierreHasta) : 0; s += `<div class="p3" style="left:0;width:1080px;top:${e.yLogo ?? 1500}px;opacity:${cl(a * 1.5) * (1 - sal)};transform:scale(${.7 + .3 * a})">${marca(96, '#FFFFFF')}</div>`; }
    return s;
  };

  // ── Bucle de pintado propio (sustituye al de piezas/sin-voz/pagina.html solo con «estilo») ──
  window.pinta = async (t) => {
    bgc.fillStyle = FONDO; bgc.fillRect(0, 0, 1080, 1920);
    if (G.fondo !== 'liso' && G.degradado) { const g = bgc.createRadialGradient(540, 900, 50, 540, 900, 1300); g.addColorStop(0, G.degradado[0]); g.addColorStop(1, G.degradado[1]); bgc.fillStyle = g; bgc.fillRect(0, 0, 1080, 1920); }
    const e = G.escenas.find(s => t >= s.ini && t < s.fin) || G.escenas.at(-1), pe = t - e.ini;
    esc.style.transform = 'none'; esc.style.filter = 'none';
    const sal = e.sale === 'nada' || G.bucle && e === G.escenas.at(-1) ? 0 : prog(t, e.fin - .14, e.fin);
    esc.innerHTML = `<div class="p3" style="left:0;top:0;width:1080px;height:1920px;opacity:${1 - sal};transform-style:preserve-3d">${ESC3[e.tipo](e, t, pe)}</div>` + rotulos(e, t);
    if (e.tipo === 'movil3d') etiquetasCapas(e, t);
    // ajustar al ancho: ninguna fila de texto grande se sale de 960 px
    for (const f of esc.querySelectorAll('.p3fila')) { const w = f.scrollWidth, max = 960; if (w > max) { f.style.transform = `${f.style.transform || ''} scale(${(max / w).toFixed(3)})`; f.style.transformOrigin = '50% 50%'; } }
    $('#rotulo').textContent = e.pies ? (e.pies.filter(x => t >= x.en).at(-1)?.txt ?? '') : (e.pie ?? (e.sinPie ? '' : G.rotulo || ''));
    await Promise.all([...document.images].map(i => i.complete ? null : i.decode().catch(() => null)));
  };
})();
