// Paso «Mover»: pasa el vídeo a otra etapa (1-ideas → 2-preparados → 3-montados → 4-aprobados).
// Uso: node workflow/pasos/mover.mjs <número> <etapa> [--abrir]      (etapa: 1-ideas, 2-preparados, 3-montados o 4-aprobados)
//   --abrir: ya en su sitio, abre entrega/video.mp4 en el reproductor y avisa en el escritorio (la versión final, al pasar
//   a 3-montados: abierta antes de moverla, el reproductor se quedaría con una ruta que ya no existe).
// Mueve la carpeta entera (también lo que no va a git: entrega/, pruebas/, voz/, referencia/). El commit lo hace «guardar».
import path from 'node:path';
import { argumentos, paso, buscaVideo, pasaA, ETAPAS, avisa, abre, rel } from './comun.mjs';

paso(() => {
  const a = argumentos(), [clave, etapa] = a._;
  if (!ETAPAS.includes(etapa)) throw new Error(`etapa «${etapa}»: tiene que ser ${ETAPAS.join(', ')}`);
  const v = buscaVideo(clave);
  const n = pasaA(v, etapa);
  if (a.abrir) { abre(path.join(n.carpeta, 'entrega/video.mp4')); avisa(`Vídeo ${n.numero}: final listo`, 'Revísalo y contesta en el formulario'); }
  if (v.etapa === etapa) return { id: v.id, carpeta: rel(v.carpeta), mensaje: `${v.id} ya estaba en ${etapa}: marketing/${rel(v.carpeta)}` };
  return { id: v.id, carpeta: rel(n.carpeta), de: v.etapa, a: etapa, mensaje: `${v.id} pasa de ${v.etapa} a ${etapa}: marketing/${rel(n.carpeta)}` };
});
