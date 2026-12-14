// Paso «Mover»: pasa el vídeo a otra etapa (1-ideas → 2-preparados → 3-montados → 4-aprobados).
// Uso: node workflow/pasos/mover.mjs <número> <etapa>      (etapa: 1-ideas, 2-preparados, 3-montados o 4-aprobados)
// Mueve la carpeta entera (también lo que no va a git: entrega/, pruebas/, voz/, referencia/). El commit lo hace «guardar».
import { argumentos, paso, buscaVideo, pasaA, ETAPAS, rel } from './comun.mjs';

paso(() => {
  const [clave, etapa] = argumentos()._;
  if (!ETAPAS.includes(etapa)) throw new Error(`etapa «${etapa}»: tiene que ser ${ETAPAS.join(', ')}`);
  const v = buscaVideo(clave);
  if (v.etapa === etapa) return { id: v.id, carpeta: rel(v.carpeta), mensaje: `${v.id} ya estaba en ${etapa}: marketing/${rel(v.carpeta)}` };
  const n = pasaA(v, etapa);
  return { id: v.id, carpeta: rel(n.carpeta), de: v.etapa, a: etapa, mensaje: `${v.id} pasa de ${v.etapa} a ${etapa}: marketing/${rel(n.carpeta)}` };
});
