// piezas/sin-voz/v1.js — escenas nuevas del montador A1, que sin-voz.mjs copia junto a piezas/sin-voz/pagina.html (como piezas.js).
//   · tema claro (g.tema = "claro", modelo A3): fondo degradado claro con puntos de luz, textos en marino.
//   · escena «mapa» (modelo A2): plano maestro con las herramientas del MCP por zonas; la cámara vuela de una zona a otra
//     y en cada parada sale una tarjeta (grabación o JSON) unida a su herramienta.
//   · escena «tarjetas» (modelo A3): tres facturas que se leen, cifras, escáner con sellos y la ventana de la app.
// Usa las piezas de piezas/sin-voz/pagina.html (G, D, $, cl, prog, eo, eio, back, lerp, hash, golpe, tf, ventana, nodo, linea, cuadro, fot).
// Todo depende solo de t (determinista).
(() => {
  const css = document.createElement('style');
  css.textContent = `
  body.claro { background: #EAF3FF; }
  body.claro #etq { color: #1456A2; }
  body.claro #lineas { color: #0B1A33; margin-top: 96px; text-shadow: none !important; }
  body.claro #lineas .a { color: #1456A2; }
  body.claro #rotulo { color: rgba(255,255,255,.92); }
  body.claro #vin { display: none; }
  body.claro #flash { mix-blend-mode: normal; background: radial-gradient(circle at 540px 1000px, rgba(255,255,255,.7), rgba(255,255,255,0) 70%); }
  body.claro .win { background: #FFFFFF; border: 2px solid #FFFFFF; box-shadow: 0 0 0 1px rgba(20,86,162,.12), 0 40px 90px rgba(11,26,51,.28); }
  body.claro .win .bar { background: #FFFFFF; color: #1456A2; border-bottom: 2px solid #E3ECF8; }
  body.claro .lupa { border: 3px solid #2F7FE0; background: #FFFFFF; box-shadow: 0 0 0 10px rgba(255,255,255,.85), 0 30px 70px rgba(11,26,51,.35); }
  body.claro .marco { box-shadow: 0 0 14px rgba(47,127,224,.6); }
  .mapa > div { position: absolute; }
  .zrot { font: 600 30px 'DejaVu Sans Mono', monospace; color: #9CC3FF; letter-spacing: 4px; white-space: nowrap; display: flex; align-items: center; gap: 12px; }
  .tcod { width: 600px; border-radius: 26px; background: #0A0F1A; border: 2px solid rgba(120,170,255,.45); overflow: hidden;
          box-shadow: 0 0 60px rgba(47,127,224,.35), 0 50px 120px rgba(0,0,0,.7); }
  .tcod pre { font: 600 22px/1.55 'DejaVu Sans Mono', monospace; color: #C9D8EE; padding: 22px 20px 26px; white-space: pre; }
  .tcod .k { color: #7DB6FF; } .tcod .s { color: #8FE3C0; } .tcod .p { color: #5D6F8C; }
  .tcod .hl { background: rgba(47,127,224,.32); box-shadow: 0 0 0 3px #4C9BFF; border-radius: 6px; }
  .tcod .hs { background: rgba(47,127,224,.16); border-radius: 6px; }
  .fact { position: absolute; left: 110px; width: 860px; border-radius: 28px; background: #FFFFFF; overflow: hidden;
          box-shadow: 0 2px 0 rgba(255,255,255,.6) inset, 0 24px 60px rgba(11,26,51,.18), 0 4px 14px rgba(11,26,51,.08); }
  .fact .nom { position: absolute; left: 132px; top: 30px; font: 800 36px J; color: #0B1A33; letter-spacing: -.5px; white-space: nowrap; }
  .fact .arch { position: absolute; right: 36px; top: 40px; font: 600 22px 'DejaVu Sans Mono', monospace; color: #6B7A90; white-space: nowrap; }
  .fact .lee { position: absolute; left: 132px; top: 86px; font: 600 28px J; color: #1456A2; }
  .fact .barra { position: absolute; left: 132px; top: 140px; width: 690px; height: 12px; border-radius: 6px; background: #E3ECF8; overflow: hidden; }
  .fact .barra i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 6px; background: linear-gradient(90deg, #1456A2, #2F7FE0, #4C9BFF); }
  .fact .cif { position: absolute; font: 600 26px 'DejaVu Sans Mono', monospace; color: #33445E; white-space: nowrap; }
  .fact .cif b { color: #0B1A33; font-weight: 600; }
  .fact .sellos { position: absolute; left: 132px; top: 172px; display: flex; gap: 14px; }
  .fact .sello { height: 46px; padding: 0 18px; border-radius: 23px; background: #2F7FE0; color: #FFFFFF;
                 font: 600 22px J; display: flex; align-items: center; white-space: nowrap; box-shadow: 0 6px 16px rgba(47,127,224,.35); }
  .fact .ico { position: absolute; left: 36px; top: 30px; width: 68px; height: 86px; }`;
  document.head.appendChild(css);
  if (G.tema === 'claro') document.body.classList.add('claro');

  const TOT = G.total;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ── Fondo claro: degradado de Nokfi y puntos de luz que suben (periódico: t = total pinta igual que t = 0) ──
  window.fondoClaro = function (t) {
    const g = bg, W = 1080, H = 1920;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#F4F8FF'); gr.addColorStop(.36, '#DCEBFD'); gr.addColorStop(.72, '#8FBFF5'); gr.addColorStop(1, '#2F7FE0');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(540, 1060, 40, 540, 1060, 760);
    halo.addColorStop(0, `rgba(255,255,255,${.30 + .12 * golpe(t, 5)})`); halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) {
      const fase = (hash(i + 21) + t / TOT) % 1, y = H + 200 - fase * (H + 400);
      const x = hash(i + 4) * W + Math.sin(2 * Math.PI * (t / TOT + hash(i + 8))) * 40, r = 50 + hash(i + 12) * 120;
      const p = g.createRadialGradient(x, y, 0, x, y, r);
      p.addColorStop(0, `rgba(255,255,255,${.16 + .14 * hash(i + 30)})`); p.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = p; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  };

  // ── Lupa (como la de la escena «ventana» del A1, pero para una ventana en cualquier sitio) ──
  function lupa(o) {   // o: clip, seg, x, top, w, crop, marca, zoom, pop, sale, lupaY, dx
    const m = o.marca, k = o.w / 1080, z = o.zoom || 1.4, Wl = m.w * k * z, Hl = m.h * k * z;
    const x0 = o.x + m.x * k, y0 = o.top + 64 + (m.y - o.crop.y) * k;
    const xf = o.x + (o.w - Wl) / 2, yf = o.lupaY ?? (y0 - (Hl - m.h * k) / 2);
    return `<div class="lupa" style="left:${lerp(x0, xf, o.pop)}px;top:${lerp(y0, yf, o.pop)}px;width:${lerp(m.w * k, Wl, o.pop)}px;height:${lerp(m.h * k, Hl, o.pop)}px;
      transform:${tf({ z: o.pop * 120, rx: -3 * o.pop, x: o.dx || 0 })};opacity:${o.op ?? 1}">
      <img src="${cuadro(o.clip, fot(o.clip, o.seg))}" style="width:1080px;transform:scale(${lerp(k, k * z, o.pop)}) translate(${-m.x}px,${-m.y}px)"></div>`;
  }

  // ── Mapa (A2) ──
  const M = G.mapa;
  if (M) {
    const C0 = 1080, BW = 340, ROT = 58, PASO = 62, CHW = 336;
    let k = 0;
    M.zonas.forEach((z) => {
      const a = z.ang * Math.PI / 180;
      z.cx = C0 + z.radio * Math.cos(a); z.cy = C0 + z.radio * Math.sin(a);
      z.h = ROT + z.chips.length * PASO - 12; z.bx = z.cx - BW / 2; z.by = z.cy - z.h / 2;
      z.k0 = k; k += z.chips.length;
      // la línea del centro acaba en el borde del bloque (con margen), sin cruzar sus chips
      const dx = z.cx - C0, dy = z.cy - C0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, mg = 22;
      const tx = ux ? Math.min(...[(z.bx - mg - C0) / ux, (z.bx + BW + mg - C0) / ux].filter(v => v > 0)) : Infinity;
      const ty = uy ? Math.min(...[(z.by - mg - C0) / uy, (z.by + z.h + mg - C0) / uy].filter(v => v > 0)) : Infinity;
      const tt = Math.min(tx, ty), r0 = 122;
      z.l = [C0 + ux * r0, C0 + uy * r0, C0 + ux * tt, C0 + uy * tt];
    });
    M.total = k;
    const zona = (id) => M.zonas.find(z => z.id === id);
    const chipPos = (z, i) => [z.bx + (BW - CHW) / 2, z.by + ROT + i * PASO];
    // Pose de cámara: el punto (x, y) del mapa en el centro de la escena (540, 1050), escala s y giro ry.
    const pose = (c) => {
      if (c.zona) {   // zona arriba a la izquierda, con sitio para la tarjeta a la derecha
        const z = zona(c.zona), s = c.s || 1, sx = 30 + BW * s / 2, sy = (c.top ?? 650) + z.h * s / 2;
        return { x: z.cx + (540 - sx) / s, y: z.cy + (1050 - sy) / s, s, ry: c.ry || 0 };
      }
      if (c.todo) return { x: M.cx ?? 1080, y: M.cy ?? 1065, s: c.todo, ry: c.ry || 0 };
      return { x: c.x, y: c.y, s: c.s, ry: c.ry || 0 };
    };
    const KF = [];
    G.escenas.forEach(e => (e.camara || []).forEach(c => KF.push({ t: e.ini + c.en, ...pose(c) })));
    KF.sort((a, b) => a.t - b.t);
    const camara = (t) => {
      if (t <= KF[0].t) return KF[0];
      for (let i = 1; i < KF.length; i++) if (t <= KF[i].t) {
        const a = KF[i - 1], b = KF[i], p = eio(prog(t, a.t, b.t));
        // la escala se interpola en logaritmo: el acercamiento se ve uniforme
        return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), p)), ry: lerp(a.ry, b.ry, p) };
      }
      return KF.at(-1);
    };
    const CANDADO = (c) => `<svg width="30" height="34" viewBox="0 0 30 34"><rect x="3" y="14" width="24" height="18" rx="4" fill="${c}"/><path d="M8 14 V10 a7 7 0 0 1 14 0 V14" fill="none" stroke="${c}" stroke-width="4"/></svg>`;
    function codigoHTML(T, pe) {
      const vis = Math.floor(lerp(0, T.codigo.length, prog(pe, .7, 1.4)));
      const pre = T.codigo.map((l, i) => {
        if (i >= vis) return '';
        let h = esc(l).replace(/"([^"]*)"(\s*:)?/g, (m0, s, c) => c ? `<span class="k">"${s}"</span>${c}` : `<span class="s">"${s}"</span>`).replace(/…/g, '<span class="p">…</span>');
        const H = (T.hl || []).find(([j, en]) => j === i && pe >= en);
        if (H) h = `<span class="${H[2] === 'suave' ? 'hs' : 'hl'}">${h}</span>`;
        return h;
      }).join('\n');
      return `<div class="tcod"><div class="win" style="border:0;box-shadow:none;border-radius:0"><div class="bar"><i></i>${esc(T.titulo)}</div></div><pre>${pre}</pre></div>`;
    }

    ESC.mapa = function (e, t, pe) {
      const c = camara(t), T = e.tarjeta, foco = T ? zona(e.zona) : null;
      // visibilidad de la tarjeta: entra hacia .45-.85, sale a partir de 2.75
      const vis = T ? eo(prog(pe, .45, .8)) : 0, sale = T ? eio(prog(pe, 2.75, 3.1)) : 0;
      const resto = T ? 1 - Math.max(prog(pe, .25, .45) * (1 - prog(pe, 2.98, 3.2)), 0) : 1;   // el resto del mapa se aparta mientras está la tarjeta
      const cons = e.construye === true, lin = e.construye === 'lineas';
      let s = '';
      // líneas del centro a las zonas
      M.zonas.forEach((z, zi) => {
        const a = cons ? eo(prog(pe, .15 + zi * .07, .55 + zi * .07)) : lin ? eo(prog(pe, .3 + zi * .4, .7 + zi * .4)) : 1;
        if (a > 0) s += linea(z.l[0], z.l[1], z.l[2], z.l[3], t * (e.rapido || 1), a, 3).replace('<div style="', `<div style="opacity:${resto};`);
      });
      // nodo de Nokfi
      const pn = cons ? back(prog(pe, 0, .3)) : 1;
      s += nodo(C0, C0, 220, t, '').replace('<div style="', `<div style="opacity:${resto * cl(pn * 2)};transform:scale(${Math.max(.01, pn)});`);
      // zonas: rótulo y chips
      M.zonas.forEach((z, zi) => {
        const op = z === foco ? 1 : resto;
        const pr = cons ? eo(prog(pe, .2 + zi * .1, .45 + zi * .1)) : 1;
        if (pr > 0 && op > 0) {
          const luz = e.candado && z.candado ? .5 + .5 * golpe(t, 4) : 0;
          s += `<div class="zrot" style="left:${z.bx}px;top:${z.by}px;width:${BW}px;justify-content:center;opacity:${op * pr};transform:translateY(${(1 - pr) * 20}px)">${esc(z.rotulo.toUpperCase())}${z.candado ? `<span style="display:inline-flex;filter:drop-shadow(0 0 ${6 + 20 * luz}px rgba(76,155,255,${.4 + .6 * luz}))">${CANDADO(luz ? '#E6F0FF' : '#9CC3FF')}</span>` : ''}</div>`;
        }
        z.chips.forEach((nom, i) => {
          const kk = z.k0 + i, g0 = .8 + Math.floor(kk / 4) * .2;
          const p = cons ? eo(prog(pe, g0, g0 + .25)) : 1, fl = cons && pe > g0 ? Math.exp(-(pe - g0) * 4) : 0;
          if (p <= 0 || op <= 0) return;
          const [x, y] = chipPos(z, i), act = T && z === foco && T.chip === nom ? vis * (1 - sale) : 0, l2 = Math.max(fl, act);
          s += `<div class="chip" style="width:${CHW}px;left:${x}px;top:${y}px;opacity:${op * p};transform:scale(${.85 + .15 * p});${l2 > .05 ? `border-color:rgba(170,210,255,${.4 + .6 * l2});box-shadow:0 0 ${34 * l2}px #4C9BFF;` : ''}"><b>›</b> ${esc(nom)}</div>`;
        });
      });
      const msk = 'linear-gradient(180deg,transparent 0,#000 24px,#000 876px,transparent 900px)';
      let h = `<div style="left:0;top:600px;width:1080px;height:900px;overflow:hidden;perspective:1700px;perspective-origin:540px 450px;-webkit-mask-image:${msk};mask-image:${msk}">
        <div class="mapa" style="position:absolute;left:0;top:0;width:2160px;height:2160px;transform-origin:0 0;transform-style:preserve-3d;transform:translate(540px,450px) rotateY(${c.ry}deg) scale(${c.s}) translate(${-c.x}px,${-c.y}px)">${s}</div></div>`;
      // tarjeta unida a su herramienta
      if (T && vis > 0) {
        const [mx, my] = chipPos(foco, foco.chips.indexOf(T.chip));
        const chX = 540 + (mx + CHW - c.x) * c.s, chY = 1050 + (my + 25 - c.y) * c.s;
        const X = T.x ?? 450, TOP = T.top ?? 680, W = 600, p = back(prog(pe, .45, .85)), dx = sale * 900;
        h += linea(chX + 6, chY, X - 4, chY, t, eo(prog(pe, .55, .8)) * (1 - sale), 2).replace('<div style="', `<div style="opacity:${1 - sale};`);
        const trans = `transform-origin:0 ${chY - TOP}px;transform:${tf({ x: (chX - X) * (1 - p) + dx, z: -sale * 300, ry: sale * 30, s: .15 + .85 * Math.min(p, 1) })};opacity:${cl(p * 2) * (1 - sale * 1.6)}`;
        if (T.clip) {
          const seg = T.desde + Math.max(0, pe - .5) * T.vel, pop = eo(prog(pe, T.lupa, T.lupa + .35)), mop = prog(pe, T.lupa - .25, T.lupa);
          h += `<div style="left:${X}px;top:${TOP}px;${trans}">${ventana({ clip: T.clip, seg, w: W, crop: T.crop, titulo: 'nokfi · ' + T.titulo, marco: { ...T.marca, op: mop },
            filtro: `brightness(${1 - pop * .45})`, brillo: lerp(-120, 140, prog(pe, .7, 1.6)) })}</div>`;
          if (pop > 0) h += lupa({ clip: T.clip, seg, x: X, top: TOP, w: W, crop: T.crop, marca: T.marca, zoom: T.zoom, pop, lupaY: T.lupaY, dx, op: 1 - sale * 1.6 });
        } else {
          h += `<div style="left:${X}px;top:${TOP}px;${trans}">${codigoHTML(T, pe)}</div>`;
          if (T.grande) {   // la línea clave, en grande debajo de la tarjeta (sin tapar nada)
            const [gi, gen] = T.grande, pg = back(prog(pe, gen, gen + .4));
            const txt = T.codigo[gi].trim().replace(/,$/, '');
            const col = esc(txt).replace(/"([^"]*)"(\s*:)?/g, (m0, s2, c2) => c2 ? `<span style="color:#7DB6FF">"${s2}"</span>${c2}` : `<span style="color:#8FE3C0">"${s2}"</span>`).replace(/…/g, '<span style="color:#5D6F8C">…</span>');
            if (pg > 0) h += `<div class="lupa" style="left:0;top:${T.grandeY ?? 1235}px;width:1080px;height:auto;background:transparent;border:0;box-shadow:none;display:flex;justify-content:center;transform:${tf({ x: dx, s: .6 + .4 * pg })};opacity:${cl(pg * 2) * (1 - sale * 1.6)}">
              <div style="font:600 ${T.grandeTam || 40}px 'DejaVu Sans Mono',monospace;color:#E6F0FF;padding:22px 34px;border-radius:24px;background:#0B111D;border:3px solid #7DB6FF;box-shadow:0 0 0 10px rgba(3,6,13,.75),0 0 70px rgba(76,155,255,.75),0 40px 90px rgba(0,0,0,.8);white-space:nowrap">${col}</div></div>`;
          }
        }
      }
      return h;
    };
  }

  // ── Tarjetas de facturas (A3): todo en tiempo absoluto, continuo entre escenas ──
  const TJ = G.tarjetas;
  if (TJ) {
    const Y0 = [670, 960, 1250], Y1 = [640, 930, 1220];   // h 200 (leyendo) → h 260 (leída), sin tocarse nunca
    const ICO = `<svg viewBox="0 0 68 86" width="68" height="86"><path d="M4 8 a8 8 0 0 1 8-8 h32 l20 20 v58 a8 8 0 0 1-8 8 h-44 a8 8 0 0 1-8-8z" fill="#EAF3FF" stroke="#2F7FE0" stroke-width="3"/><path d="M44 0 v14 a6 6 0 0 0 6 6 h14" fill="none" stroke="#2F7FE0" stroke-width="3"/><path d="M16 40 h36 M16 52 h36 M16 64 h24" stroke="#4C9BFF" stroke-width="4" stroke-linecap="round"/></svg>`;
    ESC.tarjetas = function (e, t) {
      const F = TJ.fases;
      let s = '';
      const fuera = eio(prog(t, F.apila, F.apila + .45));            // se apilan y se van al fondo
      TJ.items.forEach((it, i) => {
        const lee0 = F.lee + i * .4, lee1 = F.llena + i * .8;     // la barra se llena de lee0 a lee1
        const ab = eo(prog(t, lee1, lee1 + .35));                  // la tarjeta se abre y salen las cifras
        const vuelve = t >= F.vuelta;                              // final del bucle: vuelven vacías, como al principio
        const ent = vuelve ? back(prog(t, F.vuelta + .1 + i * .2, F.vuelta + .7 + i * .2)) : 1;
        if (vuelve && ent <= 0) return;
        const a = vuelve ? 0 : ab, y = lerp(Y0[i], Y1[i], a), h = lerp(200, 260, a);
        const barra = vuelve ? 0 : prog(t, lee0, lee1);
        const scan = TJ.escaner && !vuelve ? prog(t, F.escaner + i * .55 + .25, F.escaner + i * .55 + .45) : 0;
        let tr, op = 1;
        if (vuelve) { tr = tf({ y: (1 - ent) * 900, rx: (1 - Math.min(ent, 1)) * 6 }); op = cl(ent * 3); }
        else { tr = tf({ z: -620 * fuera, s: 1 - .2 * fuera }); op = 1 - prog(t, F.apila + .1, F.apila + .4); }   // se van al fondo cada una en su sitio (nunca se pisan)
        if (op <= 0) return;
        let c = `<div class="ico">${ICO}</div>`;
        // Cambios de texto uno detrás de otro (sin fundido cruzado): nada se superpone ni un instante.
        const op1 = vuelve ? 1 : 1 - prog(t, lee1, lee1 + .12);
        if (op1 > 0) c += `<div class="nom" style="opacity:${op1}">${esc(it.archivo)}</div><div class="lee" style="opacity:${op1}">Leyendo…</div>
          <div class="barra" style="opacity:${op1}"><i style="width:${barra * 100}%"></i></div>`;
        if (!vuelve && t > lee1 + .13) {
          const op2 = eo(prog(t, lee1 + .13, lee1 + .4)), e0 = F.escaner + i * .55;
          const fueraA = prog(t, e0 + .3, e0 + .4), opOp = eo(prog(t, e0 + .42, e0 + .6));
          c += `<div class="nom" style="opacity:${op2}">${esc(it.nombre)}</div>`;
          if (fueraA < 1) c += `<div class="arch" style="opacity:${op2 * (1 - fueraA)}">${esc(it.archivo)}</div>`;
          if (it.operacion && opOp > 0) c += `<div class="arch" style="opacity:${opOp};color:#1456A2">${esc(it.operacion)}</div>`;
          it.lineas.forEach(([etq, imp], j) => {
            const pj = eo(prog(t, lee1 + .16 + j * .08, lee1 + .4 + j * .08)), col = j % 2, fila = Math.floor(j / 2);
            c += `<div class="cif" style="left:${132 + col * 360}px;top:${86 + fila * 40}px;opacity:${pj};transform:translateY(${(1 - pj) * 10}px)">${esc(etq)} <b>${esc(imp)}</b></div>`;
          });
          c += '<div class="sellos">' + (it.sellos || []).map((txt, j) => {
            const ps = back(prog(t, e0 + .3 + j * .08, e0 + .55 + j * .08));
            return `<div class="sello" style="opacity:${cl(ps * 2)};transform:scale(${.5 + .5 * ps})">${esc(txt)}</div>`;
          }).join('') + '</div>';
        }
        s += `<div class="fact" style="top:${y}px;height:${h}px;transform:${tr};opacity:${op};${scan > 0 && scan < 1 ? `box-shadow:0 0 0 4px rgba(76,155,255,${.8 * Math.sin(scan * Math.PI)}),0 24px 60px rgba(11,26,51,.18);` : ''}">${c}</div>`;
      });
      // línea de luz del escáner
      if (TJ.escaner) {
        const ps = prog(t, F.escaner - .2, F.escaner + 1.7);
        if (ps > 0 && ps < 1) {
          const y = lerp(600, 1500, ps), a = Math.sin(ps * Math.PI);
          s += `<div style="left:60px;top:${y - 3}px;width:960px;height:6px;border-radius:3px;background:#FFFFFF;opacity:${a};box-shadow:0 0 24px #4C9BFF,0 0 60px #2F7FE0"></div>`;
        }
      }
      // ventana de la app con la respuesta y la lupa
      const V = TJ.ventana;
      if (V && t >= V.ini && t < V.fin) {
        const pe = t - V.ini, ent = eo(prog(pe, 0, .55)), sal = eio(prog(t, V.fin - .4, V.fin));
        const seg = V.desde + Math.max(0, pe - .2) * V.vel, pop = eo(prog(pe, V.lupa, V.lupa + .35)), mop = prog(pe, V.lupa - .25, V.lupa);
        const W = V.w, X = (1080 - W) / 2, dy = 0;   // entra y sale por el fondo: no cruza el título ni el rótulo
        s += `<div style="left:${X}px;top:${V.top}px;opacity:${cl(ent * 1.5) * (1 - sal)};transform:${tf({ rx: lerp(-14, 0, ent) + 2 * Math.sin(pe * 1.3), z: lerp(-900, 0, ent) - pop * 160 - sal * 700 })}">${ventana({ clip: V.clip, seg, w: W, crop: V.crop,
          titulo: 'nokfi · ' + V.titulo, marco: { ...V.marca, op: mop }, filtro: `brightness(${1 - pop * .12}) saturate(${1 - pop * .3})`, brillo: lerp(-120, 140, prog(pe, .3, 1.2)) })}</div>`;
        if (pop > 0) s += lupa({ clip: V.clip, seg, x: X, top: V.top + dy, w: W, crop: V.crop, marca: V.marca, zoom: V.zoom, pop: pop * (1 - sal), lupaY: V.lupaY != null ? V.lupaY + dy : null, op: 1 - sal });
      }
      return s;
    };
  }

  // ── Modelo A4 «Pausa y elige» (2026-12-05): ruleta de opciones y ficha del agente que se rellena ──
  // G.ficha = { filas: [{ etq, de: índice de la escena ruleta que la rellena }], aviso: { txt, en } }.
  //   escena «ruleta»: { opciones, cada, para, paraEn (s absolutos), fila (índice en la ficha) }
  //   escena «pausa» (gancho: ficha vacía y el icono de pausa) · escena «final» (ficha completa, consejo y logo)
  // La ficha se dibuja igual en todas esas escenas, así parece una sola que se va llenando.
  if (G.ficha) {
    const css2 = document.createElement('style');
    css2.textContent = `
    .a4f { width: 860px; border-radius: 34px; background: linear-gradient(#FFFFFF, #EAF2FC); box-shadow: 0 0 0 3px rgba(125,182,255,.5), 0 0 60px rgba(47,127,224,.35), 0 40px 90px rgba(0,0,0,.6); padding: 26px 40px 18px; }
    .a4f .cab { font: 600 28px 'DejaVu Sans Mono', monospace; color: #1456A2; letter-spacing: 4px; margin-bottom: 8px; display: flex; align-items: center; gap: 14px; }
    .a4f .fila { display: flex; align-items: center; justify-content: space-between; height: 98px; border-top: 2px solid #D5E1F0; }
    .a4f .etq { font: 600 38px J; color: #33455F; }
    .a4f .val { font: 800 46px J; color: #0B1A33; }
    .a4f .hueco { width: 300px; height: 62px; border-radius: 16px; border: 4px dashed #9DB0C9; }
    .a4r { width: 860px; height: 200px; border-radius: 36px; border: 5px solid #2F7FE0; background: rgba(8,16,32,.92); overflow: hidden;
           box-shadow: 0 0 50px rgba(47,127,224,.45), inset 0 0 40px rgba(47,127,224,.25); }
    .a4r .op { position: absolute; left: 0; right: 0; text-align: center; font: 800 88px/200px J; color: #fff; letter-spacing: -2px; white-space: nowrap; }
    .a4aviso { font: 800 40px J; color: #CFE3FF; text-align: center; }`;
    document.head.appendChild(css2);
    const RU = G.escenas.filter(x => x.tipo === 'ruleta');
    const valor = (k, t) => { const r = RU.find(x => x.fila === k); return r && t >= r.paraEn + .65 ? r.para : null; };
    const ficha = (x, y, t, s = 1) => {
      let h = `<div class="a4f" style="left:${x}px;top:${y}px;transform:scale(${s});transform-origin:50% 0"><div class="cab"><svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="#2F7FE0"/><circle cx="15" cy="15" r="5" fill="#fff"/></svg>MI AGENTE DE IA</div>`;
      G.ficha.filas.forEach((f, k) => {
        const v = valor(k, t), r = RU.find(z => z.fila === k), lleg = r ? eo(prog(t, r.paraEn + .65, r.paraEn + .95)) : 0;
        h += `<div class="fila"><span class="etq">${f.etq}</span>${v ? `<span class="val" style="transform:scale(${1 + .25 * (1 - lleg)});display:inline-block;color:${lleg < 1 ? '#1456A2' : '#0B1A33'}">${v}</span>` : '<span class="hueco"></span>'}</div>`;
      });
      return h + '</div>';
    };
    const aviso = (t, y) => { const A = G.ficha.aviso; if (!A || t < A.en) return ''; const p = back(prog(t, A.en, A.en + .45)); return `<div class="a4aviso" style="left:60px;width:960px;top:${y}px;opacity:${cl(p * 2)};transform:scale(${.7 + .3 * p})">${A.txt}</div>`; };
    ESC.pausa = function (e, t, pe) {
      const g = golpe(t), p = back(prog(pe, 0, .5));
      let s = `<div style="left:${540 - 120}px;top:${660}px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#5FA8F5,#2F7FE0 55%,#1456A2);box-shadow:0 0 ${50 + 60 * g}px rgba(76,155,255,.8);transform:scale(${(.6 + .4 * p) * (1 + .08 * g)});display:flex;align-items:center;justify-content:center;gap:30px"><i style="width:34px;height:110px;border-radius:10px;background:#fff"></i><i style="width:34px;height:110px;border-radius:10px;background:#fff"></i></div>`;
      return s + ficha(110, 1000, t);
    };
    ESC.ruleta = function (e, t, pe) {
      const n = e.opciones.length, iPara = e.opciones.indexOf(e.para), parado = t >= e.paraEn;
      const u = Math.max(0, t - e.ini - .15), k = parado ? iPara : Math.floor(u / e.cada) % n, f = parado ? 1 : (u / e.cada) % 1;
      const dz = f < .25 ? (1 - eo(f / .25)) * 60 : 0;   // desplazamiento corto hacia arriba, sin destellos
      const rb = parado ? back(prog(t, e.paraEn, e.paraEn + .4)) : 1, vuela = prog(t, e.paraEn + .2, e.paraEn + .65);
      let s = `<div class="a4r" style="left:110px;top:660px;transform:scale(${parado ? .92 + .08 * rb : 1})"><div class="op" style="top:${dz}px;opacity:${parado ? 1 - vuela : 1}">${e.opciones[k]}</div></div>`;
      if (parado && vuela > 0 && vuela < 1) {   // la palabra vuela a su hueco de la ficha
        const y0 = 660 + 56, y1 = 1000 + 26 + 44 + (e.vuelaA ?? e.fila) * 98 + 18, x0 = 540, x1 = 110 + 860 - 40 - 150, q = eio(vuela);
        s += `<div style="left:${lerp(x0, x1, q) - 300}px;top:${lerp(y0, y1, q) - 10 * Math.sin(q * Math.PI) * 20}px;width:600px;text-align:center;font:800 ${lerp(88, 46, q)}px J;color:#fff;text-shadow:0 0 30px #4C9BFF">${e.para}</div>`;
      }
      return s + ficha(110, 1000, t) + aviso(t, 1418);
    };
    // Tamaño de letra por línea del título («tamL»: [px, px]); las demás escenas, el de siempre.
    const pintaA4 = window.pinta;
    window.pinta = async (t) => { await pintaA4(t); const e = G.escenas.find(x => t >= x.ini && t < x.fin) || G.escenas.at(-1); [...document.querySelectorAll('#lineas .l')].forEach((l, i) => { l.style.fontSize = e.tamL?.[i] ? e.tamL[i] + 'px' : ''; }); };
    ESC.final = function (e, t, pe) {
      const p = eo(prog(pe, 0, .6));
      let s = ficha(110, lerp(1000, 640, p), t);
      s += `<div style="left:80px;width:920px;top:1110px;text-align:center;font:800 48px/1.18 J;color:#fff;opacity:${prog(pe, .4, .8)}">${e.consejo}</div>`;
      s += nodo(540, 1390, 110, t, '');
      return s;
    };
  }
})();
