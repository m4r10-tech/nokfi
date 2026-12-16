// Lo común a todos los pasos del workflow: rutas, buscar un vídeo por su número, bitácora, avisos y salida para n8n.
// Cada paso es un script que n8n lanza con «Execute Command» (desde marketing/) y que imprime UNA línea JSON al final:
// n8n la lee con JSON.parse($json.stdout). Los textos que vienen de los formularios llegan en base64 (b64) para que
// ninguna comilla ni salto de línea rompa el comando.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MARKETING = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const VIDEOS = path.join(MARKETING, 'videos');
export const ETAPAS = ['1-ideas', '2-preparados', '3-montados', '4-aprobados'];
export const MONTAR = path.join(MARKETING, 'fabrica/montar');
export const BIBLIOTECA = path.join(MARKETING, 'biblioteca');
export const TEXTOS_VOZ = path.join(MARKETING, 'textos-voz');   // una carpeta por vídeo: <id>/<id>.txt (texto de la voz) y <id>/<id>.<audio> (la locución)
export const textosVoz = (id) => path.join(TEXTOS_VOZ, id);

// Opciones de «Nuevo vídeo». En el formulario, la primera palabra de cada opción es su clave («Local: …» → «local»).
export const ESTILOS = { motion: 'motion design (animación 2D)', cine: 'cinematográfico (3D con Blender)' };
export const VOCES = { sin: 'sin voz (todo con texto en pantalla)', local: 'voz local (gratis, la genera este ordenador; solo en inglés)', elevenlabs: 'ElevenLabs (la locuta Mario y deja el audio)' };
export const IDIOMAS = { es: 'español', en: 'inglés' };
export const DURACIONES = { corto: '15-20', medio: '25-35', largo: '45-60' };   // segundos
export const ADEMAS = { musica: 'música de fondo bajita (mandan los efectos)', subtitulos: 'subtítulos de la voz', app: 'grabaciones reales de la app' };

/** Opciones del vídeo, guardadas por nuevo.mjs en entrada.md («<!-- opciones: {…} -->»). Los vídeos de antes no las
 *  tienen: valen las de siempre (sin voz, en español, con música) y «guardadas» es false. */
export function opciones(carpeta) {
  const f = path.join(carpeta, 'entrada.md');
  const m = fs.existsSync(f) ? /<!-- opciones: (\{.*\}) -->/.exec(fs.readFileSync(f, 'utf8')) : null;
  return { estilo: 'motion', voz: 'sin', idioma: 'es', duracion: 'medio', musica: true, subtitulos: true, app: true, ...(m ? JSON.parse(m[1]) : {}), guardadas: !!m };
}

/** Las opciones en una línea legible: «motion design (…) · voz local (…) · español · 25-35 s · música de fondo bajita (…), …». */
export const describeOpciones = (o) => [ESTILOS[o.estilo ?? 'motion'], VOCES[o.voz], IDIOMAS[o.idioma], `${DURACIONES[o.duracion]} s`,
  Object.keys(ADEMAS).filter((k) => o[k] && (k !== 'subtitulos' || o.voz !== 'sin')).map((k) => ADEMAS[k]).join(', ') || 'sin música ni grabaciones de la app'].join(' · ');

/** Argumentos «--clave valor» y sueltos. «--x-b64 v» llega ya decodificado como «x». */
export function argumentos(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2), v = argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    if (k.endsWith('-b64')) o[k.slice(0, -4)] = typeof v === 'string' ? Buffer.from(v, 'base64').toString('utf8').replace(/\r\n?/g, '\n') : '';   // el navegador manda \r\n
    else o[k] = v;
  }
  return o;
}

/** La fecha de hoy en España (AAAA-MM-DD): en UTC, de 00:00 a 01:00/02:00 sería todavía ayer. */
export const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });

/** Número con tres cifras: 7 → «007». */
export const tres = (n) => String(n).padStart(3, '0');

/** Carpeta de un vídeo por su número («18», «018» o el id entero), en la etapa en que esté. */
export function buscaVideo(clave) {
  const num = /^\d+$/.test(String(clave)) ? tres(+clave) : null;
  for (const etapa of ETAPAS) {
    const dir = path.join(VIDEOS, etapa);
    if (!fs.existsSync(dir)) continue;
    for (const id of fs.readdirSync(dir)) {
      if (num ? id.startsWith(num + '-') : id === clave) return { id, etapa, carpeta: path.join(dir, id), numero: id.slice(0, 3) };
    }
  }
  throw new Error(`no encuentro el vídeo «${clave}» en videos/`);
}

/** El siguiente número libre (videos/ y publicar/para-subir/ comparten numeración). */
export function siguienteNumero() {
  let max = 0;
  const mira = (dir) => { if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir)) { const m = /^(\d{3})-/.exec(n); if (m) max = Math.max(max, +m[1]); } };
  for (const e of ETAPAS) mira(path.join(VIDEOS, e));
  mira(path.join(MARKETING, 'publicar/para-subir'));
  return max + 1;
}

/** Primera palabra de una opción de formulario, sin tildes y en minúsculas: «Vídeo: replicar…» → «video». */
export const clave = (texto) => String(texto || '').trim().split(/[\s:—-]+/)[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** «Cómo se llama esto» → «como-se-llama-esto» (sin tildes, con ñ, 40 letras como mucho). */
export function slug(texto) {
  return texto.toLowerCase().replace(/ñ/g, '\u0000').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0000/g, 'ñ')
    .replace(/[^a-z0-9ñ]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'video';
}

export const leeGuion = (carpeta) => {
  const f = path.join(carpeta, 'guion.json');
  if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { throw new Error(`${rel(f)} está mal escrito (no es JSON válido): ${e.message}`); }
};

/** Montador que toca: con voz si el guion lleva «elementos» (con-voz.mjs); si no, sin-voz.mjs (también los vídeos a medida). */
export const montadorDe = (g) => path.join(MONTAR, g?.elementos ? 'con-voz.mjs' : 'sin-voz.mjs');

/** Bitácora del vídeo (registro.md): una línea con fecha por cada paso. */
export function apunta(carpeta, texto) {
  const f = path.join(carpeta, 'registro.md');
  if (!fs.existsSync(f)) fs.writeFileSync(f, '# Registro del workflow\n\n');
  const hora = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  fs.appendFileSync(f, `- ${hora} · ${texto.replace(/\n+/g, ' ').trim()}\n`);
}

/** Pasa el vídeo a otra etapa: mueve la carpeta entera (también lo que no va a git) y lo apunta en su registro. */
export function pasaA(v, etapa) {
  if (!ETAPAS.includes(etapa)) throw new Error(`etapa «${etapa}»: tiene que ser ${ETAPAS.join(', ')}`);
  if (v.etapa === etapa) return v;
  const destino = path.join(VIDEOS, etapa, v.id);
  if (fs.existsSync(destino)) throw new Error(`ya existe ${rel(destino)}`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.renameSync(v.carpeta, destino);
  apunta(destino, `de ${v.etapa} a ${etapa}`);
  return { ...v, etapa, carpeta: destino };
}

/** Aviso en el escritorio (si hay escritorio); nunca hace fallar el paso. Con --formulario, el enlace va en el aviso. */
export function avisa(titulo, texto = '', formulario = argumentos().formulario) {
  if (typeof formulario === 'string') texto = `${texto}\n${formulario}`.trim();
  try { spawnSync('notify-send', ['-a', 'Fábrica de vídeos', '-i', 'video-x-generic', titulo, texto], { timeout: 5000 }); } catch {}
}

/** Abre un archivo con el programa por defecto (el vídeo, para revisarlo); nunca hace fallar el paso. */
export function abre(ruta) {
  try { const p = spawnSync('xdg-open', [ruta], { timeout: 5000, stdio: 'ignore', detached: true }); return p.status === 0; } catch { return false; }
}

/** Ejecuta y devuelve { ok, salida } con la salida de error incluida (para enseñarla en el formulario si falla). */
export function ejecuta(cmd, args, opciones = {}) {
  const r = spawnSync(cmd, args, { cwd: MARKETING, encoding: 'utf8', maxBuffer: 1 << 28, ...opciones });
  return { ok: r.status === 0, codigo: r.status, salida: `${r.stdout || ''}${r.stderr || ''}`.trim() };
}

/** Texto → HTML para las páginas del formulario de n8n (que respetan los saltos de línea): escapa y pasa a negrita
 *  y código lo que Claude escribe en Markdown (**así**, `así`, # títulos). */
export function aHtml(texto) {
  return String(texto ?? '').trim()
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');
}

/** Lo último que ha contado Claude de este vídeo (lo guarda el paso «claude» en pruebas/claude-sesion.json). */
export function ultimoResumen(carpeta) {
  const f = path.join(carpeta, 'pruebas/claude-sesion.json');
  try { const s = JSON.parse(fs.readFileSync(f, 'utf8')); return s.resumen ? s : null; } catch { return null; }
}

/** Una línea JSON en stdout para n8n ({ ok, …, html }); n8n la lee con $json.stdout.parseJson(). Si el paso falla,
 *  sale con código 1 y el error también va a stderr: n8n lo enseña como mensaje del fallo (salida de error del nodo). */
export function responde(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }
export async function paso(fn) {
  try {
    const r = await fn();
    responde({ ok: true, ...r, html: r.html ?? aHtml([r.mensaje, r.resumen].filter(Boolean).join('\n\n')) });
  } catch (e) {
    const error = String(e.message || e);
    avisa(`Ha fallado el paso «${path.basename(process.argv[1] || '', '.mjs')}»`, error.slice(0, 240));
    responde({ ok: false, error, html: aHtml(error) });
    process.stderr.write(error + '\n');
    process.exit(1);
  }
}

/** Ruta relativa a marketing/, para enseñar. */
export const rel = (p) => path.relative(MARKETING, p);
