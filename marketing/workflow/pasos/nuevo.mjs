// Paso «Nuevo vídeo»: crea la carpeta con el siguiente número en videos/1-ideas/ y guarda lo que ha pasado Mario.
// Uso: node workflow/pasos/nuevo.mjs --metodo prompt|video|idea --titulo-b64 <…> --texto-b64 <…> [--video <ruta del vídeo subido>]
//        [--opciones-b64 <JSON {estilo, voz, idioma, duracion, ademas: [casillas]}>]   (sin opciones: motion, sin voz, español, 25-35 s y todo)
// Deja: entrada.md (método, opciones y texto, tal cual), registro.md (bitácora) y, en el método «video», referencia/video.<ext>.
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, siguienteNumero, slug, tres, clave, hoy, MARKETING, VIDEOS, ESTILOS, VOCES, IDIOMAS, DURACIONES, ADEMAS, describeOpciones, apunta, rel } from './comun.mjs';

const METODOS = {
  prompt: '1 · Un prompt → vídeo a medida',
  video: '2 · Un vídeo → réplica',
  idea: '3 · Una idea → prompt del repositorio → vídeo a medida'
};

paso(() => {
  const a = argumentos();
  const subido = typeof a.video === 'string' && a.video ? path.resolve(MARKETING, a.video) : null;   // n8n lo pasa relativo a marketing/
  try { return crea(a, subido); }
  finally {   // la copia temporal que guarda n8n se borra siempre: si algo falla, se vuelve a subir con el formulario
    if (subido && subido.startsWith(path.join(MARKETING, 'workflow/datos/subidas') + path.sep)) fs.rmSync(subido, { force: true });
  }
});

function crea(a, subido) {
  const metodo = clave(a.metodo);   // «prompt», «video» o «idea» (vale la opción entera del formulario)
  if (!METODOS[metodo]) throw new Error(`método «${a.metodo}»: tiene que ser prompt, video o idea`);
  const titulo = String(a.titulo || '').trim();
  if (!titulo) throw new Error('falta el nombre corto del vídeo');
  const texto = String(a.texto || '').trim();
  if (!texto && metodo !== 'video') throw new Error('falta el texto (el prompt o la idea)');
  if (metodo === 'video' && !(subido && fs.existsSync(subido))) throw new Error('el método «video» necesita el vídeo de referencia: súbelo en el formulario');
  const op = leeOpciones(a.opciones);

  const numero = tres(siguienteNumero()), id = `${numero}-${slug(titulo)}`;
  const carpeta = path.join(VIDEOS, '1-ideas', id);
  fs.mkdirSync(carpeta, { recursive: true });
  let referencia = '';
  if (subido && fs.existsSync(subido)) {   // también si sube un vídeo con otro método: sirve de referencia
    const ext = (path.extname(subido) || '.mp4').toLowerCase();
    fs.mkdirSync(path.join(carpeta, 'referencia'), { recursive: true });
    referencia = path.join(carpeta, 'referencia', `video${ext}`);
    fs.copyFileSync(subido, referencia);
  }
  fs.writeFileSync(path.join(carpeta, 'entrada.md'), `# ${numero} · ${titulo}

- **Método:** ${METODOS[metodo]}
- **Fecha:** ${hoy()}
- **Opciones:** ${describeOpciones(op)}${op.voz !== 'sin' ? `; el texto de la voz va en \`textos-voz/${id}/${id}.txt\`` : ''}
${referencia ? `- **Vídeo de referencia:** \`${path.relative(carpeta, referencia)}\` (fuera de git)\n` : ''}<!-- opciones: ${JSON.stringify(op)} -->

## Lo que ha pasado Mario (tal cual)

${texto || '(sin texto: solo el vídeo)'}
`);
  apunta(carpeta, `nuevo vídeo por el método «${metodo}» (${describeOpciones(op)})`);
  return { numero, id, carpeta: rel(carpeta), metodo, mensaje: `Vídeo ${id} creado en ${rel(carpeta)}` };
}

/** Opciones del formulario (JSON) → { voz, idioma, duracion, musica, subtitulos, app }. Sin opciones (desde el chat): las
 *  de siempre. «ademas» son las casillas marcadas; si llega vacía, no se ha marcado ninguna. */
function leeOpciones(json) {
  let o = {};
  if (json) try { o = JSON.parse(json); } catch { throw new Error(`opciones del formulario mal escritas: ${json}`); }
  const estilo = clave(o.estilo) || 'motion';
  if (!ESTILOS[estilo]) throw new Error(`estilo «${o.estilo}»: tiene que ser ${Object.keys(ESTILOS).join(' o ')}`);
  const voz = clave(o.voz) || 'sin', idioma = { espanol: 'es', ingles: 'en', es: 'es', en: 'en' }[clave(o.idioma) || 'es'], duracion = clave(o.duracion) || 'medio';
  if (!VOCES[voz]) throw new Error(`voz «${o.voz}»: tiene que ser ${Object.keys(VOCES).join(', ')}`);
  if (!IDIOMAS[idioma]) throw new Error(`idioma «${o.idioma}»: tiene que ser español o inglés`);
  if (voz === 'local' && idioma === 'es') throw new Error('la voz local solo vale en inglés (en español pronuncia mal: Mario, 2026-12-15). Elige ElevenLabs o «Sin voz».');
  if (!DURACIONES[duracion]) throw new Error(`duración «${o.duracion}»: tiene que ser ${Object.keys(DURACIONES).join(', ')}`);
  const marcadas = o.ademas == null ? Object.keys(ADEMAS) : [o.ademas].flat().map((x) => ({ grabaciones: 'app' }[clave(x)] ?? clave(x)));
  for (const x of marcadas) if (!ADEMAS[x]) throw new Error(`casilla «${x}» desconocida (hay: ${Object.keys(ADEMAS).join(', ')})`);
  return { estilo, voz, idioma, duracion, ...Object.fromEntries(Object.keys(ADEMAS).map((k) => [k, marcadas.includes(k)])) };
}
