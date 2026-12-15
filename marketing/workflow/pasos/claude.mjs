// Paso «Claude»: lanza Claude Code sin ventana (claude -p) con el encargo de workflow/encargos/<encargo>.md.
// Uso: node workflow/pasos/claude.mjs <encargo> [<número del vídeo>] [--nota-b64 <…>] [--tema <…>] [--cuantos N]
//   encargos: brief · escena · corregir · arreglar (con un vídeo) · investigar (sin vídeo: --tema y --nota)
// Claude trabaja desde marketing/ con las reglas de marketing/CLAUDE.md (las carga solo). Las correcciones siguen la
// misma conversación que el último encargo del vídeo (pruebas/claude-sesion.json), así recuerda lo que hizo.
// Devuelve { resumen, html } con lo que Claude cuenta al final (lo que enseña el formulario de n8n); el resumen se
// guarda también en pruebas/claude-sesion.json para que lo enseñen el montaje y «Seguir un vídeo».
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { argumentos, paso, buscaVideo, clave, aHtml, hoy, MARKETING, IDIOMAS, DURACIONES, opciones, describeOpciones, apunta, avisa, rel } from './comun.mjs';

const ENCARGOS = path.join(MARKETING, 'workflow/encargos');
// Lo que puede hacer Claude sin preguntar (todo lo demás se le deniega): leer y editar dentro de marketing/, montar,
// mirar fotogramas, medir con ffmpeg y rehacer la voz del vídeo si cambia su texto (voz.mjs). Investigar añade la web y la descarga de archivos con licencia libre.
const HERRAMIENTAS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'TodoWrite',
  'Bash(node fabrica/montar/sin-voz.mjs *)', 'Bash(node fabrica/montar/con-voz.mjs *)', 'Bash(node fabrica/montar/acabado.mjs *)',
  'Bash(node workflow/pasos/control.mjs *)', 'Bash(ffmpeg *)', 'Bash(ffprobe *)', 'Bash(ls *)', 'Bash(mkdir *)', 'Bash(cp *)',
  'Bash(fabrica/voz/.venv/bin/python fabrica/voz/revisa_audio.py *)', 'Bash(node workflow/pasos/voz.mjs *)', 'Bash(git -C biblioteca/referencias/prompts pull)'];
const DE_INVESTIGAR = ['WebSearch', 'WebFetch', 'Bash(curl *)', 'Bash(wget *)'];
// Prohibido aunque algún ajuste lo permita: los commits los hace el paso «guardar» con el sí de Mario y el push, Mario.
const PROHIBIDAS = ['Bash(git push *)', 'Bash(git commit *)', 'Bash(git reset *)', 'Bash(git checkout *)', 'Bash(git restore *)',
  'Bash(git clean *)', 'Bash(git rebase *)', 'Bash(git stash *)', 'Bash(sudo *)', 'Bash(ssh *)', 'Bash(scp *)', 'Bash(rsync *)', 'Bash(yt-dlp *)'];

const TEMAS = {   // investigar: qué archivo de docs/investigacion/ y qué parte de la biblioteca alimenta cada tema
  musica: { doc: 'MUSICA.md', biblioteca: 'biblioteca/musica/ (pistas/ + indice.json)' },
  efectos: { doc: 'EFECTOS.md', biblioteca: 'biblioteca/sfx/ (banco/<familia>/ + indice.json)' },
  referencias: { doc: 'REFERENCIAS.md', biblioteca: 'biblioteca/referencias/videos/<plataforma>-<tema>/ficha.md' },
  edicion: { doc: 'EDICION.md', biblioteca: '(solo el documento)' },
  temas: { doc: 'TEMAS.md', biblioteca: '(solo el documento)' },
  voz: { doc: 'VOZ.md', biblioteca: 'fabrica/voz/' }
};

const claudeBin = () => process.env.CLAUDE_BIN || [path.join(os.homedir(), '.local/bin/claude'), '/usr/local/bin/claude', '/usr/bin/claude'].find(fs.existsSync) || 'claude';

paso(() => {
  const a = argumentos(), [encargo, cual] = a._;
  const plantilla = path.join(ENCARGOS, `${encargo}.md`);
  if (!fs.existsSync(plantilla)) throw new Error(`no hay encargo «${encargo}» (hay: ${fs.readdirSync(ENCARGOS).map(f => f.replace('.md', '')).join(', ')})`);
  const v = encargo === 'investigar' ? null : buscaVideo(cual);
  const tema = encargo === 'investigar' ? TEMAS[clave(a.tema)] : null;   // vale la opción entera del formulario («Efectos de sonido»)
  if (encargo === 'investigar' && !tema) throw new Error(`tema «${a.tema}»: tiene que ser ${Object.keys(TEMAS).join(', ')}`);

  const entrada = v && fs.existsSync(path.join(v.carpeta, 'entrada.md')) ? fs.readFileSync(path.join(v.carpeta, 'entrada.md'), 'utf8') : '';
  const metodo = /Método:\*\*\s*(\d)/.exec(entrada)?.[1] || '';
  const op = v ? opciones(v.carpeta) : null, siNo = (x) => (x ? 'si' : 'no');
  const datos = {
    carpeta: v ? rel(v.carpeta) : '', id: v?.id || '', numero: v?.numero || '', etapa: v?.etapa || '', metodo,
    nota: String(a.nota || '').trim() || '(sin notas)', fecha: hoy(),
    tema: clave(a.tema), doc: tema?.doc || '', biblioteca: tema?.biblioteca || '', cuantos: String(a.cuantos || 10),
    // opciones de «Nuevo vídeo» (entrada.md): estilo motion|cine, voz sin|local|elevenlabs, idioma es|en, musica/subtitulos/app si|no
    ...(op && { opciones: describeOpciones(op), estilo: op.estilo ?? 'motion', voz: op.voz, idioma: op.idioma, lengua: IDIOMAS[op.idioma], segundos: DURACIONES[op.duracion],
      musica: siNo(op.musica), subtitulos: siNo(op.subtitulos && op.voz !== 'sin'), app: siNo(op.app) })
  };
  // la plantilla tiene bloques «<!-- si clave=valor|valor -->…<!-- fin -->» que solo valen cuando el dato es uno de esos
  // valores (p. ej. «metodo=2», «voz=local|elevenlabs», «musica=no»); no se anidan
  let texto = fs.readFileSync(plantilla, 'utf8')
    .replace(/<!-- si (\w+)=([\w|]+) -->([\s\S]*?)<!-- fin -->/g, (_, k, valores, b) => (valores.split('|').includes(String(datos[k] ?? '')) ? b : ''))
    .replace(/\{\{(\w+)\}\}/g, (_, k) => datos[k] ?? '')
    .replace(/\n{3,}/g, '\n\n');   // sin los huecos que dejan los bloques quitados

  const sesionF = v ? path.join(v.carpeta, 'pruebas/claude-sesion.json') : null;
  const anterior = sesionF && fs.existsSync(sesionF) ? JSON.parse(fs.readFileSync(sesionF, 'utf8')) : null;
  const sigue = ['corregir', 'arreglar'].includes(encargo) && anterior?.sesion;
  // --setting-sources user,project: carga los CLAUDE.md y los ajustes compartidos, pero NO los permisos locales de la
  // máquina (.claude/settings.local.json, que permiten mucho más para trabajar en el chat con Mario).
  const argsC = ['-p', texto, '--output-format', 'json', '--permission-mode', 'acceptEdits', '--setting-sources', 'user,project',
    '--allowedTools', ...HERRAMIENTAS, ...(encargo === 'investigar' ? DE_INVESTIGAR : []), '--disallowedTools', ...PROHIBIDAS,
    '--append-system-prompt', 'Trabajas dentro del workflow de la fábrica de vídeos (n8n), sin nadie al lado: no preguntes; decide con las reglas de marketing/CLAUDE.md y del encargo. Termina SIEMPRE con un resumen breve para Mario (3-8 líneas, en español, sin rodeos): qué has hecho, qué tiene que mirar y cualquier duda.',
    ...(sigue ? ['--resume', anterior.sesion] : [])];
  if (v) apunta(v.carpeta, `Claude empieza el encargo «${encargo}»${datos.nota !== '(sin notas)' ? ` (nota: ${datos.nota.slice(0, 200)})` : ''}`);
  const t0 = Date.now();
  const r = spawnSync(claudeBin(), argsC, { cwd: MARKETING, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 4 * 3600e3 });
  let j = null;
  try { j = JSON.parse(r.stdout.trim().split('\n').at(-1)); } catch {}
  const min = ((Date.now() - t0) / 60000).toFixed(1);
  if (!j || j.is_error || r.status !== 0) {
    const err = j?.result || r.stderr?.trim() || r.error?.message || `claude salió con ${r.status}`;
    if (v) apunta(v.carpeta, `Claude falla en «${encargo}» tras ${min} min: ${String(err).slice(0, 300)}`);
    throw new Error(`Claude no ha terminado el encargo «${encargo}»: ${String(err).slice(0, 1500)}`);
  }
  const resumen = String(j.result || '').trim();
  if (sesionF) { fs.mkdirSync(path.dirname(sesionF), { recursive: true }); fs.writeFileSync(sesionF, JSON.stringify({ sesion: j.session_id, encargo, fecha: new Date().toISOString(), resumen }, null, 1)); }
  if (v) apunta(v.carpeta, `Claude termina «${encargo}» en ${min} min (${j.num_turns ?? '?'} turnos)`);
  avisa(`Claude ha terminado: ${encargo}`, v ? v.id : datos.tema);
  const carpeta = v ? rel(buscaVideo(v.id).carpeta) : null;   // donde esté ahora el vídeo
  return {
    encargo, video: v?.id || null, carpeta, minutos: +min, resumen,
    html: `<b>Claude ha terminado «${encargo}» en ${min} min</b>${carpeta ? ` · <code>marketing/${carpeta}</code>` : ''}\n\n${aHtml(resumen)}`
  };
});
