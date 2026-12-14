// Paso «Guardar»: commit local de lo que ha cambiado un vídeo o una investigación (el push lo hace Mario).
// Uso: node workflow/pasos/guardar.mjs <número>                 (todo lo del vídeo, en la etapa en que esté)
//      node workflow/pasos/guardar.mjs --investigacion <tema> [--desde <fecha ISO>]
//        (docs/investigacion, índices de la biblioteca, licencias y fichas de referencias; con --desde, solo lo que ha
//         cambiado desde esa hora: lo que ha hecho esa investigación y no otros cambios que hubiera a medias)
//      node workflow/pasos/guardar.mjs --registro               (publicar/registro.json y REGISTRO.md)
// Solo añade archivos concretos de esas rutas (nunca «git add -A») y solo hace commit de ellos.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { argumentos, paso, buscaVideo, clave, MARKETING, apunta } from './comun.mjs';

// git trabaja desde la raíz del repositorio: «status --porcelain» da las rutas relativas a ella
const REPO = path.resolve(MARKETING, '..'), M = path.basename(MARKETING);
const git = (args) => spawnSync('git', args, { cwd: REPO, encoding: 'utf8' });
const FIRMA = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';

paso(() => {
  const a = argumentos();
  let rutas, mensaje, v = null;
  if (a.investigacion) {   // vale la opción entera del formulario («Efectos de sonido» → efectos)
    rutas = ['docs/investigacion/', 'docs/licencias.md', 'biblioteca/musica/indice.json', 'biblioteca/sfx/indice.json', 'biblioteca/referencias/videos/'];
    mensaje = `docs(marketing): investigación de ${clave(a.investigacion)} (workflow)`;
  } else if (a.registro) {
    rutas = ['publicar/registro.json', 'publicar/REGISTRO.md'];
    mensaje = 'docs(marketing): registro de lo publicado (workflow)';
  } else {
    v = buscaVideo(a._[0]);
    apunta(v.carpeta, `se guarda en git (${v.etapa})`);   // antes del commit, para que la bitácora vaya dentro
    rutas = [`videos/1-ideas/${v.id}/`, `videos/2-preparados/${v.id}/`, `videos/3-montados/${v.id}/`, `videos/4-aprobados/${v.id}/`, 'biblioteca/referencias/videos/'];
    mensaje = `feat(marketing): vídeo ${v.id}, ${v.etapa.slice(2)} (workflow)`;
  }
  // archivos cambiados, nuevos o borrados dentro de esas rutas (lo ignorado por git no sale)
  const st = git(['status', '--porcelain', '--untracked-files=all', '-z', '--', ...rutas.map(r => `${M}/${r}`)]).stdout.split('\0').filter(Boolean);
  const archivos = [], fuera = [];
  const desde = a.desde && a.desde !== true ? new Date(a.desde).getTime() : null;
  if (desde !== null && Number.isNaN(desde)) throw new Error(`--desde «${a.desde}» no es una fecha`);
  for (let i = 0; i < st.length; i++) {
    const x = st[i], f = x.slice(3), origen = x[0] === 'R' || x[0] === 'C' ? st[++i] : null;   // en renombres, -z pone el origen después
    if (desde !== null) {   // solo lo tocado desde esa hora (los borrados y renombres no se pueden fechar: se quedan)
      const p = path.join(REPO, f);
      if (origen || !fs.existsSync(p) || fs.statSync(p).mtimeMs < desde) { fuera.push(f); continue; }
    }
    archivos.push(f);
    if (origen) archivos.push(origen);
  }
  if (!archivos.length) return { commit: null, mensaje: `Nada que guardar: no hay cambios${fuera.length ? ` nuevos (se quedan sin commit, de antes: ${fuera.join(', ')})` : ''}` };
  let r = git(['add', '--', ...archivos]);
  if (r.status !== 0) throw new Error(`git add: ${r.stderr}`);
  r = git(['commit', '-m', `${mensaje}\n\n${FIRMA}`, '--', ...archivos]);
  if (r.status !== 0) throw new Error(`git commit: ${r.stderr || r.stdout}`);
  const hash = git(['rev-parse', '--short', 'HEAD']).stdout.trim();
  return { commit: hash, archivos: archivos.length, mensaje: `Guardado en git: ${hash} (${archivos.length} archivo${archivos.length === 1 ? '' : 's'}). El push lo haces tú.${fuera.length ? `\nSe quedan sin commit (no son de esta investigación): ${fuera.join(', ')}` : ''}` };
});
