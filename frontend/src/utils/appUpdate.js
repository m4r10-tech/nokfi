/** Pone en marcha la versión nueva que espera y recarga. Lo usan el aviso «Hay una versión nueva» y la página «no encontrada». */
export async function activateWaitingAndReload() {
  let reloaded = false;
  const reload = () => { if (!reloaded) { reloaded = true; window.location.reload(); } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.waiting) {
      navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      // S22: si el viejo sigue con algo a medias, no suelta el control. Se quita del medio y la recarga trae
      // la versión nueva del servidor. Antes volvía la vieja, y la nueva recargaba sola minutos después.
      setTimeout(async () => { if (!reloaded) await reg.unregister().catch(() => {}); reload(); }, 4000);
      return;
    }
  } catch { /* sin SW: recarga normal */ }
  reload();
}

const TRIED = 'nokfi_404_update';

/**
 * S23: un enlace a una página recién estrenada (el del permiso de una IA, en un email) daba «Página no encontrada» a quien
 * tenía guardada la versión anterior de la app. Si hay una nueva, se pone y se recarga. Una vez por dirección.
 */
export async function updateIfStale(stillHere) {
  try {
    const here = window.location.href;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg?.active || sessionStorage.getItem(TRIED) === here) return;
    if (!reg.waiting) await reg.update();
    const next = reg.waiting || reg.installing;
    if (!next) return;
    if (next.state === 'installing') await new Promise(r => next.addEventListener('statechange', r, { once: true }));
    if (!reg.waiting || !stillHere()) return;
    sessionStorage.setItem(TRIED, here);
    await activateWaitingAndReload();
  } catch { /* sin conexión o sin SW: se queda la página */ }
}
