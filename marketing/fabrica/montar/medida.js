// Utilidades para las páginas «a medida» (un vídeo = su propia escena.html; ver FABRICA.md §7, «Vídeo a medida»).
// Todo es función pura del tiempo t (segundos): nada de transiciones CSS, temporizadores ni estado entre fotogramas.
// a1.mjs carga antes data.js (window.DATA) y este archivo; la página define window.pinta(t) (puede ser async).
(() => {
  const D = window.DATA || {};
  // ── Marca Nokfi ──
  const K = { noche: '#040A16', marino: '#0B1A33', azul: '#2F7FE0', marca: '#1456A2', claro: '#3F8FEE', cielo: '#8CC5FF',
    hielo: '#DCE9FA', gris: '#8FA3BF', blanco: '#FFFFFF', ok: '#2FBF71', alerta: '#F0A030', error: '#E5484D' };
  const FUENTE = 'J';   // Plus Jakarta Sans: 800 (titulares) y 600 (texto)
  const css = `@font-face{font-family:J;src:url('${D.fuentes}/Jakarta-ExtraBold.ttf');font-weight:800}
@font-face{font-family:J;src:url('${D.fuentes}/Jakarta-SemiBold.ttf');font-weight:600}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;background:${K.noche};font-family:J;color:#fff}`;
  document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.prepend(s); });

  // ── Tiempo ──
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const tramo = (t, a, b) => clamp((t - a) / (b - a));            // 0→1 entre a y b
  const ease = {
    lin: (p) => p, out: (p) => 1 - (1 - p) ** 3, in: (p) => p ** 3, inOut: (p) => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2,
    expo: (p) => p >= 1 ? 1 : 1 - 2 ** (-10 * p), back: (p, s = 1.2) => 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2,
  };
  // Muelle de forma cerrada (respuesta a un escalón): 0 antes de t0, tiende a 1. f = frecuencia (Hz), z = amortiguación
  // (0,7-0,85: sobrepaso mínimo, lo que piden los buenos briefs).
  function muelle(t, t0 = 0, f = 2.2, z = 0.78) {
    const s = t - t0; if (s <= 0) return 0;
    const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + (z * w / wd) * Math.sin(wd * s));
  }
  // Valor con varios destinos: [[t0, valor], [t1, valor]…] → suma de un muelle por cambio (sigue siendo función de t).
  function muelles(t, cambios, f, z) {
    let v = cambios[0][1];
    for (let i = 1; i < cambios.length; i++) v += (cambios[i][1] - cambios[i - 1][1]) * muelle(t, cambios[i][0], f, z);
    return v;
  }
  // Ritmo: pulso(n) = instante del pulso n con el BPM y el primer pulso del guion ("bpm", "pulso0").
  const BPM = D.guion?.bpm || 120, P0 = D.guion?.pulso0 || 0;
  const pulso = (n) => P0 + n * 60 / BPM;
  const golpe = (t, n, d = 0.18) => { const s = t - pulso(n); return s < 0 || s > d ? 0 : 1 - s / d; };   // destello al pulso

  // ── Piezas ──
  const LOGO = (px, color = '#fff') => `<svg width="${px}" height="${px}" viewBox="-3 8 60 60" style="display:block"><g transform="translate(0,64) scale(0.085,-0.085)" fill="${color}"><path d="M482 542 c-39 -31 -71 -60 -72 -64 0 -5 14 -8 30 -8 18 0 30 -5 29 -12 0 -7 -26 -87 -57 -178 -48 -137 -60 -165 -78 -168 -11 -2 -27 4 -34 13 -11 13 -8 32 19 118 17 56 31 118 31 137 -1 58 -48 100 -113 100 -65 0 -80 -23 -149 -231 -61 -183 -62 -191 -44 -204 37 -27 52 -3 113 182 59 177 59 178 89 178 41 0 42 -29 4 -139 -40 -120 -39 -149 5 -193 33 -33 39 -35 82 -30 34 4 54 12 69 30 12 14 47 102 79 196 31 94 60 171 64 171 3 0 17 -7 29 -16 12 -8 22 -11 22 -5 0 13 -38 173 -43 177 -2 2 -35 -22 -75 -54z"/></g></svg>`;
  // Icono de la app (cuadro azul con la «n» centrada) y marca completa.
  const icono = (px) => `<div style="width:${px}px;height:${px}px;border-radius:${px * .27}px;background:linear-gradient(140deg,${K.claro},${K.marca});display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 ${Math.max(1, px / 60)}px rgba(255,255,255,.18)">${LOGO(px * .66)}</div>`;
  const marca = (px) => `<div style="display:flex;align-items:center;gap:${px * .2}px;font:800 ${px * .86}px J;letter-spacing:${-px / 25}px;color:#fff">${icono(px)}nokfi</div>`;
  // Cursor (flecha macOS) con clic: escala 0,85 y onda en el instante del clic.
  function cursor(x, y, t, clics = [], escala = 1) {
    let k = 1, onda = '';
    for (const c of clics) { const s = t - c; if (s >= 0 && s < .5) { k = Math.min(k, 1 - .15 * Math.sin(Math.PI * clamp(s / .18))); onda += `<div style="position:absolute;left:${-40 * (.3 + s * 2)}px;top:${-40 * (.3 + s * 2)}px;width:${80 * (.3 + s * 2)}px;height:${80 * (.3 + s * 2)}px;border-radius:50%;border:3px solid rgba(255,255,255,${.7 * (1 - s / .5)})"></div>`; } }
    return `<div style="position:absolute;left:${x}px;top:${y}px;transform:scale(${escala * k});transform-origin:0 0;z-index:50">${onda}<svg width="44" height="56" viewBox="0 0 22 28" style="display:block;filter:drop-shadow(0 4px 8px rgba(0,0,0,.45))"><path d="M1 1 L1 22 L6.5 16.8 L10.2 25.5 L13.6 24 L9.9 15.5 L17.2 15.5 Z" fill="#fff" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/></svg></div>`;
  }
  // Cámara estilo Screen Studio: claves [[t, {x, y, z}]] (centro del plano y zoom) → transform para el contenedor.
  function camara(t, claves, f = 1.6, z = .9) {
    const eje = (k) => muelles(t, claves.map(([tt, c]) => [tt, c[k]]), f, z);
    const x = eje('x'), y = eje('y'), s = eje('z');
    return `translate(540px,960px) scale(${s}) translate(${-x}px,${-y}px)`;
  }
  // Texto palabra a palabra: cada palabra sube desde una línea-máscara con su muelle.
  function palabras(texto, t, t0, cada = .09, estilo = '') {
    return texto.split(' ').map((w, i) => { const p = muelle(t, t0 + i * cada, 2.6, .8);
      return `<span style="display:inline-block;overflow:hidden;vertical-align:bottom"><span style="display:inline-block;transform:translateY(${(1 - p) * 110}%);opacity:${clamp(p * 3)};${estilo}">${w}&nbsp;</span></span>`; }).join('');
  }
  // Precarga de imágenes: la página debe esperar a que estén decodificadas antes del primer fotograma (si no, la
  // captura sale con el hueco vacío). Uso: const listo = NK.carga([url…]); window.pinta = async (t) => { await listo; … }
  const carga = (urls) => Promise.all(urls.map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => { throw new Error('no carga ' + u); }); }));
  const euros = (n, dec = 2) => n.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' }) + ' €';
  // Zonas seguras de TikTok/Reels (lienzo 1080×1920): nada importante fuera de esta caja.
  const SEGURA = { x: 60, y: 160, ancho: 900, alto: 1300 };

  window.NK = { K, FUENTE, clamp, lerp, tramo, ease, muelle, muelles, pulso, golpe, LOGO, icono, marca, cursor, camara, palabras, euros, carga, SEGURA, carpeta: D.carpeta, recursos: D.recursos, clips: D.clips };
})();
