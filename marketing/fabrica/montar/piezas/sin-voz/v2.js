// piezas/sin-voz/v2.js — escenas de los modelos A5-A10 (2026-12-06), que sin-voz.mjs copia como piezas2.js.
//   · «cuadricula» (A7): el mismo encargo en cuatro paneles que cuentan a la vez; el 4 gira y enseña la respuesta.
//   · «inspeccion» (A8): mini lista que se marca, factura de proveedor, prueba y sello «ALERTA» debajo.
//   · «calculadora» (A9): calculadora dibujada que teclea sola.
//   · «examen» (A6): hoja con tres opciones, barra de tiempo y ✓ que se dibuja.
//   · «malbien» (A5): la misma factura en MAL y BIEN, un campo cada vez.
// Solo añade escenas nuevas (y, si el guion lleva "p2": true, tamaños de título por línea): A1-A4 no cambian.
// Usa las piezas de piezas/sin-voz/pagina.html (G, D, ESC, $, cl, prog, eo, eio, back, lerp, hash, golpe, tf, ventana, nodo, linea, cuadro, fot).
(() => {
  const H = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const css = document.createElement('style');
  css.textContent = `
  .p2pan { position: absolute; width: 480px; height: 380px; border-radius: 28px; background: linear-gradient(160deg, #0F1828, #090E18);
           border: 3px solid rgba(76,155,255,.7); box-shadow: 0 0 40px rgba(47,127,224,.25), 0 30px 70px rgba(0,0,0,.6); backface-visibility: hidden; }
  .p2pan .num { position: absolute; left: 24px; top: 24px; width: 58px; height: 58px; border-radius: 50%; background: #2F7FE0; color: #fff;
           font: 800 34px/58px J; text-align: center; box-shadow: 0 0 18px rgba(76,155,255,.6); }
  .p2pan .met { position: absolute; left: 100px; right: 22px; top: 22px; font: 600 31px/1.18 J; color: #DCEBFF; }
  .p2pan .cif { position: absolute; left: 0; right: 0; top: 214px; text-align: center; font: 800 80px J; color: #fff; letter-spacing: -1px; white-space: nowrap; }
  .p2pan .cif span { display: inline-block; text-align: center; }
  .p2pan .eur { font-size: 56px; margin-left: 10px; color: #9CC3FF; }
  .p2cod { position: absolute; width: 480px; height: 380px; border-radius: 28px; background: #0A0F1A; border: 3px solid #7DB6FF; overflow: hidden;
           box-shadow: 0 0 60px rgba(76,155,255,.55), 0 30px 70px rgba(0,0,0,.6); backface-visibility: hidden; }
  .p2cod .bar, .p2c2 .bar { height: 58px; display: flex; align-items: center; gap: 12px; padding: 0 22px; background: #0E1729; border-bottom: 2px solid rgba(120,170,255,.25);
           font: 600 24px 'DejaVu Sans Mono', monospace; color: #9CC3FF; }
  .p2cod .bar i, .p2c2 .bar i { width: 14px; height: 14px; border-radius: 50%; background: #2F7FE0; box-shadow: 0 0 12px #2F7FE0; }
  .p2cod pre, .p2c2 pre { font: 600 27px/1.45 'DejaVu Sans Mono', monospace; color: #C9D8EE; padding: 16px 22px; white-space: pre; }
  .p2cod .k, .p2c2 .k { color: #7DB6FF; } .p2cod .s, .p2c2 .s { color: #8FE3C0; } .p2cod .p, .p2c2 .p { color: #5D6F8C; }
  .p2cod .hl, .p2c2 .hl { background: rgba(47,127,224,.3); box-shadow: 0 0 0 3px #4C9BFF; border-radius: 6px; }
  .p2c2 { position: absolute; border-radius: 28px; background: #0A0F1A; border: 2px solid rgba(120,170,255,.5); overflow: hidden; box-shadow: 0 0 60px rgba(47,127,224,.35), 0 40px 90px rgba(0,0,0,.7); }
  .p2abajo { position: absolute; left: 40px; width: 1000px; text-align: center; font: 800 44px J; color: #fff; white-space: nowrap; }
  .p2lista { position: absolute; border-radius: 26px; background: rgba(11,17,29,.94); border: 2px solid rgba(120,170,255,.45); padding: 14px 22px;
             box-shadow: 0 0 40px rgba(47,127,224,.2), 0 30px 70px rgba(0,0,0,.6); }
  .p2lista .f { display: flex; align-items: center; gap: 18px; height: 88px; font: 800 36px J; color: #fff; white-space: nowrap; }
  .p2lista .f + .f { border-top: 2px solid rgba(120,170,255,.16); }
  .p2lista .cas { width: 46px; height: 46px; border-radius: 12px; border: 4px solid #7D8BA3; flex: none; display: flex; align-items: center; justify-content: center; }
  .p2fac { position: absolute; border-radius: 26px; background: linear-gradient(#FFFFFF, #F1F5FB); color: #0B1A33; overflow: hidden;
           box-shadow: 0 0 0 2px rgba(125,182,255,.4), 0 30px 80px rgba(0,0,0,.6); }
  .p2fac .c { position: absolute; white-space: nowrap; }
  .p2sello { position: absolute; width: 520px; height: 160px; border-radius: 18px; background: #3A4150; border: 6px solid #FFFFFF; text-align: center;
             box-shadow: 0 20px 50px rgba(0,0,0,.6); }
  .p2sello .a { font: 800 60px/1 J; color: #fff; margin-top: 20px; letter-spacing: 2px; }
  .p2sello .m { font: 800 42px/1 J; color: #DCEBFF; margin-top: 14px; }
  .p2prueba { position: absolute; border-radius: 22px; background: #0E1729; border: 2px solid rgba(125,182,255,.55); color: #fff; padding: 16px 20px;
              box-shadow: 0 20px 50px rgba(0,0,0,.5); }
  .p2calc { position: absolute; width: 560px; border-radius: 48px; background: linear-gradient(170deg, #3A4252 0%, #2A303C 22%, #22272F 100%);
            box-shadow: inset 0 3px 0 rgba(255,255,255,.14), inset 0 -6px 0 rgba(0,0,0,.35), 0 0 0 2px #151920, 0 40px 90px rgba(0,0,0,.7), 0 0 60px rgba(47,127,224,.18); }
  .p2calc .pant { position: absolute; left: 28px; top: 28px; width: 504px; height: 160px; border-radius: 22px; background: linear-gradient(#E4ECF7, #C9D6E8);
            box-shadow: inset 0 4px 10px rgba(0,0,0,.35), 0 0 0 3px #151920; overflow: hidden; }
  .p2calc .pant .v { position: absolute; right: 28px; top: 22px; font: 800 104px/1 J; color: #0B1A33; white-space: nowrap; letter-spacing: -2px; }
  .p2calc .pant .o { position: absolute; left: 22px; top: 16px; font: 600 34px 'DejaVu Sans Mono', monospace; color: #1456A2; }
  .p2calc .t { position: absolute; width: 114px; height: 92px; border-radius: 22px; font: 800 44px/92px J; text-align: center; color: #F2F6FC;
            background: linear-gradient(#4A5366, #3A4252); box-shadow: inset 0 2px 0 rgba(255,255,255,.18), 0 6px 0 #1A1E26, 0 10px 18px rgba(0,0,0,.4); }
  .p2calc .t.op { background: linear-gradient(#36415A, #2B3445); color: #9CC3FF; }
  .p2calc .t.ig { background: linear-gradient(#2F7FE0, #1456A2); color: #fff; }
  .p2calc .t.on { background: linear-gradient(#6FB0FF, #2F7FE0); color: #fff; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), 0 2px 0 #1A1E26, 0 0 34px #4C9BFF; }
  .p2pill { position: absolute; border-radius: 40px; font: 800 40px J; color: #fff; white-space: nowrap; padding: 14px 34px; }
  .p2hoja { position: absolute; border-radius: 30px; background: linear-gradient(#FFFFFF, #EEF3FA); box-shadow: 0 0 0 2px rgba(125,182,255,.4), 0 40px 90px rgba(0,0,0,.6); }
  .p2op { position: absolute; left: 20px; width: 860px; height: 160px; border-radius: 24px; background: #F1F5FB; border: 3px solid #D5E1F0; display: flex; align-items: center; gap: 26px; padding: 0 26px; }
  .p2op .l { width: 84px; height: 84px; flex: none; border-radius: 50%; background: #1456A2; color: #fff; font: 800 48px/84px J; text-align: center; }
  .p2op .x { font: 800 46px/1.12 J; color: #0B1A33; flex: 1; padding-right: 96px; }
  .p2op.ok { background: #2F7FE0; border-color: #2F7FE0; box-shadow: 0 0 40px rgba(76,155,255,.6); }
  .p2op.ok .l { background: #fff; color: #1456A2; } .p2op.ok .x { color: #fff; }
  .p2nota { position: absolute; left: 70px; width: 940px; text-align: center; font: 800 42px/1.2 J; color: #fff; }
  .p2mb { position: absolute; border-radius: 24px; background: linear-gradient(#FFFFFF, #F1F5FB); color: #0B1A33; overflow: hidden;
          box-shadow: 0 0 0 2px rgba(125,182,255,.4), 0 40px 90px rgba(0,0,0,.65); }
  .p2mb .c { position: absolute; white-space: nowrap; }
  .p2mb .lb { font: 600 30px J; color: #5A6B85; }
  .p2mb .vv { font: 800 46px J; color: #0B1A33; }`;
  document.head.appendChild(css);

  const miles = (n, dec = 0) => { const s = Math.abs(n).toFixed(dec).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '−' : '') + s.join(','); };
  const tabular = (txt) => [...txt].map(ch => /\d/.test(ch) ? `<span style="width:.62em">${ch}</span>` : `<span>${ch}</span>`).join('');
  const sombra = (k = 1) => `filter:drop-shadow(0 0 ${18 * k}px rgba(76,155,255,.7))`;
  const marca = (x, y, w, h, p, col = '#8EC2FF', dash = '') => {   // óvalo / marco que se dibuja (sin texto encima)
    const L = 2 * (w + h) * 1.1;
    return `<svg width="${w + 40}" height="${h + 40}" style="position:absolute;left:${x - 20}px;top:${y - 20}px;overflow:visible"><rect x="20" y="20" width="${w}" height="${h}" rx="${Math.min(30, h / 2)}" fill="none" stroke="${col}" stroke-width="6" ${dash ? `stroke-dasharray="${dash}"` : `stroke-dasharray="${L * p} 9999"`} stroke-linecap="round" style="filter:drop-shadow(0 0 10px rgba(76,155,255,.6))"/></svg>`;
  };
  const check = (x, y, s, p, col = '#fff', w = 12) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" style="position:absolute;left:${x}px;top:${y}px;overflow:visible"><path d="M14 54 L40 78 L88 22" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${120 * p} 999"/></svg>`;
  const logo = (cx, cy, w, t, pe) => pe > 0 ? nodo(cx, cy, w, t, '').replace('<div style="', `<div style="opacity:${cl(pe * 3)};transform:scale(${.6 + .4 * eo(cl(pe * 2))});`) : '';
  const codigoCol = (l) => H(l).replace(/"([^"]*)"(\s*:)?/g, (m0, s, c) => c ? `<span class="k">"${s}"</span>${c}` : `<span class="s">"${s}"</span>`);

  // Tamaño de título por línea y alto de línea (solo con "p2": los A1-A4 no lo llevan).
  if (G.p2) {
    const pintaP2 = window.pinta;
    window.pinta = async (t) => {
      await pintaP2(t);
      const e = G.escenas.find(x => t >= x.ini && t < x.fin) || G.escenas.at(-1);
      [...document.querySelectorAll('#lineas .l')].forEach((l, i) => { l.style.fontSize = e.tamL?.[i] ? e.tamL[i] + 'px' : ''; });
      $('#lineas').style.marginTop = e.tituloTop != null ? e.tituloTop + 'px' : '';
      $('#lineas').style.lineHeight = e.alto || '';
      $('#etq').style.visibility = e.sinEtq ? 'hidden' : '';
      $('#rotulo').style.fontSize = G.rotuloTam ? G.rotuloTam + 'px' : '';
      $('#rotulo').style.top = G.rotuloTop ? G.rotuloTop + 'px' : '';
    };
  }

  // ── A7 · Cuadrícula (todo en tiempo absoluto: una sola escena en bucle) ──
  ESC.cuadricula = function (e, t) {
    const TOT = G.total, entra = eo(prog(t, 0, .4)), sale = eio(prog(t, TOT - .4, TOT));
    const S = .9 + .1 * entra - .1 * sale;
    const Gi = e.gira, ang = 180 * eio(prog(t, Gi.en, Gi.en + .4)) * (1 - eio(prog(t, Gi.vuelve, Gi.vuelve + .4)));
    let s = '';
    e.paneles.forEach((P, i) => {
      const x = 45 + (i % 2) * 510, y = e.top + Math.floor(i / 2) * 410;
      // la cifra: cuenta hacia abajo de 1,6 a «paraEn»; al final del bucle vuelve a la de salida
      let v = t < e.cuenta ? P.desde : lerp(P.desde, P.hasta, eo(prog(t, e.cuenta, P.paraEn)));
      v = lerp(v, P.desde, eio(prog(t, TOT - .7, TOT - .2)));
      const pulso = t >= P.paraEn ? Math.exp(-(t - P.paraEn) * 6) : 0, parado = t >= P.paraEn && t < TOT - .7;
      const brillo = i === 3 ? prog(t, e.brilla, e.brilla + .3) * (1 - prog(t, TOT - .5, TOT)) : 0;
      const borde = `border-color:rgba(${parado ? '150,200,255' : '76,155,255'},${parado ? 1 : .7});box-shadow:0 0 ${40 + 60 * pulso + 70 * brillo}px rgba(76,155,255,${.25 + .5 * pulso + .5 * brillo}),0 30px 70px rgba(0,0,0,.6)`;
      const a = i === 3 ? ang : 0, front = a <= 90;
      const tr = `transform:perspective(1400px) scale(${S}) rotateY(${front ? a : a - 180}deg)`;
      if (front) {
        s += `<div class="p2pan" style="left:${x}px;top:${y}px;${tr};${borde}"><div class="num">${P.n}</div><div class="met">${H(P.metodo)}</div>
          <div class="cif" style="transform:scale(${1 + .06 * pulso})">${tabular(miles(Math.round(v)))}<span class="eur">€</span></div></div>`;
      } else {
        const L = Gi.codigo.map((l, j) => Gi.hl.includes(j) ? `<span class="hl">${codigoCol(l)}</span>` : codigoCol(l)).join('\n');
        s += `<div class="p2cod" style="left:${x}px;top:${y}px;${tr}"><div class="bar"><i></i>${H(Gi.titulo)}</div><pre>${L}</pre></div>`;
      }
    });
    for (const A of e.abajo) {
      const p = eo(prog(t, A.en, A.en + .3)), q = A.hasta ? 1 - prog(t, A.hasta - .15, A.hasta) : 1;
      if (p > 0 && q > 0) s += `<div class="p2abajo" style="top:${A.y ?? 1432}px;font-size:${A.tam || 44}px;opacity:${p * q};transform:translateY(${(1 - p) * 16}px);${A.azul ? 'color:#9CC3FF' : ''}">${H(A.txt)}</div>`;
    }
    return s;
  };

  // ── A8 · Inspección ──
  if (G.inspeccion) {
    const I = G.inspeccion, LX = 70, LY = 650, FX = 440, FY = 650, FW = 570, FH = 600;
    const lista = (x, y, t, k = 1, actual = -1) => {
      let h = `<div class="p2lista" style="left:${x}px;top:${y}px;width:330px;transform:scale(${k});transform-origin:0 0">`;
      I.lista.forEach((txt, i) => {
        const en = I.marcas[i], p = t >= en ? eo(prog(t, en, en + .3)) : 0, act = i === actual;
        h += `<div class="f" style="${act ? 'color:#CFE3FF;' : ''}"><div class="cas" style="${p > 0 ? `background:#2F7FE0;border-color:#2F7FE0;box-shadow:0 0 ${20 * p}px #4C9BFF;` : act ? 'border-color:#7DB6FF;' : ''}">${p > 0 ? `<svg width="34" height="34" viewBox="0 0 100 100"><path d="M14 54 L40 78 L88 22" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${120 * p} 999"/></svg>` : ''}</div>${H(txt)}</div>`;
      });
      return h + '</div>';
    };
    const campos = (total) => ({   // posiciones de los campos dentro de la factura (para el óvalo)
      numero: [30, 92, 260, 54], total: [300, 402, 240, 60], iban: [30, 508, 510, 56]
    });
    const factura = (x, y, t, o = {}) => {
      const tot = o.total || '605 €';
      let h = `<div class="p2fac" style="left:${x}px;top:${y}px;width:${FW}px;height:${FH}px;${o.estilo || ''}">
        <div class="c" style="left:34px;top:30px;font:800 40px J">Alquiler Local SL</div>
        <div class="c" style="left:34px;top:98px;font:600 34px 'DejaVu Sans Mono',monospace;color:#1456A2">Factura A-3</div>
        <div class="c" style="left:34px;top:160px;font:600 28px J;color:#5A6B85">Alquiler del local · noviembre</div>
        <div class="c" style="left:34px;right:34px;top:222px;height:2px;background:#D5E1F0"></div>
        <div class="c" style="left:34px;top:248px;font:600 34px J;color:#33455F">Base</div><div class="c" style="right:40px;top:248px;font:800 36px J">500 €</div>
        <div class="c" style="left:34px;top:318px;font:600 34px J;color:#33455F">IVA 21 %</div><div class="c" style="right:40px;top:318px;font:800 36px J">105 €</div>
        <div class="c" style="left:34px;right:34px;top:384px;height:2px;background:#D5E1F0"></div>
        <div class="c" style="left:34px;top:408px;font:800 40px J">Total</div><div class="c" style="right:40px;top:406px;font:800 46px J;color:${o.total ? '#1456A2' : '#0B1A33'}">${tot}</div>
        <div class="c" style="left:34px;right:34px;top:486px;height:2px;background:#D5E1F0"></div>
        <div class="c" style="left:34px;top:514px;font:600 30px J;color:#33455F">IBAN</div><div class="c" style="right:40px;top:512px;font:600 34px 'DejaVu Sans Mono',monospace;color:#0B1A33">ES·· ···· 1234</div>`;
      if (o.rodea) { const [cx, cy, cw, ch] = campos()[o.rodea]; h += marca(cx, cy, cw, ch, o.pr ?? 1, '#2F7FE0'); }
      return h + '</div>';
    };
    const sello = (t, e, pe) => {
      const p0 = e.selloEn ?? 1.5, p = prog(pe, p0, p0 + .3), rb = back(prog(pe, p0, p0 + .45));
      if (p <= 0) return '';
      const x = FX + (FW - 520) / 2, y = 1290;
      return `<div class="p2sello" style="left:${x}px;top:${y}px;opacity:${cl(p * 3)};transform:translateY(${(1 - p) * -260}px) rotate(-4deg) scale(${lerp(1.5, 1, cl(rb))})"><div class="a">⚑ ALERTA</div><div class="m">${H(e.sello)}</div></div>`;
    };
    const prueba = (e, pe) => {
      const P = e.prueba; if (!P) return '';
      const p = back(prog(pe, .45, .9)), op = cl(p * 2), x = LX, y = 1080, w = 330;
      const tr = `opacity:${op};transform:translateX(${(1 - Math.min(p, 1)) * -200}px)`;
      if (P.tipo === 'extracto') return `<div class="p2prueba" style="left:${x}px;top:${y}px;width:${w}px;${tr}"><div style="font:600 22px 'DejaVu Sans Mono',monospace;color:#9CC3FF;letter-spacing:3px">EXTRACTO</div>
        <div style="font:600 30px J;margin-top:8px">3 nov · Pago A-3</div><div style="font:800 40px J;margin-top:6px">− 605 €</div></div>`;
      if (P.tipo === 'sobre') return `<div style="position:absolute;left:${x + 15}px;top:${y}px;width:300px;height:170px;${tr}"><svg width="300" height="170" viewBox="0 0 300 170"><rect x="3" y="3" width="294" height="164" rx="18" fill="#E8EEF7" stroke="#7DB6FF" stroke-width="4"/><path d="M6 10 L150 96 L294 10" fill="none" stroke="#9DB0C9" stroke-width="4"/></svg>
        <div style="position:absolute;left:0;right:0;top:104px;text-align:center;font:600 30px 'DejaVu Sans Mono',monospace;color:#1456A2">Factura A-3</div></div>`;
      if (P.tipo === 'cuenta') return `<div class="p2prueba" style="left:${x}px;top:${y}px;width:${w}px;${tr};text-align:center"><div style="font:600 38px 'DejaVu Sans Mono',monospace">500 + 105</div><div style="font:800 46px J;margin-top:8px;color:#9CC3FF">= 605 €</div></div>`;
      if (P.tipo === 'correo') return `<div class="p2prueba" style="left:${x}px;top:${y}px;width:${w}px;${tr}"><div style="display:flex;align-items:center;gap:12px;font:600 22px 'DejaVu Sans Mono',monospace;color:#9CC3FF;letter-spacing:2px"><svg width="34" height="24" viewBox="0 0 34 24"><rect x="1.5" y="1.5" width="31" height="21" rx="4" fill="none" stroke="#9CC3FF" stroke-width="3"/><path d="M3 4 L17 14 L31 4" fill="none" stroke="#9CC3FF" stroke-width="3"/></svg>CORREO</div>
        <div style="font:800 30px/1.15 J;margin-top:8px">Hemos cambiado de banco</div><div style="font:600 30px 'DejaVu Sans Mono',monospace;margin-top:6px;color:#CFE3FF">IBAN ····9876</div></div>`;
      return '';
    };
    const telefono = (t, pe) => {
      const p = eo(prog(pe, 2.0, 2.3)); if (p <= 0) return '';
      const vib = Math.sin(t * 60) * 5 * (pe > 2.3 && pe < 3.4 ? 1 : 0);
      return `<div style="position:absolute;left:${330 + vib}px;top:1318px;width:100px;height:100px;opacity:${p};transform:scale(${.6 + .4 * p}) rotate(${vib}deg)">
        <svg width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#2F7FE0"/><path d="M33 26c3-2 7-2 9 1l5 8c2 3 1 6-1 8l-4 3c3 7 8 12 15 15l3-4c2-2 5-3 8-1l8 5c3 2 3 6 1 9l-3 4c-4 4-10 5-15 3-15-6-27-18-33-33-2-5-1-11 3-15z" fill="#fff"/></svg></div>`;
    };
    const temblor = (pe, en) => { const k = pe > en ? Math.exp(-(pe - en - .25) * 10) * (pe > en + .25 ? 1 : 0) : 0; return [(hash(Math.floor(pe * 60)) - .5) * 18 * k, (hash(Math.floor(pe * 60) + 3) - .5) * 18 * k]; };

    ESC.inspeccion = function (e, t, pe) {
      const f = e.fase;
      if (f === 'intro') {
        const pf = back(prog(pe, .1, .7)), pl = eo(prog(pe, .3, .8));
        return `<div style="left:0;top:0;opacity:${pl};transform:translateX(${(1 - pl) * -120}px)">${lista(LX, LY, t)}</div>` +
          `<div style="left:0;top:0;transform:${tf({ x: (1 - cl(pf)) * 700, ry: (1 - cl(pf)) * -40 })}">${factura(FX, FY, t)}</div>`;
      }
      if (f === 'check') {
        const [sx, sy] = temblor(pe, e.selloEn ?? 1.5);
        const pr = eo(prog(pe, .9, 1.4));
        let s = `<div style="left:${sx}px;top:${sy}px">`;
        s += lista(LX, LY, t, 1, e.paso);
        s += factura(FX, FY, t, { rodea: e.rodea, pr, total: e.total });
        s += prueba(e, pe) + sello(t, e, pe);
        if (e.telefono) s += telefono(t, pe);
        return s + '</div>';
      }
      if (f === 'regla') { const p = eo(prog(pe, 0, .5)); return `<div style="left:0;top:0;opacity:${p}">${lista(lerp(LX, 300, p), 760, t, lerp(1, 1.45, p))}</div>`; }
      if (f === 'nokfi') {
        const C = e.codigo, pc = back(prog(pe, .1, .55)), vis = Math.floor(lerp(0, C.length, prog(pe, .3, 1.0))), hl = pe > 1.0;
        const L = C.map((l, j) => j >= vis ? '' : (hl && e.hl.includes(j)) ? `<span class="hl">${codigoCol(l)}</span>` : codigoCol(l)).join('\n');
        let s = `<div class="p2c2" style="left:90px;top:640px;width:900px;transform:${tf({ z: lerp(-900, 0, cl(pc)), ry: lerp(30, 0, cl(pc)) })};opacity:${cl(pc * 2)}"><div class="bar"><i></i>${H(e.barra)}</div><pre style="font-size:26px">${L}</pre></div>`;
        e.chips.forEach((c, j) => {
          const p = eo(prog(pe, 1.1 + j * .15, 1.4 + j * .15)), x = 90 + (j % 2) * 460, y = 1060 + Math.floor(j / 2) * 74;
          s += `<div class="chip" style="left:${x}px;top:${y}px;width:440px;font-size:26px;text-align:center;opacity:${p};transform:scale(${.85 + .15 * p})"><b>›</b> ${H(c)}</div>`;
        });
        s += `<div class="p2nota" style="top:1230px;font-size:38px;opacity:${eo(prog(pe, 1.6, 1.9))}">${e.nota}</div>`;
        return s;
      }
      if (f === 'cierre') return lista(300, 700, t, 1.45) + logo(540, 1390, 100, t, prog(pe, .8, 1.3));
      return '';
    };
  }

  // ── A9 · Calculadora ──
  const TECLAS = [['C', '÷', '×', '−'], ['7', '8', '9', '+'], ['4', '5', '6', '%'], ['1', '2', '3', '='], ['0', '00', ',', '±']];
  const opera = (a, op, b) => op === '×' ? a * b : op === '÷' ? a / b : op === '−' ? a - b : op === '+' ? a + b : b;
  function simula(e, pe) {   // estado de la calculadora tras las teclas pulsadas hasta pe
    let cur = e.inicial != null ? String(e.inicial).replace('.', ',') : '0', acc = null, op = null, nuevo = e.inicial == null, res = false, ultima = -1;
    const ks = [...(e.teclas || '')];
    ks.forEach((k, i) => {
      if (pe < (e.t0 ?? .2) + i * e.cada) return;
      ultima = i;
      if (k === 'C') { cur = '0'; acc = null; op = null; nuevo = true; res = false; return; }
      if (/[\d,]/.test(k)) { cur = nuevo || res ? (k === ',' ? '0,' : k) : (cur === '0' && k !== ',' ? k : cur + k); nuevo = false; res = false; return; }
      const v = Number(cur.replace(',', '.'));
      if (k === '=') { if (op) { cur = String(Math.round(opera(acc, op, v) * 100) / 100).replace('.', ','); } acc = null; op = null; res = true; return; }
      acc = op ? opera(acc, op, v) : v; op = k; nuevo = true; res = false; cur = String(acc).replace('.', ',');
    });
    // texto de la pantalla: miles con punto y decimales con coma
    const [ent, dec] = cur.split(',');
    const txt = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec !== undefined ? ',' + dec : '');
    return { txt, op, res, ultima, ks };
  }
  function calculadora(x, y, e, pe, k = 1, o = {}) {
    const st = simula(e, pe);
    const resT = st.res ? (e.t0 ?? .2) + st.ks.lastIndexOf('=') * e.cada : -9, pul = st.res ? Math.exp(-(pe - resT) * 5) : 0;
    const crece = e.crece && st.res ? 1 + e.crece * eo(prog(pe, resT, resT + .3)) * (1 - .0 * pul) : 1;
    let h = `<div class="p2calc" style="left:${x}px;top:${y}px;height:${o.alto || 770}px;transform:scale(${k});transform-origin:50% 0;${o.estilo || ''}">
      <div class="pant" style="${e.brilla && st.res ? `box-shadow:inset 0 4px 10px rgba(0,0,0,.35),0 0 0 3px #2F7FE0,0 0 ${40 + 40 * pul}px #4C9BFF;` : ''}"><div class="o">${st.op || ''}</div><div class="v" style="transform:scale(${crece});transform-origin:100% 50%;${pul > .05 ? `text-shadow:0 0 ${24 * pul}px rgba(47,127,224,.8)` : ''}">${st.txt}</div></div>`;
    TECLAS.forEach((fila, r) => fila.forEach((tk, c) => {
      // ¿esta tecla está encendida? (≥ 0,15 s)
      let on = false;
      st.ks.forEach((kk, i) => { const ti = (e.t0 ?? .2) + i * e.cada; if (kk === tk && pe >= ti && pe < ti + Math.max(.16, e.cada * .7)) on = true; });
      const cls = tk === '=' ? 'ig' : /[÷×−+%C±]/.test(tk) ? 'op' : '';
      h += `<div class="t ${cls} ${on ? 'on' : ''}" style="left:${28 + c * 130}px;top:${218 + r * 108}px;${on ? 'transform:translateY(4px) scale(.96)' : ''}">${tk}</div>`;
    }));
    return h + '</div>';
  }
  ESC.calculadora = function (e, t, pe) {
    const CX = 260, CY = 640;
    if (e.fase === 'entra') { const p = back(prog(pe, 0, .7)); return calculadora(CX, CY + (1 - cl(p)) * 1100, e, pe, 1, { estilo: `transform:rotate(${(1 - cl(p)) * 8}deg)` }); }
    let s = '';
    if (e.fase === 'final') {
      const p = eo(prog(pe, 0, .5));
      s += calculadora(CX, CY, e, 9, lerp(1, .78, p));
      s += `<div class="p2abajo" style="top:1270px;font-size:60px;opacity:${prog(pe, .4, .8)}">${H(e.linea)}</div>`;
      return s + logo(540, 1420, 96, t, prog(pe, 1.0, 1.5));
    }
    s += calculadora(CX, CY, e, pe);
    if (e.parte) {   // etiqueta que sale de la pantalla y se queda bajo la calculadora
      const p = eio(prog(pe, e.parte.en, e.parte.en + .8)), op = cl(prog(pe, e.parte.en, e.parte.en + .2) * 1);
      const x0 = 540, y0 = 740, x1 = 540, y1 = 1455, q = p;
      const xx = lerp(x0, x1, q) + Math.sin(q * Math.PI) * 300, yy = lerp(y0, y1, q);
      s += `<div class="p2pill" style="left:${xx - 330}px;width:660px;text-align:center;top:${yy - 38}px;background:#0E1729;border:3px solid #7DB6FF;box-shadow:0 0 ${30}px rgba(76,155,255,.6);opacity:${op};transform:scale(${lerp(.6, 1, eo(cl(p * 1.5)))})">${H(e.parte.txt)}</div>`;
    }
    return s;
  };

  // ── A6 · Examen ──
  if (G.examen) {
    const X = G.examen, HX = 90, HY = 640, HW = 900;
    const puntos = (t) => {   // progreso 1/3 · 2/3 · 3/3, arriba a la derecha
      const qs = G.escenas.filter(z => z.tipo === 'examen' && z.fase === 'pregunta');
      return qs.map((q, i) => { const on = t >= q.ini; return `<div style="left:${930 + i * 32}px;top:306px;width:20px;height:20px;border-radius:50%;background:${on ? '#4C9BFF' : 'transparent'};border:3px solid #4C9BFF;${on ? 'box-shadow:0 0 12px #4C9BFF' : ''}"></div>`; }).join('');
    };
    ESC.examen = function (e, t, pe) {
      let s = puntos(t);
      if (e.fase === 'intro' || e.fase === 'final') {
        const p = back(prog(pe, 0, .6)), fin = e.fase === 'final';
        s += `<div class="p2hoja" style="left:${HX}px;top:${HY}px;width:${HW}px;height:${fin ? 620 : 560}px;transform:${tf({ y: (1 - cl(p)) * 900, rz: (1 - cl(p)) * 6 })}">
          <div style="position:absolute;left:0;right:0;top:40px;text-align:center;font:800 46px J;color:#0B1A33;letter-spacing:2px">EXAMEN DEL AUTÓNOMO</div>
          <div style="position:absolute;left:60px;right:60px;top:118px;height:3px;background:#D5E1F0"></div>`;
        X.resumen.forEach((r, i) => {
          const y = 160 + i * 130, pc = fin ? eo(prog(pe, .4 + i * .25, .8 + i * .25)) : 0;
          s += `<div style="position:absolute;left:60px;top:${y}px;width:96px;height:96px;border-radius:20px;border:5px solid ${pc > 0 ? '#2F7FE0' : '#9DB0C9'};background:${pc > 0 ? '#2F7FE0' : 'transparent'}">${pc > 0 ? check(14, 14, 60, pc, '#fff', 14) : ''}</div>
            <div style="position:absolute;left:186px;top:${y + 8}px;font:800 44px/1.1 J;color:#0B1A33;white-space:nowrap">Pregunta ${i + 1}</div>
            <div style="position:absolute;left:186px;top:${y + 58}px;font:600 32px J;color:#1456A2;white-space:nowrap;opacity:${fin ? pc : 0}">${H(r)}</div>`;
        });
        s += '</div>';
        if (fin) s += logo(540, 1400, 100, t, prog(pe, 1.4, 1.9));
        return s;
      }
      // pregunta: opciones que entran, barra que se vacía y ✓ en la buena
      const [b0, b1] = e.barra, resp = pe >= b1, pr = eo(prog(pe, b1, b1 + .4));
      s += `<div class="p2hoja" style="left:${HX}px;top:${HY}px;width:${HW}px;height:580px">`;
      e.opciones.forEach((o, i) => {
        const p = back(prog(pe, .05 + i * .12, .45 + i * .12)), ok = resp && i === e.buena;
        const op = resp && i !== e.buena ? 1 - .6 * pr : 1, largo = o.length > 26;
        s += `<div class="p2op ${ok ? 'ok' : ''}" style="top:${24 + i * 184}px;opacity:${cl(p * 2) * op};transform:translateX(${(1 - cl(p)) * 400}px) scale(${ok ? 1 + .03 * Math.exp(-(pe - b1) * 5) : 1})">
          <div class="l">${'ABC'[i]}</div><div class="x" style="${largo ? 'font-size:38px' : ''}">${H(o)}</div>${ok ? check(740, 30, 96, eo(prog(pe, b1, b1 + .4)), '#fff', 14) : ''}</div>`;
      });
      s += '</div>';
      const queda = 1 - prog(pe, b0, b1), gris = pe > b1 - 1;
      const pb = eo(prog(pe, .3, .6));
      if (!resp) s += `<div style="left:${HX}px;top:1250px;width:${HW}px;height:30px;border-radius:15px;background:rgba(125,182,255,.18);opacity:${pb}"><div style="position:absolute;left:0;top:0;bottom:0;width:${queda * 100}%;border-radius:15px;background:${gris ? '#8A97AB' : 'linear-gradient(90deg,#1456A2,#2F7FE0,#6FB0FF)'};${gris ? '' : 'box-shadow:0 0 18px rgba(76,155,255,.7)'}"></div></div>`;
      if (resp) {
        const pn = eo(prog(pe, b1 + .3, b1 + .7));
        s += `<div class="p2nota" style="top:${e.notaY ?? 1270}px;opacity:${pn};transform:translateY(${(1 - pn) * 16}px)">${H(e.nota)}${e.alcance ? `<div style="font:600 34px J;color:#9CC3FF;margin-top:10px">${H(e.alcance)}</div>` : ''}</div>`;
      }
      return s;
    };
  }

  // ── A5 · Mal / Bien ──
  if (G.malbien) {
    const M = G.malbien, FX = 130, FY = 680, FW = 820, FH = 780;
    // Campos: cada uno «mal» o «bien» según la escena; posiciones fijas (la factura no se mueve).
    const CAMPOS = { numero: [20, 24, 560, 88], concepto: [20, 230, 780, 128], iva: [20, 386, 780, 196], fecha: [20, 612, 780, 144] };
    const factura = (x, y, k, est, marcas, t, fade) => {
      const v = (c) => est[c] || 'mal';
      const nB = v('numero') === 'bien', cB = v('concepto') === 'bien', iB = v('iva') === 'bien', fB = v('fecha') === 'bien';
      const fd = (c) => fade && fade.c === c ? `opacity:${fade.p}` : '';
      let h = `<div class="p2mb" style="left:${x}px;top:${y}px;width:${FW}px;height:${FH}px;transform:scale(${k});transform-origin:50% 0">
        <div class="c" style="left:40px;top:40px;${fd('numero')}"><span class="lb">FACTURA </span><span class="vv" style="font-size:54px">${nB ? 'F2026-0003' : 'nº 3'}</span></div>
        <div class="c" style="left:40px;top:128px;font:600 30px J;color:#5A6B85">Estudio Ejemplo → Empresa Cliente SL</div>
        <div class="c" style="left:40px;right:40px;top:196px;height:2px;background:#D5E1F0"></div>
        <div class="c" style="left:40px;top:244px;${fd('concepto')}"><div class="lb">Concepto</div><div class="vv" style="margin-top:4px">${cB ? 'Diseño de logotipo · 1 × 800 €' : 'Servicios varios'}</div></div>
        <div class="c" style="left:40px;right:40px;top:372px;height:2px;background:#D5E1F0"></div>`;
      if (iB) h += `<div class="c" style="left:40px;right:40px;top:394px;${fd('iva')}"><div style="display:flex;justify-content:space-between"><span class="lb" style="font-size:36px">Base</span><span class="vv" style="font-size:40px">800 €</span></div>
          <div style="display:flex;justify-content:space-between;margin-top:14px"><span class="lb" style="font-size:36px">IVA 21 %</span><span class="vv" style="font-size:40px">168 €</span></div>
          <div style="display:flex;justify-content:space-between;margin-top:14px"><span class="vv" style="font-size:44px">Total</span><span class="vv" style="font-size:48px">968 €</span></div></div>`;
      else h += `<div class="c" style="left:40px;right:40px;top:450px;display:flex;justify-content:space-between;${fd('iva')}"><span class="vv" style="font-size:44px">Total</span><span class="vv" style="font-size:52px">968 €</span></div>`;
      h += `<div class="c" style="left:40px;right:40px;top:592px;height:2px;background:#D5E1F0"></div>
        <div class="c" style="left:40px;top:620px;line-height:1.2;${fd('fecha')}"><div><span class="lb">Fecha: </span><span class="vv" style="font-size:40px">3 dic</span></div>${fB ? '<div style="margin-top:8px"><span class="lb">Fecha de la operación: </span><span class="vv" style="font-size:40px">28 nov</span></div>' : ''}</div>`;
      for (const [c, tipo, p] of marcas) { const [cx, cy, cw, ch] = CAMPOS[c]; h += tipo === 'bien' ? marca(cx, cy, cw, ch, p, '#2F7FE0') : `<div style="position:absolute;left:0;top:0;opacity:${p}">${marca(cx, cy, cw, ch, 1, '#8A97AB', '14 12')}</div>`; }
      return h + '</div>';
    };
    const estadoEn = (t) => {   // qué campos están ya «bien» en el instante t
      const est = {};
      for (const z of G.escenas) if (z.tipo === 'malbien' && z.pildora === 'bien' && t >= z.ini) est[z.resalta] = 'bien';
      return est;
    };
    const pildora = (e, pe) => {
      if (!e.pildora) return '';
      const p = back(prog(pe, 0, .35)), bien = e.pildora === 'bien';
      return `<div class="p2pill" style="left:${540 - 130}px;width:260px;text-align:center;top:300px;font-size:44px;background:${bien ? '#2F7FE0' : '#3A4150'};border:4px solid ${bien ? '#2F7FE0' : '#FFFFFF'};${bien ? 'box-shadow:0 0 30px rgba(76,155,255,.7)' : ''};transform:scale(${.6 + .4 * p})">${bien ? '✓ BIEN' : '✗ MAL'}</div>`;
    };
    ESC.malbien = function (e, t, pe) {
      let s = pildora(e, pe);
      const est = estadoEn(t);
      if (e.fase === 'intro') { const p = back(prog(pe, .05, .7)); return s + `<div style="left:0;top:0;transform:translateY(${(1 - cl(p)) * -1200}px) rotate(${(1 - cl(p)) * -6}deg)">${factura(FX, FY, 1, {}, [], t)}</div>`; }
      if (e.fase === 'resumen' || e.fase === 'cierre') {
        const p = eo(prog(pe, 0, .5)), k = lerp(e.fase === 'cierre' ? .86 : 1, .86, p);
        const mk = ['numero', 'concepto', 'iva', 'fecha'].map((c, i) => [c, 'bien', e.fase === 'cierre' ? 1 : eo(prog(pe, .2 + i * .2, .6 + i * .2))]);
        s += factura(FX, 650, k, est, mk, t);
        if (e.fase === 'cierre') s += logo(540, 1420, 90, t, prog(pe, 1.2, 1.7));
        return s;
      }
      // pareja MAL/BIEN: el campo cambia con un fundido corto
      const fade = e.pildora === 'bien' ? { c: e.resalta, p: eo(prog(pe, .05, .25)) } : null;
      if (e.detras) {   // la factura anterior asoma arriba a la derecha (sin tapar nada)
        s += `<div class="p2mb" style="left:${FX + 40}px;top:${FY - 62}px;width:${FW}px;height:${FH}px;transform:rotate(1.5deg);background:#DCE5F2"><div class="c" style="right:36px;top:12px;font:800 34px J;color:#5A6B85">${H(e.detras)}</div></div>`;
      }
      s += factura(FX, FY, 1, est, [[e.resalta, e.pildora, eo(prog(pe, .3, .8))]], t, fade);
      if (e.notaFuera) s += `<div class="p2abajo" style="top:1474px;font:600 34px J;color:#B8C6DA;opacity:${eo(prog(pe, .5, .8))}">${H(e.notaFuera)}</div>`;
      return s;
    };
  }
})();
