// Paso «Buscar»: encuentra un vídeo por su número y dice en qué etapa está y qué tiene hecho (para «Seguir un vídeo»).
// Uso: node workflow/pasos/buscar.mjs <número> [--desde brief|escena|borrador|final]
// Devuelve { numero, id, etapa, carpeta, tiene: { entrada, plan, guion, escena, borrador } } y lo último que contó Claude.
// Un vídeo aprobado no se toca (tiene que salir idéntico): con él solo vale «--desde brief», que no cambia nada.
import fs from 'node:fs';
import path from 'node:path';
import { argumentos, paso, buscaVideo, clave, rel, aHtml, ultimoResumen } from './comun.mjs';

paso(() => {
  const a = argumentos(), [cual] = a._;
  if (!cual) throw new Error('falta el número del vídeo');
  const v = buscaVideo(cual);
  if (v.etapa === '4-aprobados' && a.desde && clave(a.desde) !== 'brief') {
    throw new Error(`${v.id} ya está aprobado (videos/4-aprobados): el workflow no lo vuelve a montar, para que salga idéntico. Si de verdad hay que rehacerlo, cuéntamelo en el chat.`);
  }
  const hay = (f) => fs.existsSync(path.join(v.carpeta, f));
  const tiene = { entrada: hay('entrada.md'), plan: hay('plan.md'), guion: hay('guion.json'), escena: hay('escena.html'), borrador: hay('entrega/video.mp4') };
  const nombres = { entrada: 'entrada.md', plan: 'plan.md (brief)', guion: 'guion.json', escena: 'escena.html', borrador: 'entrega/video.mp4' };
  const ultimo = ultimoResumen(v.carpeta);
  const html = `<b>${v.id}</b> está en <code>marketing/${rel(v.carpeta)}</code>
Tiene: ${Object.entries(tiene).map(([k, si]) => `${si ? '✓' : '✗'} ${nombres[k]}`).join(' · ')}${ultimo ? `\n\n<b>Lo último que ha contado Claude («${ultimo.encargo}»):</b>\n${aHtml(ultimo.resumen)}` : ''}`;
  return { numero: v.numero, id: v.id, etapa: v.etapa, carpeta: rel(v.carpeta), tiene, mensaje: `${v.id} está en ${v.etapa}`, html };
});
