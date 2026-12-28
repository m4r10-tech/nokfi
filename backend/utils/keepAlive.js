/**
 * utils/keepAlive.js — una promesa que se rompe sin que nadie la espere se apunta y la app sigue.
 * Sin esto, Node cierra el proceso: un fallo en una sola petición dejaba sin servicio a todos hasta que PM2 lo levantaba.
 * Las rutas ya van con utils/safeRoute.js; esto es la red de debajo. Un error normal sin capturar sí cierra el proceso, como siempre.
 */
'use strict';

module.exports = function keepAlive(record) {
  process.on('unhandledRejection', (reason) => {
    try {
      console.error('[UNHANDLED REJECTION]', reason);
      record(reason instanceof Error ? reason : new Error(typeof reason === 'string' ? reason : 'promesa rechazada sin error'));
    } catch (e) { console.error('[UNHANDLED REJECTION] no se pudo apuntar:', e.message); }
  });
};
