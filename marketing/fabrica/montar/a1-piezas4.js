// a1-piezas4.js — estilo «anuncio» (réplica de anuncio de producto, 2026-12-10), que a1.mjs copia como piezas4.js.
// Solo actúa si el guion lleva "estilo": "anuncio"; entonces pinta el fotograma entero a su manera (sustituye al pintado
// de a1-pagina.html y de a1-piezas3.js). Sin ese estilo no hace nada: los A1-A14 se ven igual que antes.
//
// Escenas ("tipo"), con todos sus tiempos relativos al inicio de la escena (así encajan con la voz, ver a1.mjs):
//   · papeles     tarjetas de plazos que caen en un montón desordenado; el número del titular cuenta con ellas.
//   · palabra     titular + una palabra gigante que entra desenfocada y golpea ("ASÍ."); detrás, el montón borroso.
//   · marca       logo y nombre que se enfocan, con un destello que los cruza.
//   · dispositivo portátil o móvil con una grabación de la app; de su pantalla «saltan» tarjetas en 3D (recortes reales
//                 de la grabación) que se colocan delante, con estela de movimiento.
//   · dos         «Ser autónomo son DOS trabajos» → se tacha → «vuelve a ser UN SOLO trabajo».
//   · cta         logo, botón con brillo y la web.
// Comunes: "lineas" del titular [{ t: "Tu **IVA**…", en }] (palabra a palabra, desenfoque → nitidez; **acento** en azul
// claro), "seccion": "azul" (sección a todo color), "pie" (rótulo pequeño de abajo), "camara" (acercamiento lento, 0-0.08).
(() => {
  if (G.estilo !== 'anuncio') return;
  const H = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const K = { noche: '#040A16', marino: '#0B1A33', azul: '#2F7FE0', marca: '#1456A2', cielo: '#8CC5FF', hielo: '#DCE9FA', gris: '#8FA3BF' };
  const RECURSOS = D.recursos;
  const css = document.createElement('style');
  css.textContent = `
  #titulo, #vin, #flash, #rotulo { display: none !important; }
  .q { position: absolute; }
  .qt { position: absolute; left: 50px; width: 980px; text-align: center; font: 800 84px/1.1 J; color: #fff; letter-spacing: -2px; }
  .qt .w { display: inline-block; white-space: pre; }
  .qt .ac { background: linear-gradient(100deg, #5AA8FF, #B5DAFF 70%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .qt.claro .ac { background: none; color: #0B1A33; -webkit-background-clip: border-box; }
  .qpie { position: absolute; left: 0; width: 1080px; top: 1560px; text-align: center; }
  .qpie span { display: inline-block; font: 600 30px J; color: rgba(205,222,245,.85); padding: 10px 24px; border-radius: 30px; background: rgba(11,26,51,.55); border: 1.5px solid rgba(140,197,255,.22); }
  .qgrano { position: absolute; inset: -200px; background: url('${RECURSOS}/texturas/grano.png'); opacity: .07; mix-blend-mode: overlay; pointer-events: none; }
  `;
  document.head.appendChild(css);
  const bgc = $('#bg').getContext('2d');
  const escenaEn = (t) => G.escenas.find(s => t >= s.ini && t < s.fin) || G.escenas.at(-1);
  const ESC4 = {};

  // ── Fondo: noche con dos halos azules que se mueven despacio, o sección azul a todo color ──
  function fondo(t, e, k = 1) {
    const g = bgc;
    if (e.seccion === 'azul') {
      const gr = g.createLinearGradient(0, 0, 1080, 1920); gr.addColorStop(0, '#3D95F5'); gr.addColorStop(1, '#1456A2');
      g.globalAlpha = k; g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920);
      const h = g.createRadialGradient(300 + 80 * Math.sin(t * .3), 400, 50, 300, 400, 900); h.addColorStop(0, 'rgba(255,255,255,.22)'); h.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = h; g.fillRect(0, 0, 1080, 1920); g.globalAlpha = 1; return;
    }
    g.globalAlpha = k; g.fillStyle = K.noche; g.fillRect(0, 0, 1080, 1920);
    const halo = (x, y, r, c) => { const h = g.createRadialGradient(x, y, 10, x, y, r); h.addColorStop(0, c); h.addColorStop(1, 'rgba(4,10,22,0)'); g.fillStyle = h; g.fillRect(0, 0, 1080, 1920); };
    halo(220 + 120 * Math.sin(t * .23), 260 + 90 * Math.cos(t * .17), 900, 'rgba(47,127,224,.30)');
    halo(900 + 90 * Math.cos(t * .19), 1650 + 120 * Math.sin(t * .21), 1000, 'rgba(20,86,162,.42)');
    halo(540, 1050, 700, 'rgba(76,155,255,.10)');
    g.globalAlpha = 1;
  }

  // ── Titular: palabra a palabra, de desenfocado a nítido; sale desenfocándose ──
  // "lineas" va arriba (yTitulo, 250); "lineasAbajo", debajo de la pieza (yAbajo). Cada línea: { t, en, hasta, tam, paso,
  // cuenta: [desde, hasta, inicio, duración] para que el número de la línea cuente }.
  function bloque(e, pe, lineas, top) {
    if (!lineas) return '';
    const sal = e.sale === 'nada' ? 0 : prog(pe, (e.fin - e.ini) - .3, (e.fin - e.ini) - .05);
    let html = '';
    lineas.forEach((ln, li) => {
      if (ln.hasta != null && pe >= ln.hasta + .3) return;
      if (ln.en != null && pe < ln.en - .05 && ln.ocupa === false) return;
      const fuera = ln.hasta != null ? prog(pe, ln.hasta, ln.hasta + .3) : 0;
      const tam = ln.tam || e.tamTitulo || 84;
      const partes = ln.t.split(/(\*\*.+?\*\*)/).filter(Boolean);   // **acento** (admite un * suelto dentro: VERI*FACTU)
      let fila = '', n = 0;
      for (const p of partes) {
        const acento = p.startsWith('**');
        for (const w of (acento ? p.slice(2, -2) : p).split(/(?<= )/)) {
          const a = (ln.en ?? .1 + li * .35) + n * (ln.paso ?? .085), k = eo(prog(pe, a, a + .38));
          const cuenta = ln.cuenta && /\d/.test(w) ? String(Math.round(lerp(ln.cuenta[0], ln.cuenta[1], cl((pe - ln.cuenta[2]) / ln.cuenta[3])))) + w.replace(/\d+/, '') : w;
          fila += `<span class="w${acento ? ' ac' : ''}" style="opacity:${k};filter:blur(${((1 - k) * 16).toFixed(1)}px);transform:translateY(${((1 - k) * 34).toFixed(1)}px) scale(${(.94 + .06 * k).toFixed(3)})">${H(cuenta)}</span>`;
          n++;
        }
      }
      html += `<div style="font-size:${tam}px;line-height:1.1;opacity:${1 - fuera};filter:blur(${(fuera * 14).toFixed(1)}px)">${fila}</div>`;
    });
    return `<div class="qt${e.seccion === 'azul' && e.acentoOscuro ? ' claro' : ''}" style="top:${top}px;opacity:${1 - sal};filter:blur(${(sal * 16).toFixed(1)}px);transform:translateY(${(-sal * 30).toFixed(1)}px)">${html}</div>`;
  }
  const titular = (e, pe) => bloque(e, pe, e.lineas, e.yTitulo ?? 250) + bloque(e, pe, e.lineasAbajo, e.yAbajo ?? 1180);

  // ════════ papeles: tarjetas de plazos que caen en un montón ════════
  const papel = (c, x, y, giro, s, op, bl) => `<div class="q" style="left:${x - 190}px;top:${y - 120}px;width:380px;height:240px;border-radius:26px;background:linear-gradient(170deg,#FFFFFF,#E9F0F9);opacity:${op};filter:blur(${bl.toFixed(1)}px);transform:rotate(${giro.toFixed(2)}deg) scale(${s.toFixed(3)});box-shadow:0 30px 60px rgba(0,0,0,.45),0 0 0 1px rgba(11,26,51,.06)">
    <div style="position:absolute;left:30px;top:28px;font:600 24px J;color:#526178;letter-spacing:1px">${H(c[1])}</div>
    <div style="position:absolute;left:30px;top:62px;font:800 52px J;color:#0B1A33;letter-spacing:-1px">${H(c[0])}</div>
    <div style="position:absolute;left:30px;bottom:30px;display:flex;align-items:center;gap:12px"><div style="width:44px;height:44px;border-radius:12px;background:#2F7FE0;display:flex;align-items:center;justify-content:center"><div style="width:22px;height:18px;border:3px solid #fff;border-radius:4px;border-top-width:7px"></div></div><div style="font:800 34px J;color:#1456A2">${H(c[2])}</div></div></div>`;
  function montonPapeles(e, pe, desenfoque = 0, oscuro = 0) {
    const cs = e.papeles || G.papeles; let s = '';
    cs.forEach((c, i) => {
      const a = (e.cae ?? .25) + i * (e.cada ?? .3);
      const p = pe >= a ? eo(prog(pe, a, a + .42)) : 0; if (!p && !desenfoque) return;
      const kk = desenfoque ? 1 : p;
      const dx = (hash(i * 3.1) - .5) * 520, dy = (hash(i * 7.7) - .5) * 520, gf = (hash(i * 5.3) - .5) * 34;
      const x0 = 540 + (hash(i + 2) > .5 ? 1 : -1) * 900, y0 = 300 + hash(i + 9) * 1400;
      const x = lerp(x0, 540 + dx, kk), y = lerp(y0, 1060 + dy * .8, kk), giro = lerp(gf * 3, gf, kk);
      const vel = kk < 1 ? Math.sin(Math.PI * kk) : 0;
      s += papel(c, x, y, giro, 1.08 - .08 * kk, 1, vel * 10 + desenfoque);
    });
    return `<div class="q" style="left:0;top:0;width:1080px;height:1920px;opacity:${1 - oscuro}">${s}</div>`;
  }
  const chip = (txt, x, y, k, giro = 0) => `<div class="q" style="left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(${giro}deg) scale(${(.6 + .4 * k).toFixed(3)});opacity:${cl(k * 1.4)};padding:18px 34px;border-radius:40px;background:rgba(11,26,51,.92);border:2px solid rgba(140,197,255,.45);font:800 44px J;color:#fff;white-space:nowrap;box-shadow:0 20px 50px rgba(0,0,0,.5)">${H(txt)}</div>`;
  ESC4.papeles = (e, t, pe) => {
    let s = montonPapeles(e, pe);
    for (const c of e.chips || []) { const k = pe >= c.en ? back(prog(pe, c.en, c.en + .4)) : 0; if (k) s += chip(c.txt, c.x, c.y, k, c.giro || 0); }
    return s;
  };

  // ════════ palabra: «ASÍ.» gigante que golpea ════════
  ESC4.palabra = (e, t, pe) => {
    const prev = G.escenas.find(x => x.tipo === 'papeles');
    let s = prev ? montonPapeles(prev, 99, 6 + 6 * prog(pe, 0, 1), .7 + .25 * prog(pe, 0, 1)) : '';
    const w = e.palabra, k = pe >= w.en ? eo(prog(pe, w.en, w.en + .32)) : 0;
    if (k) {
      const sacude = Math.exp(-Math.max(0, pe - w.en - .32) * 10) * (pe > w.en + .3 ? 1 : 0);
      s += `<div class="q" style="left:0;width:1080px;top:${w.y ?? 860}px;text-align:center;font:800 ${w.tam ?? 300}px/1 J;letter-spacing:-8px;opacity:${k};filter:blur(${((1 - k) * 30).toFixed(1)}px);transform:scale(${(1.5 - .5 * k + .03 * sacude).toFixed(3)}) translateX(${((hash(Math.floor(pe * 60)) - .5) * 20 * sacude).toFixed(1)}px)">
        <span style="background:linear-gradient(100deg,#3D95F5,#A9D4FF);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 40px rgba(76,155,255,.55))">${H(w.txt)}</span></div>`;
    }
    return s;
  };

  // ════════ marca: logo + nombre ════════
  const logoCaja = (px) => `<div style="width:${px}px;height:${px}px;border-radius:${px * .27}px;background:linear-gradient(140deg,#3F8FEE,#1456A2);display:flex;align-items:center;justify-content:center;box-shadow:0 0 60px rgba(76,155,255,.55),inset 0 0 0 3px rgba(255,255,255,.18)"><div style="width:${px * .66}px;height:${px * .66}px">${LOGO}</div></div>`;
  const marcaHTML = (px) => `<div style="display:flex;align-items:center;justify-content:center;gap:${px * .2}px;font:800 ${px * .86}px J;letter-spacing:-4px;color:#fff">${logoCaja(px)}nokfi</div>`;
  ESC4.marca = (e, t, pe) => {
    const k = eo(prog(pe, e.en ?? .05, (e.en ?? .05) + .55));
    const barrido = prog(pe, .45, 1.1);
    return `<div class="q" style="left:0;width:1080px;top:${e.yMarca ?? 860}px;opacity:${k};filter:blur(${((1 - k) * 24).toFixed(1)}px);transform:scale(${(1.25 - .25 * k + .03 * prog(pe, 0, e.fin - e.ini)).toFixed(3)})">${marcaHTML(e.tam ?? 170)}
      <div style="position:absolute;inset:-40px 0;background:linear-gradient(100deg,transparent ${barrido * 140 - 30}%,rgba(255,255,255,.55) ${barrido * 140 - 20}%,transparent ${barrido * 140 - 10}%);mix-blend-mode:overlay"></div></div>`;
  };

  // ════════ dispositivo: portátil o móvil con la app, y tarjetas que saltan ════════
  const PORTATIL = { x: 40, y: 640, w: 1000, borde: 22, rec: [1920, 1200] };
  const MOVIL = { x: 300, y: 600, w: 480, borde: 16, rec: [780, 1688] };
  function pantalla(e, d, pe) {
    // Rectángulo de la pantalla en el lienzo (sin la cámara) y factor grabación → lienzo.
    const D0 = e.disp === 'movil' ? MOVIL : PORTATIL, rec = D.clips[e.clip].rec || D0.rec;
    const w = (e.ancho ?? D0.w) - 2 * D0.borde, x = (e.x ?? D0.x) + D0.borde, y = (e.y ?? D0.y) + D0.borde;
    return { x, y, w, h: w * rec[1] / rec[0], k: w / rec[0], D0 };
  }
  function segDe(e, pe, vel = e.vel ?? 1) {
    const C = D.clips[e.clip], d0 = typeof e.desde === 'number' ? e.desde : 0;
    return Math.min(C.fin - .05, d0 + Math.max(0, pe - (e.espera ?? 0)) * vel);
  }
  function dispositivo(e, pe, P) {
    const img = `<img src="${cuadro(e.clip, fot(e.clip, segDe(e, pe)))}" style="position:absolute;left:0;top:0;width:${P.w}px;height:${P.h}px">`;
    const reflejo = `<div style="position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.10) 0%,rgba(255,255,255,0) 38%,rgba(255,255,255,0) 100%)"></div>`;
    if (e.disp === 'movil') {
      const b = P.D0.borde, W = P.w + 2 * b, Hh = P.h + 2 * b, R = 64;
      return `<div class="q" style="left:${P.x - b}px;top:${P.y - b}px;width:${W}px;height:${Hh}px;border-radius:${R}px;background:linear-gradient(145deg,#3A4558,#10151F 45%,#2A3344);box-shadow:inset 0 0 0 2px rgba(200,215,235,.35),0 50px 110px rgba(0,0,0,.65),0 0 80px rgba(47,127,224,.22)">
        <div style="position:absolute;left:${b}px;top:${b}px;width:${P.w}px;height:${P.h}px;border-radius:${R - b}px;overflow:hidden;background:#000">${img}${reflejo}
        <div style="position:absolute;left:50%;top:14px;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#000"></div></div></div>`;
    }
    const b = P.D0.borde, W = P.w + 2 * b, Hh = P.h + 2 * b;
    return `<div class="q" style="left:${P.x - b}px;top:${P.y - b}px;width:${W}px;height:${Hh}px;border-radius:26px 26px 8px 8px;background:#0C1019;box-shadow:inset 0 0 0 2px rgba(170,190,215,.28),0 0 90px rgba(47,127,224,.20)">
        <div style="position:absolute;left:${b}px;top:${b}px;width:${P.w}px;height:${P.h}px;border-radius:6px;overflow:hidden;background:#000">${img}${reflejo}</div>
        <div style="position:absolute;left:50%;top:8px;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:#2A3242"></div></div>
      <div class="q" style="left:${P.x - b - 60}px;top:${P.y + P.h + b - 2}px;width:${W + 120}px;height:34px;border-radius:2px 2px 26px 26px;background:linear-gradient(#C7D0DC,#8994A5 55%,#5C6676);box-shadow:0 40px 80px rgba(0,0,0,.7)">
        <div style="position:absolute;left:50%;top:0;width:180px;height:12px;margin-left:-90px;border-radius:0 0 12px 12px;background:#77818F"></div></div>`;
  }
  function saltos(e, pe, P) {
    let s = '', foco = 0;
    for (const c of e.saca || []) {
      if (pe < c.en) continue;
      if (c.hasta != null && pe > c.hasta + .3) continue;
      const p = eio(prog(pe, c.en, c.en + (c.dur ?? .55))), fuera = c.hasta != null ? eo(prog(pe, c.hasta, c.hasta + .3)) : 0;
      foco = Math.max(foco, p * (1 - fuera));
      const [cx, cy, cw, ch] = c.crop, k0 = P.k;
      const x0 = P.x + cx * k0, y0 = P.y + cy * k0, w0 = cw * k0;          // dónde está en la pantalla
      const w1 = c.a.w, k1 = w1 / cw, x1 = c.a.x - w1 / 2, y1 = c.a.y - ch * k1 / 2;   // dónde acaba (centro x, y)
      const x = lerp(x0, x1, p), y = lerp(y0, y1, p), w = lerp(w0, w1, p), k = w / cw;
      const vel = Math.sin(Math.PI * p), z = Math.sin(Math.PI * cl(p * 1.1)) * 160;
      const seg = c.seg ?? segDe(e, pe);
      const giro = (c.giro ?? 0) * (1 - p) + (c.inclina ?? 0) * Math.sin(pe * 1.3) * p;
      s += `<div class="q" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${(ch * k).toFixed(1)}px;border-radius:${(c.radio ?? 14) * k}px;overflow:hidden;opacity:${(1 - fuera).toFixed(3)};
        transform:perspective(1400px) translateZ(${z.toFixed(1)}px) rotateX(${(8 * vel).toFixed(2)}deg) rotateZ(${giro.toFixed(2)}deg) scale(${(1 + .04 * fuera).toFixed(3)});filter:blur(${(vel * 7 + fuera * 10).toFixed(1)}px);
        box-shadow:0 0 0 ${(2 / Math.max(k, .01) * k).toFixed(1)}px rgba(140,197,255,${(.55 * p).toFixed(2)}),0 ${30 * p}px ${80 * p}px rgba(0,0,0,${(.6 * p).toFixed(2)}),0 0 ${50 * p}px rgba(76,155,255,${(.5 * p).toFixed(2)})">
        <img src="${cuadro(e.clip, fot(e.clip, seg))}" style="position:absolute;left:0;top:0;width:${(P.w / P.k * k).toFixed(1)}px;transform:translate(${(-cx * k).toFixed(1)}px,${(-cy * k).toFixed(1)}px)"></div>`;
    }
    return [s, foco];
  }
  ESC4.dispositivo = (e, t, pe) => {
    const P = pantalla(e);
    const ent = eo(prog(pe, e.entra ?? .05, (e.entra ?? .05) + .7));
    const [sal, foco] = saltos(e, pe, P);
    const dy = (1 - ent) * 260, rx = (1 - ent) * 22, bl = (1 - ent) * 18;
    const disp = `<div class="q" style="left:0;top:0;width:1080px;height:1920px;opacity:${cl(ent * 1.6)};filter:blur(${(bl + foco * 2.5).toFixed(1)}px) brightness(${(1 - .42 * foco).toFixed(3)});transform-origin:540px 1100px;transform:perspective(1600px) translateY(${dy.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg)">${dispositivo(e, pe, P)}</div>`;
    return disp + sal;
  };

  // ════════ dos: «DOS» tachado → «UN SOLO» ════════
  ESC4.dos = (e, t, pe) => {
    const g1 = e.grande[0], g2 = e.grande[1], cambio = g2.en;
    let s = '';
    const fase1 = pe < cambio + .3, fase2 = pe >= cambio;
    if (fase1) {
      const k = eo(prog(pe, g1.en, g1.en + .35)), fuera = prog(pe, cambio, cambio + .3), tacha = eio(prog(pe, e.tacha, e.tacha + .35));
      const sac = Math.exp(-Math.max(0, pe - e.tacha - .3) * 9) * (pe > e.tacha + .25 ? 1 : 0);
      s += `<div class="q" style="left:0;width:1080px;top:${g1.y ?? 820}px;text-align:center;opacity:${k * (1 - fuera)};filter:blur(${((1 - k) * 26 + fuera * 20).toFixed(1)}px);transform:scale(${(1.35 - .35 * k).toFixed(3)}) translateX(${((hash(Math.floor(pe * 60)) - .5) * 18 * sac).toFixed(1)}px)">
        <span style="position:relative;display:inline-block;font:800 ${g1.tam ?? 260}px/1 J;letter-spacing:-6px;background:linear-gradient(100deg,#3D95F5,#A9D4FF);-webkit-background-clip:text;background-clip:text;color:transparent">${H(g1.txt)}
        <span style="position:absolute;left:-4%;top:48%;height:22px;width:${(108 * tacha).toFixed(1)}%;border-radius:12px;background:#fff;box-shadow:0 0 30px rgba(255,255,255,.7);transform:rotate(-6deg)"></span></span></div>`;
    }
    if (fase2) {
      const k = eo(prog(pe, cambio + .05, cambio + .45));
      s += `<div class="q" style="left:0;width:1080px;top:${g2.y ?? 840}px;text-align:center;opacity:${k};filter:blur(${((1 - k) * 26).toFixed(1)}px);transform:scale(${(1.3 - .3 * k + .02 * prog(pe, cambio, e.fin - e.ini)).toFixed(3)})">
        <span style="font:800 ${g2.tam ?? 200}px/1 J;letter-spacing:-5px;background:linear-gradient(100deg,#3D95F5,#A9D4FF);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 40px rgba(76,155,255,.5))">${H(g2.txt)}</span></div>`;
    }
    return s;
  };

  // ════════ cta: logo, botón y web ════════
  ESC4.cta = (e, t, pe) => {
    const k = eo(prog(pe, .05, .6)), kb = back(prog(pe, .45, .9)), kw = eo(prog(pe, .75, 1.15)), brillo = ((pe - .9) % 2.2) / 2.2;
    return `<div class="q" style="left:0;width:1080px;top:${e.yMarca ?? 700}px;opacity:${k};filter:blur(${((1 - k) * 22).toFixed(1)}px);transform:scale(${(1.2 - .2 * k).toFixed(3)})">${marcaHTML(150)}</div>
      <div class="q" style="left:0;width:1080px;top:${(e.yMarca ?? 700) + 260}px;text-align:center;opacity:${cl(kb * 1.3)};transform:scale(${(.7 + .3 * kb).toFixed(3)})">
        <div style="position:relative;display:inline-block;overflow:hidden;padding:30px 64px;border-radius:60px;background:linear-gradient(100deg,#3D95F5,#1456A2);font:800 56px J;color:#fff;letter-spacing:-1px;box-shadow:0 0 0 3px rgba(255,255,255,.18),0 20px 60px rgba(47,127,224,.55)">${H(e.boton)}
        <div style="position:absolute;top:0;bottom:0;left:${(brillo * 160 - 40).toFixed(1)}%;width:22%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-18deg)"></div></div></div>
      <div class="q" style="left:0;width:1080px;top:${(e.yMarca ?? 700) + 440}px;text-align:center;font:600 46px J;color:${K.hielo};opacity:${kw};transform:translateY(${((1 - kw) * 20).toFixed(1)}px)">${H(e.web)}</div>`;
  };

  // ── Pintado del fotograma ──
  window.pinta = async (t) => {
    const e = escenaEn(t), pe = t - e.ini, i = G.escenas.indexOf(e), prev = G.escenas[i - 1];
    // fondo: fundido corto desde el de la escena anterior
    const kf = prev && (prev.seccion || '') !== (e.seccion || '') ? eo(prog(pe, 0, .3)) : 1;
    if (kf < 1) fondo(t, prev, 1);
    fondo(t, e, kf);
    // cámara: acercamiento lento durante la escena
    const cam = 1 + (e.camara ?? .04) * eio(prog(pe, 0, e.fin - e.ini));
    // salida de la escena: desenfoque + un poco de zoom en los últimos 0,22 s (salvo "sale": "nada")
    const sal = e.sale === 'nada' ? 0 : prog(t, e.fin - .22, e.fin);
    esc.style.transform = 'none'; esc.style.filter = 'none';
    const cuerpo = ESC4[e.tipo](e, t, pe);
    const pie = e.pie ? `<div class="qpie" style="opacity:${eo(prog(pe, .3, .8)) * (1 - sal)}"><span>${H(e.pie)}</span></div>` : '';
    esc.innerHTML = `<div class="q" style="left:0;top:0;width:1080px;height:1920px;transform-origin:540px 1000px;transform:scale(${(cam + .05 * sal).toFixed(4)});opacity:${(1 - sal).toFixed(3)};filter:blur(${(sal * 14).toFixed(1)}px)">${cuerpo}</div>`
      + `<div class="q" style="left:0;top:0;width:1080px;height:1920px;opacity:${(1 - sal).toFixed(3)}">${titular(e, pe)}</div>` + pie
      + `<div class="qgrano" style="transform:translate(${(hash(Math.floor(t * 24)) * 200 - 100).toFixed(0)}px,${(hash(Math.floor(t * 24) + 3) * 200 - 100).toFixed(0)}px)"></div>`;
    await Promise.all([...document.images].map(im => im.complete ? null : im.decode().catch(() => null)));
  };
})();
