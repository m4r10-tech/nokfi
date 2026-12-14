// Paso «Registrar»: apunta cómo le ha ido a un vídeo publicado y rehace publicar/REGISTRO.md (clasificación de los
// vídeos por visitas, con lo que funcionó y lo que falló). Los investigadores y el brief lo leen para aprender.
// Uso: node workflow/pasos/registrar.mjs --numero 18 --red tiktok --fecha 2026-12-20 [--visitas N] [--megusta N]
//        [--comentarios N] [--compartidos N] [--guardados N] [--retencion-b64 …] [--funciono-b64 …] [--fallo-b64 …]
// Datos en publicar/registro.json (una entrada por vídeo y red; volver a registrar la misma actualiza las cifras).
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, buscaVideo, tres, hoy, MARKETING } from './comun.mjs';

const DATOS = path.join(MARKETING, 'publicar/registro.json'), INFORME = path.join(MARKETING, 'publicar/REGISTRO.md');
const CIFRAS = ['visitas', 'megusta', 'comentarios', 'compartidos', 'guardados'];
// Cifras como las enseña TikTok: «12400», «12.400», «12,4K», «12,4 mil», «1.2M», «1,2 M». Vacío = sin dato.
function num(x) {
  if (x === undefined || x === null || x === true) return null;
  const s = String(x).trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  const m = /^(\d+(?:[.,]\d+)?)(k|mil|m|mill|millones)?$/.exec(s.replace(/^(\d{1,3}(?:[.,]\d{3})+)$/, (c) => c.replace(/[.,]/g, '')));
  if (!m) return NaN;
  const n = Number(m[1].replace(',', '.'));
  return Math.round(n * ({ k: 1e3, mil: 1e3, m: 1e6, mill: 1e6, millones: 1e6 }[m[2]] || 1));
}
const miles = (n) => (n == null ? '—' : n.toLocaleString('es-ES', { useGrouping: 'always' }));
const celda = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n+/g, ' ').trim() || '—';

paso(() => {
  const a = argumentos();
  const reg = fs.existsSync(DATOS) ? JSON.parse(fs.readFileSync(DATOS, 'utf8')) : { publicaciones: [] };
  if (a.numero) {
    const n = tres(+a.numero);
    let id = n;
    try { id = buscaVideo(n).id; } catch {}   // los de publicar/para-subir no están en videos/
    if (!id.includes('-')) { const ps = path.join(MARKETING, 'publicar/para-subir'); const f = fs.existsSync(ps) && fs.readdirSync(ps).find(x => x.startsWith(n + '-')); if (f) id = f; }
    const red = String(a.red || 'tiktok').toLowerCase(), fecha = String(a.fecha || hoy()).slice(0, 10);
    for (const k of CIFRAS) if (num(a[k]) != null && !(num(a[k]) >= 0)) throw new Error(`«${k}» tiene que ser un número (${a[k]})`);
    let e = reg.publicaciones.find(x => x.numero === n && x.red === red);
    if (!e) reg.publicaciones.push(e = { numero: n, id, red, publicado: fecha });
    Object.assign(e, { id, publicado: fecha, actualizado: hoy() });
    for (const k of CIFRAS) if (num(a[k]) != null) e[k] = num(a[k]);
    for (const k of ['retencion', 'funciono', 'fallo']) if (typeof a[k] === 'string' && a[k].trim()) e[k] = a[k].trim();
    fs.writeFileSync(DATOS, JSON.stringify(reg, null, 1) + '\n');
  }
  // ── informe ──
  const orden = [...reg.publicaciones].sort((x, y) => (y.visitas ?? -1) - (x.visitas ?? -1));
  const fila = (e, i) => `| ${i + 1} | ${e.id} | ${e.red} | ${e.publicado} | ${miles(e.visitas)} | ${miles(e.megusta)} | ${miles(e.comentarios)} | ${miles(e.compartidos)} | ${miles(e.guardados)} | ${celda(e.retencion)} | ${celda(e.funciono)} | ${celda(e.fallo)} |`;
  fs.writeFileSync(INFORME, `# Registro de lo publicado

> Lo rehace el workflow (flujo «Registrar», \`workflow/pasos/registrar.mjs\`) con los datos de \`registro.json\`: no se
> edita a mano. Ordenado por visitas. Los briefs lo leen para repetir lo que funciona y no repetir lo que falla.

| # | Vídeo | Red | Publicado | Visitas | Me gusta | Coment. | Compart. | Guardados | Retención | Qué funcionó | Qué falló |
|---|---|---|---|---|---|---|---|---|---|---|---|
${orden.map(fila).join('\n')}
`);
  const top = orden.slice(0, 5).map((e, i) => `${i + 1}. ${e.id} (${e.red}): ${miles(e.visitas)} visitas`).join('\n');
  return { publicaciones: orden.length, mensaje: a.numero ? `Apuntado. Los 5 mejores:\n${top}` : `Informe rehecho (${orden.length} publicaciones)` };
});
