// Utilidades para las páginas «a medida» (un vídeo = su propia escena.html; ver FABRICA.md §7, «Vídeo a medida»).
// Todo es función pura del tiempo t (segundos): nada de transiciones CSS, temporizadores ni estado entre fotogramas.
// sin-voz.mjs carga antes data.js (window.DATA) y este archivo; la página define window.pinta(t) (puede ser async).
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
      return `<span style="display:inline-block;overflow:hidden;vertical-align:bottom;padding:.14em .06em .26em;margin:-.14em -.06em -.26em"><span style="display:inline-block;transform:translateY(${(1 - p) * 110}%);opacity:${clamp(p * 3)};${estilo}">${w}&nbsp;</span></span>`; }).join('');
  }
  // Precarga de imágenes: la página debe esperar a que estén decodificadas antes del primer fotograma (si no, la
  // captura sale con el hueco vacío). Uso: const listo = NK.carga([url…]); window.pinta = async (t) => { await listo; … }
  const IMGS = new Map();
  const carga = (urls) => Promise.all(urls.map((u) => { const i = new Image(); i.src = u; IMGS.set(u, i); return i.decode().catch(() => { throw new Error('no carga ' + u); }); }));
  // Recorte de una grabación de la app: SIEMPRE con hueco entre el borde del recuadro y el contenido (regla de Mario).
  // El hueco se rellena con el color de fondo de la app medido en las esquinas de la caja, así no se cuela nada vecino
  // (ni texto cortado de al lado ni bordes de otras tarjetas). caja = [x, y, ancho, alto] en píxeles de la grabación;
  // margen en píxeles de salida (por defecto 26, mínimo 16). La imagen tiene que estar cargada con NK.carga.
  function colorFondo(img, caja) {
    let cv = colorFondo.cv || (colorFondo.cv = document.createElement('canvas')); cv.width = 8; cv.height = 8;
    const g = cv.getContext('2d', { willReadFrequently: true }), m = [];
    for (const [x, y] of [[caja[0] + 3, caja[1] + 3], [caja[0] + caja[2] - 4, caja[1] + 3], [caja[0] + 3, caja[1] + caja[3] - 4], [caja[0] + caja[2] - 4, caja[1] + caja[3] - 4]]) {
      g.drawImage(img, x, y, 1, 1, 0, 0, 1, 1); m.push([...g.getImageData(0, 0, 1, 1).data].slice(0, 3)); }
    m.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));   // mediana: aguanta una esquina con texto
    const c = m[1].map((v, k) => Math.round((v + m[2][k]) / 2)); return `rgb(${c.join(',')})`;
  }
  function recorte(clip, caja, ancho, { margen = 26, foto, radio = 20, borde = 'rgba(140,197,255,.35)' } = {}) {
    if (!(margen >= 16)) throw new Error(`recorte de ${clip}: margen mínimo 16 px (regla de Mario)`);
    const c = D.clips[clip], [rw] = c.rec, url = foto || `${c.dir}/${String(c.n).padStart(5, '0')}.jpg`;
    const img = IMGS.get(url); if (!img) throw new Error(`recorte de ${clip}: carga antes ${url} con NK.carga`);
    const s = (ancho - 2 * margen) / caja[2];
    return `<div style="width:${ancho}px;padding:${margen}px;border-radius:${radio}px;background:${colorFondo(img, caja)};box-shadow:0 0 0 2px ${borde},0 18px 40px rgba(0,0,0,.5)"><div style="width:${caja[2] * s}px;height:${caja[3] * s}px;background:url('${url}') ${-caja[0] * s}px ${-caja[1] * s}px / ${rw * s}px auto no-repeat"></div></div>`;
  }
  const euros = (n, dec = 2) => n.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' }) + ' €';
  // Zonas seguras de TikTok/Reels (lienzo 1080×1920): nada importante fuera de esta caja.
  const SEGURA = { x: 60, y: 160, ancho: 900, alto: 1300 };

  // ── Voz en off ("voz": true en el guion): sin-voz.mjs pasa DATA.voz = { frases, tiempos, palabras }, ya en el tiempo
  // del vídeo. NK.frase(n) → [inicio, fin] de la frase n (1 = la primera), para que lo que se ve llegue con lo que se dice.
  const VOZ = D.voz || null;
  function frase(n) {
    const r = VOZ?.tiempos?.[n - 1];
    if (!r) throw new Error(`NK.frase(${n}): ${VOZ ? `hay ${VOZ.tiempos.length} frases` : 'el guion no lleva voz ("voz": true)'}`);
    return r;
  }
  // Subtítulos con el estilo de la casa (los de con-voz.mjs, «v3»: OFICIO 04): caja oscura, 70 px, palabra que suena con
  // fondo azul y en gris las que faltan; trozos de 3 palabras y 16 letras como mucho, cortando en la puntuación. Las
  // palabras son las del texto, no las que oye whisper: sus tiempos salen de repartir las letras sobre lo oído.
  let SUBS = null;
  function trozosVoz() {
    if (SUBS) return SUBS;
    SUBS = [];
    const largo = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').length || 1;
    VOZ.frases.forEach((dicha, i) => {
      const frase = D.guion?.subtitulos?.[i + 1] ?? dicha;   // "subtitulos": {"3": "1.210 €"} si la voz dice la cifra en palabras
      const [a, b] = VOZ.tiempos[i], pal = frase.split(/\s+/).filter(Boolean);
      const sumaP = pal.reduce((s, w) => s + largo(w), 0);
      const oidas = (VOZ.palabras?.[i] || []).map(([s, f, txt]) => ({ s, f, l: largo(txt) }));
      const puntos = [[0, a]];
      if (oidas.length > 1) { const tot = oidas.reduce((s, w) => s + w.l, 0); let c = 0; for (const w of oidas) { puntos.push([c / tot, Math.max(a, w.s)]); c += w.l; puntos.push([c / tot, Math.min(b, w.f)]); } }
      puntos.push([1, b]);
      puntos.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      const enT = (f) => { for (let k = 1; k < puntos.length; k++) if (f <= puntos[k][0]) { const [f0, t0] = puntos[k - 1], [f1, t1] = puntos[k]; return f1 === f0 ? t1 : t0 + (t1 - t0) * (f - f0) / (f1 - f0); } return b; };
      let c = 0, trozo = [];
      const cerrar = () => { if (trozo.length) { SUBS.push({ ini: trozo[0].ini, fin: trozo.at(-1).fin, pal: trozo }); trozo = []; } };
      for (const w of pal) {
        const pre = puntos.filter(([f]) => Math.abs(f - c / sumaP) < 1e-6).at(-1), ini = pre ? pre[1] : enT(c / sumaP); c += largo(w); const fin = enT(c / sumaP);
        if (trozo.length && (trozo.length >= 3 || trozo.reduce((s, x) => s + x.txt.length + 1, 0) + w.length > 16)) cerrar();
        trozo.push({ txt: w, ini, fin });
        if (/[.,:;?!»]$/.test(w)) cerrar();
      }
      cerrar();
    });
    return SUBS;
  }
  // NK.subtitulo(t, { y }) → HTML del subtítulo que toca en t ('' si no suena la voz); «y» = borde de arriba de la caja
  // (360 por defecto: mitad de arriba, regla de Mario). Va encima de todo (z-index 900).
  function subtitulo(t, { y = 360 } = {}) {
    if (!VOZ) return '';
    const s = trozosVoz().find((x) => t >= x.ini - 0.05 && t < x.fin + 0.12);
    if (!s) return '';
    const pop = 1 + 0.1 * (1 - ease.out(clamp((t - s.ini) / 0.16)));
    const pal = s.pal.map((w) => `<span style="display:inline-block;padding:2px 13px;border-radius:14px;background:${t >= w.ini && t < w.fin + 0.04 ? K.azul : 'none'};color:${t >= w.ini ? '#fff' : '#9DB0C9'}">${w.txt}</span>`).join('');
    return `<div style="position:absolute;left:60px;width:960px;top:${y}px;text-align:center;z-index:900;transform:scale(${pop})"><p style="display:inline-block;font:800 70px/1.1 ${FUENTE};letter-spacing:-0.5px;color:#fff;background:rgba(8,20,39,.94);border-radius:26px;padding:16px 22px;box-shadow:0 14px 34px rgba(4,12,28,.35),inset 0 1px 0 rgba(255,255,255,.16)">${pal}</p></div>`;
  }

  // Fondo 3D de los vídeos cinematográficos ("cine" en el guion; lo renderiza Blender: fabrica/cine/). NK.cine(t) pone
  // a pantalla completa, debajo de todo, el fotograma de t y espera a que esté decodificado: «await NK.cine(t)» al
  // principio de pinta. La página no debe pintar un fondo opaco encima.
  let CINE_IMG = null;
  async function cine(t) {
    const C = D.cine;
    if (!C) throw new Error('NK.cine: el guion no lleva "cine"');
    if (!CINE_IMG) {
      CINE_IMG = document.createElement('img');
      CINE_IMG.style.cssText = 'position:fixed;left:0;top:0;width:1080px;height:1920px;object-fit:cover;z-index:-1';
      document.body.prepend(CINE_IMG);
    }
    const f = Math.min(C.n, Math.floor(Math.max(0, t) * C.fps + 1e-6) + 1), url = `${C.dir}/${String(f).padStart(5, '0')}.jpg`;
    if (CINE_IMG.dataset.url !== url) { CINE_IMG.src = url; CINE_IMG.dataset.url = url; await CINE_IMG.decode(); }
  }
  window.NK = { K, FUENTE, clamp, lerp, tramo, ease, muelle, muelles, pulso, golpe, LOGO, icono, marca, cursor, camara, palabras, recorte, euros, carga, SEGURA, frase, subtitulo, voz: VOZ, carpeta: D.carpeta, recursos: D.recursos, clips: D.clips, cine };
})();
