/**
 * deploy/vigilante/worker.js — avisa por email si Nokfi se cae. Es un Worker de Cloudflare con un cron cada 5 minutos: vive fuera
 * del VPS, así que avisa también cuando el VPS entero está apagado (docs/deploy.md §11).
 *
 *   - Dos fallos seguidos de /api/health → email. Si sigue caído, otro cada 6 horas. Al volver, otro.
 *   - Cada día a las 06:00 UTC: si en las últimas 26 h no ha llegado ninguna copia de la base de datos a R2 → email.
 *   - 5 días antes del día de pago del VPS, y otra vez la víspera → email.
 *
 * Enlaces (se ponen en Cloudflare; aquí no hay direcciones ni secretos): EMAIL (send_email), ESTADO (KV) y COPIAS (el bucket R2;
 * solo se lista). Variables: URL_SALUD, DE, PARA, DIA_PAGO.
 */

const REPEAT_MS = 6 * 60 * 60 * 1000;
const COPY_MAX_MS = 26 * 60 * 60 * 1000;
const time = (ms) => new Date(ms).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });

/** null si responde bien; si no, por qué. */
export async function check(url, fetcher = fetch) {
  try {
    const r = await fetcher(url, { signal: AbortSignal.timeout(15000), redirect: 'manual', headers: { 'cache-control': 'no-cache', 'user-agent': 'nokfi-vigilante' } });
    if (r.status !== 200) return `responde con un error ${r.status}`;
    return (await r.json()).status === 'ok' ? null : 'responde, pero dice que no está bien';
  } catch (e) { return e?.name === 'TimeoutError' ? 'no contesta en 15 segundos' : 'no se puede conectar'; }
}

/** Qué cambia con esta comprobación. → { state, mail? }; `state` es el mismo objeto si no hay nada que guardar. */
export function next(state, problem, now) {
  if (!problem) {
    if (!state.fails) return { state };
    return { state: { fails: 0 }, ...(state.mailed ? { mail: { subject: '✓ Nokfi ha vuelto', text: `Nokfi responde otra vez desde el ${time(now)}. Llevaba sin responder desde el ${time(state.since)}.` } } : {}) };
  }
  const s = { ...state, fails: Math.min((state.fails || 0) + 1, 2), since: state.since || now };
  if (s.fails < 2) return { state: s };
  if (s.mailed && now - s.mailed < REPEAT_MS) return { state };
  const text = `Nokfi ${problem}. Falla desde el ${time(s.since)}.\n\nMira primero si el servidor está encendido y pagado en el panel del proveedor.`;
  return { state: { ...s, mailed: now }, mail: { subject: s.mailed ? '⚠ Nokfi sigue caído' : '⚠ Nokfi no responde', text } };
}

/** Días que faltan para el próximo pago, contando por el calendario de España. */
export function daysToPay(now, payDay) {
  const [y, m, d] = new Date(now).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).split('-').map(Number);
  const due = Date.UTC(y, d > payDay ? m : m - 1, payDay);
  return Math.round((due - Date.UTC(y, m - 1, d)) / 86400000);
}

/** null si hay una copia reciente; si no, el texto del aviso. */
export async function copyProblem(bucket, now) {
  let last = 0, cursor;
  do {
    const page = await bucket.list({ prefix: 'db/', cursor });
    for (const o of page.objects) last = Math.max(last, new Date(o.uploaded).getTime());
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  if (now - last <= COPY_MAX_MS) return null;
  return last ? `La última copia de la base de datos que llegó a Cloudflare es del ${time(last)}.` : 'No hay ninguna copia de la base de datos en Cloudflare.';
}

export async function run(env, now, fetcher) {
  const send = (m) => env.EMAIL.send({ from: { email: env.DE, name: 'Vigilante de Nokfi' }, to: env.PARA, subject: m.subject, text: m.text });
  const jobs = [async () => {
    const before = (await env.ESTADO.get('estado', 'json')) || { fails: 0 };
    const { state, mail } = next(before, await check(env.URL_SALUD, fetcher), now);
    if (mail) await send(mail); // si no sale, no se guarda como enviado y se repite a los 5 minutos
    if (state !== before) await env.ESTADO.put('estado', JSON.stringify(state));
  }];
  const at = new Date(now);
  if (at.getUTCHours() === 6 && at.getUTCMinutes() < 5) {
    jobs.push(async () => { const text = await copyProblem(env.COPIAS, now); if (text) await send({ subject: '⚠ Nokfi: falta la copia de esta noche', text }); });
    const days = daysToPay(now, Number(env.DIA_PAGO));
    if (days === 5 || days === 1) jobs.push(() => send({ subject: `Nokfi: el servidor se paga ${days === 1 ? 'mañana' : 'en 5 días'}`, text: `El día ${env.DIA_PAGO} vence el pago del servidor. Si no se paga, Nokfi se para entero.` }));
  }
  const done = await Promise.allSettled(jobs.map(j => j())); // que falle uno no quita los demás
  const errors = done.filter(d => d.status === 'rejected').map(d => d.reason);
  if (errors.length) throw errors[0]; // queda en el registro del Worker
}

export default { async scheduled(event, env) { await run(env, event.scheduledTime); } };
