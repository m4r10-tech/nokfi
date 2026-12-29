/**
 * services/invoicing/deals.js — S22: presupuestos que se aceptan, y se negocian, con un enlace.
 *   Dueño    ownerView, save, preview, link, cancel, deposit, delivered (con sesión, routes/invoicing.js)
 *   Cliente  view, ask, propose, accept, decline, withdraw, pdf (con el enlace, routes/deals.js)
 *   Resto    guard y release (qué pasa al tocar un presupuesto con enlace), depositTaken, approvals, recipe
 * Lo que se acepta es un contrato: se guarda firmado, con los textos que vio el cliente.
 * Todo acepta `now` para poder probarlo. «Hoy» es el día de España.
 */
'use strict';

const DB = require('../../db/quote-deals');
const P = require('../../db/billing-plans');
const D = require('../../db/invoicing');
const A = require('../../db/agents');
const M = require('./model');
const N = require('./negotiate');
const S = require('./index');
const X = require('./dealTexts');
const Sec = require('../agents/secret');
const { getDB, getLicenseById, getCompanyProfile, audit } = require('../../db/database');
const { sanitizeFreeText } = require('../../utils/sanitize');
const Mail = require('../../utils/dealEmails');
const Ev = require('../events'); // S23

/** S23: aviso de lo que hace el cliente con su enlace. `more` elige qué se cuenta, con el presupuesto como ha quedado. */
function notice(license_id, type, quote_id, more) {
  try {
    const q = P.getQuote(license_id, quote_id);
    if (q) require('./quotes').emit(license_id, type, q, more(q));
  } catch (e) { console.error('[QUOTE_DEAL] aviso:', e.message); } // no tumba lo que ha hecho el cliente
}

const { r2, addDays, todayMadrid } = M;
const VALID_DAYS = 30, KEEP_MONTHS = 12, WITHDRAW_DAYS = 14, REFUND_DAYS = 14, MAX_PROPOSALS = 2, PROPOSAL_DAYS = 7, MAIL_RETRY_DAYS = 30;
const RECIPE = 'quote_deal';

const MSG = {
  quote_accepted: 'Tu cliente ya lo aceptó. Haz otro nuevo.', quote_withdrawn: 'Tu cliente se echó atrás. Haz otro nuevo.', quote_cancelled: 'Este acuerdo ya no está en vigor. Haz un presupuesto nuevo.',
  quote_invoiced: 'Este presupuesto ya es una factura.', quote_answered: 'Este presupuesto ya tiene respuesta. Quítala antes de crear el enlace.', quote_expired: 'El presupuesto ha caducado. Cambia hasta cuándo vale.',
  deal_open: 'Ya hay un enlace en marcha. Anúlalo antes de cambiar las normas.', no_deal: 'Este presupuesto no tiene un enlace abierto.', iban_required: 'Para pedir una señal hace falta tu IBAN en los datos de facturación.',
  phone_required: 'Para un cliente particular hace falta tu teléfono en los datos de facturación.', no_deposit: 'No hay ninguna señal pendiente.', deposit_done: 'La señal ya está apuntada.', too_many: 'Has creado demasiados enlaces para este presupuesto.',
  deal_changed: 'El presupuesto ha cambiado. Revisa cómo está ahora.', deal_closed: 'Este presupuesto ya tiene respuesta.', not_available: 'Eso ya no se puede hacer.'
};
const fail = (status, error, extra = {}) => ({ status, body: { error, message: MSG[error] || 'Dato no válido.', ...extra } });
const bad = (field, extra = {}) => ({ status: 400, body: { error: 'invalid_input', field, ...extra } });
const ok = (body, status = 200) => ({ status, body });
const notFound = { status: 404, body: { error: 'not_found', message: 'No existe ese presupuesto.' } };
/** Enlace mal copiado, caducado, anulado o de nadie: siempre lo mismo. */
const badLink = { status: 404, body: { error: 'deal_link_invalid', message: 'Este enlace ya no sirve.' } };

/* ── Fechas ── */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const real = (v) => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const madridDay = (sql) => todayMadrid(new Date(`${sql.replace(' ', 'T')}Z`));
/** Último segundo de ese día en España, en UTC. */
function endOfDay(iso) {
  const next = addDays(iso, 1);
  const t = [2, 1, 0].map(h => Date.parse(`${next}T00:00:00Z`) - h * 3600000).find(x => todayMadrid(new Date(x)) === next);
  return DB.sql(new Date(t - 1000));
}
const FIXED_HOLIDAYS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
/** Un plazo que acaba en sábado, domingo o festivo nacional fijo sigue hasta el primer día hábil (Reglamento 1182/71, art. 3.4). */
function nextWorkday(iso) {
  let d = iso;
  while ([0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()) || FIXED_HOLIDAYS.includes(d.slice(5))) d = addDays(d, 1);
  return d;
}

/* ── Cálculo ── */
const docOf = (snap) => ({ body: snap.body, ctx: { issuer: snap.issuer, customer: snap.customer, issuerIban: snap.iban, defaultLang: snap.lang } });
const normalOf = (settings) => ({ off: 0, deposit: settings.deposit?.pct || 0, days: settings.deposit?.days || 0 });
const priced = (snap, o) => N.option(docOf(snap), o, X.depositLabel(snap.lang, o.deposit, snap.number));
/** La opción normal y las que ya ha visto el cliente, en orden: su sitio en la lista es su número. */
const optionsOf = (deal) => [normalOf(deal.settings), ...deal.state.shown].map(o => priced(deal.snapshot, o));

function snapshotOf(license, q) {
  const profile = D.getBillingProfile(license.id);
  const iban = q.body.payment_method === 'transfer' && q.body.iban ? q.body.iban : profile.iban;
  return { number: q.number, issue_date: q.issue_date, valid_until: q.valid_until, customer: q.customer, body: q.body, lang: X.langOf(q.body.lang), iban: iban || '',
    issuer: { ...D.issuerFromProfile(profile), email: profile.email || license.email } };
}

/* ── Normas del dueño ── */
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const pctOk = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.01 && v <= 99 && Math.abs(r2(v) - v) < 1e-9;

/** Valida lo que rellena el dueño. → { settings } o { out } con el error. */
function cleanSettings(raw, snap, today) {
  if (!['business', 'consumer'].includes(raw.customer_type)) return { out: bad('customer_type') };
  const s = { customer_type: raw.customer_type, deposit: null, negotiate: false, min_base: null, steps: [], consumer: null };
  if (raw.deposit !== undefined && raw.deposit !== null) {
    if (!isObj(raw.deposit) || !int(raw.deposit.pct, 1, 100) || !int(raw.deposit.days, 0, 60)) return { out: bad('deposit') };
    s.deposit = { pct: raw.deposit.pct, days: raw.deposit.days };
  }
  if (raw.negotiate !== undefined && typeof raw.negotiate !== 'boolean') return { out: bad('negotiate') };
  const normal = priced(snap, normalOf(s));
  if (!normal) return { out: bad(s.deposit ? 'deposit' : 'lines') };
  if (raw.negotiate) {
    if (typeof raw.min_base !== 'number' || !Number.isFinite(raw.min_base) || raw.min_base <= 0 || raw.min_base > normal.base) return { out: bad('min_base') };
    if (!Array.isArray(raw.steps) || raw.steps.length < 1 || raw.steps.length > 3) return { out: bad('steps') };
    s.negotiate = true; s.min_base = r2(raw.min_base);
    for (const [index, st] of raw.steps.entries()) {
      if (!isObj(st) || !pctOk(st.off)) return { out: bad('steps', { index, reason: 'off' }) };
      if (!int(st.deposit, 1, 100) || st.deposit <= (s.deposit?.pct || 0)) return { out: bad('steps', { index, reason: 'deposit' }) };
      if (!int(st.days, 0, 60)) return { out: bad('steps', { index, reason: 'days' }) };
      if (s.steps.some(x => x.off === st.off)) return { out: bad('steps', { index, reason: 'repeated' }) };
      const step = { off: r2(st.off), deposit: st.deposit, days: st.days }, o = priced(snap, step);
      if (!o) return { out: bad('steps', { index, reason: 'off' }) };
      if (o.base < s.min_base) return { out: bad('steps', { index, reason: 'below_min' }) };
      s.steps.push(step);
    }
    s.steps.sort((a, b) => a.off - b.off);
  }
  if (s.customer_type === 'consumer') {
    const c = isObj(raw.consumer) ? raw.consumer : {};
    if (!['service', 'product'].includes(c.kind)) return { out: bad('consumer.kind') };
    if (!real(c.by_date) || c.by_date < today || c.by_date > addDays(today, 1100)) return { out: bad('consumer.by_date') };
    // A medida solo cabe en un producto (103.c) y la reparación urgente en un servicio (103.h).
    if (!['yes', c.kind === 'product' ? 'custom' : 'urgent'].includes(c.right)) return { out: bad('consumer.right') };
    const back = c.kind === 'product' && c.right === 'yes';
    if (back && !['seller', 'buyer'].includes(c.return_cost)) return { out: bad('consumer.return_cost') };
    s.consumer = { kind: c.kind, by_date: c.by_date, right: c.right, ...(back ? { return_cost: c.return_cost } : {}) };
  }
  if ((s.deposit || s.negotiate) && !snap.iban) return { out: fail(409, 'iban_required') };
  if (s.consumer && !snap.issuer.phone) return { out: fail(409, 'phone_required') };
  return { settings: s };
}

/** Por qué un presupuesto no puede tener enlace ahora, o null. */
function blocked(q, deal, today) {
  if (q.status === 'invoiced') return fail(409, 'quote_invoiced');
  const g = guard(deal);
  if (g) return g;
  if (q.status !== 'open') return fail(409, 'quote_answered');
  return q.valid_until && q.valid_until < today ? fail(409, 'quote_expired') : null;
}

/** S23: `dry`, solo comprobar → { status: 200, deposit } con lo que se pediría de señal. */
function save({ license, id, body = {}, ip = null, now = new Date(), dry = false }) {
  const today = todayMadrid(now);
  return getDB().transaction(() => {
    const q = P.getQuote(license.id, id);
    if (!q) return notFound;
    const cur = DB.latest(license.id, id);
    if (cur?.status === 'open' && cur.valid_until >= today) return fail(409, 'deal_open');
    const no = blocked(q, cur, today);
    if (no) return no;
    const snap = snapshotOf(license, q);
    if (M.issuerMissing(snap.issuer).length) return { status: 422, body: { error: 'issuer_incomplete', message: S.MESSAGES.issuer_incomplete, fields: M.issuerMissing(snap.issuer) } };
    const c = cleanSettings(body, snap, today);
    if (c.out) return c.out;
    if (dry) return { status: 200, deposit: priced(snap, normalOf(c.settings)).deposit?.amount ?? null };
    if (cur?.status === 'open') DB.move(license.id, cur.id, 'open', 'void', {}, now); // caducado: deja sitio al nuevo
    const deal = DB.create(license.id, id, { valid_until: q.valid_until || addDays(today, VALID_DAYS), settings: c.settings, snapshot: snap }, now);
    audit('QUOTE_DEAL_CREATED', { license_id: license.id, ip, detail: `presupuesto=${id} id=${deal.id}` });
    return ok(ownerView({ license, id, now }).body, 201);
  })();
}

/** Lo que saldría con cada cambio, sin guardar nada. Lo que aún está a medias sale como null. */
function preview({ license, id, body = {} }) {
  const q = P.getQuote(license.id, id);
  if (!q) return notFound;
  const snap = snapshotOf(license, q), dep = isObj(body.deposit) && int(body.deposit.pct, 1, 100) ? body.deposit.pct : 0;
  const row = (o) => { const x = priced(snap, o); return x && { base: x.base, total: x.total, deposit: x.deposit?.amount ?? 0, rest: x.rest, below_min: typeof body.min_base === 'number' && x.base < body.min_base }; };
  const steps = Array.isArray(body.steps) ? body.steps.slice(0, 3) : [];
  return ok({ normal: row({ off: 0, deposit: dep }), steps: steps.map(s => (isObj(s) && pctOk(s.off) && int(s.deposit, 1, 100) ? row({ off: s.off, deposit: s.deposit }) : null)) });
}

const openDeal = (license, id, today) => { const d = DB.latest(license.id, id); return d?.status === 'open' && d.valid_until >= today ? d : null; };
function link({ license, id, now = new Date() }) {
  if (!P.getQuote(license.id, id)) return notFound;
  const deal = openDeal(license, id, todayMadrid(now));
  if (!deal) return fail(409, 'no_deal');
  const token = DB.createLink(license.id, deal.id, now);
  return token ? ok({ url: Mail.dealUrl(token), token }, 201) : fail(409, 'too_many');
}
function cancel({ license, id, ip = null, now = new Date() }) {
  if (!P.getQuote(license.id, id)) return notFound;
  const deal = DB.latest(license.id, id), g = guard(deal);
  if (g) return g;
  if (deal?.status !== 'open' || !DB.move(license.id, deal.id, 'open', 'void', {}, now)) return fail(409, 'no_deal');
  audit('QUOTE_DEAL_VOID', { license_id: license.id, ip, detail: `presupuesto=${id}` });
  return ownerView({ license, id, now });
}

/* ── Qué pasa al tocar un presupuesto que tiene enlace (services/invoicing/quotes.js) ── */
/** Una vez aceptado no se cambia, se borra ni se reabre. → el error, o null si se puede. */
function guard(deal) {
  if (deal?.status === 'accepted') return fail(409, 'quote_accepted');
  if (deal?.status === 'withdrawn') return fail(409, 'quote_withdrawn');
  if (deal?.status === 'cancelled') return fail(409, 'quote_cancelled');
  return null;
}
const guardQuote = (license_id, quote_id) => guard(DB.latest(license_id, quote_id));
/** El dueño cambia, factura o marca un presupuesto con el enlace abierto: el enlace deja de valer. */
function release(license_id, quote_id, now = new Date()) {
  const deal = DB.latest(license_id, quote_id);
  if (deal?.status === 'open') DB.move(license_id, deal.id, 'open', 'void', {}, now);
}
/** Marcarlo a mano. → error, 'same' (no hay nada que cambiar) o null (sigue como siempre). */
function onStatus(license_id, quote_id, status, now = new Date()) {
  const deal = DB.latest(license_id, quote_id);
  if (deal?.status === 'accepted' && status === 'accepted') return 'same';
  if (deal?.status === 'open' && P.getQuote(license_id, quote_id).status === status) return 'same';
  if (deal?.status === 'accepted' && status === 'rejected') { // se echaron atrás los dos
    DB.move(license_id, deal.id, 'accepted', 'cancelled', {}, now); DB.addEvent(license_id, deal.id, 'cancelled', {}, now); syncEngine(license_id);
    return null;
  }
  const g = guard(deal);
  if (g) return status === 'rejected' ? 'same' : g;
  release(license_id, quote_id, now);
  return null;
}

/* ── Señal ── */
const liveInvoice = (license_id, id) => { const i = id ? D.getInvoice(license_id, id) : null; return i?.status === 'issued' ? i : null; };
const depositPending = (license_id, deal) => deal.status === 'accepted' && !!deal.deposit && !liveInvoice(license_id, deal.deposit.invoice_id) && P.getQuote(license_id, deal.quote_id)?.status === 'accepted';
/** Lo ya facturado como señal, por tipo de IVA (con sus rectificativas), o null si no hay o está anulado. */
function depositTaken(license_id, quote_id) {
  const deal = DB.latest(license_id, quote_id), inv = liveInvoice(license_id, deal?.deposit?.invoice_id);
  if (!inv) return null;
  const by = new Map();
  for (const i of [inv, ...inv.rectified_by.map(r => D.getInvoice(license_id, r.id))]) for (const g of i.taxes) by.set(g.vat_rate, r2((by.get(g.vat_rate) || 0) + g.base));
  const groups = [...by].map(([vat_rate, base]) => ({ vat_rate, base })).filter(g => g.base);
  return groups.length ? { number: inv.number, groups, lines: N.deductLines(groups, X.deductLabel(deal.snapshot.lang, inv.number)) } : null;
}

/** «Ha llegado»: aquí nace el IVA, así que aquí se emite su factura y queda cobrada. Todo o nada. S23: `dry`, solo comprobar (como issue). */
function deposit({ license, id, body = {}, ip = null, now = new Date(), dry = false }) {
  const today = todayMadrid(now);
  const q0 = P.getQuote(license.id, id);
  if (!q0) return notFound;
  if (!real(body.date) || body.date > today) return bad('date');
  try {
    return Ev.together(() => getDB().transaction(() => {
      const q = P.getQuote(license.id, id), deal = DB.latest(license.id, id);
      if (q.status === 'invoiced') return fail(409, deal?.deposit?.invoice_id ? 'deposit_done' : 'quote_invoiced');
      if (deal?.status !== 'accepted' || !deal.deposit) return guard(deal?.status === 'accepted' ? null : deal) || fail(409, 'no_deposit');
      if (liveInvoice(license.id, deal.deposit.invoice_id)) return fail(409, 'deposit_done');
      if (body.date < madridDay(deal.accepted_at)) return bad('date');
      const dep = deal.deposit, dates = { due_date: today, ...(body.date !== today ? { operation_date: body.date } : {}) };
      let out;
      if (dep.pct === 100) out = require('./quotes').toInvoice({ license, id, ip, extra: dates, now, dry });
      else {
        const who = q.customer_id && D.getCustomer(license.id, q.customer_id) ? { customer_id: q.customer_id } : { customer: q.customer, save_customer: false };
        out = S.issue({ license, source: 'quote', ip, dry, unconfirmed: D.emailUnconfirmed('quote', license.id, id), body: { ...who, ...dates, lines: dep.lines, irpf_rate: q.body.irpf_rate, exemption: q.body.exemption, equivalence_surcharge: q.body.equivalence_surcharge, payment_method: 'transfer', iban: dep.iban || undefined, lang: deal.snapshot.lang } });
      }
      if (out.status !== 201) return out;
      // El libro no admite un cobro anterior a la factura: el día real va en la factura (fecha de la operación).
      const paid = S.setStatus({ license, id: out.body.id, body: { status: 'paid', date: today }, ip });
      if (paid.status !== 200) throw new Error(`cobro de la señal: ${paid.body.error}`);
      DB.saveDeposit(license.id, deal.id, { ...dep, invoice_id: out.body.id, invoice_number: out.body.number, paid_on: body.date }, now);
      DB.addEvent(license.id, deal.id, 'deposit', { amount: out.body.total, date: body.date, number: out.body.number }, now);
      syncEngine(license.id);
      notice(license.id, 'quote.deposit_paid', id, () => ({ amount: out.body.total, invoice_id: out.body.id, invoice_number: out.body.number }));
      audit('QUOTE_DEPOSIT', { license_id: license.id, ip, detail: `presupuesto=${id} factura=${out.body.id}` });
      return ok({ ...ownerView({ license, id, now }).body, invoice: { id: out.body.id, number: out.body.number, total: out.body.total } }, 201);
    })());
  } catch (e) { console.error('[QUOTE_DEAL]', e.message); return { status: 500, body: { error: 'internal_error' } }; }
}

/** El día que se entregó el producto: desde ahí cuentan los 14 días del cliente. */
function delivered({ license, id, body = {}, now = new Date() }) {
  if (!P.getQuote(license.id, id)) return notFound;
  const deal = DB.latest(license.id, id), c = deal?.settings.consumer;
  if (deal?.status !== 'accepted' || c?.kind !== 'product' || c.right !== 'yes') return fail(409, 'not_available');
  if (!real(body.date) || body.date > todayMadrid(now) || body.date < madridDay(deal.accepted_at)) return bad('date');
  DB.saveDelivered(license.id, deal.id, body.date, now);
  DB.addEvent(license.id, deal.id, 'delivered', { date: body.date }, now);
  return ownerView({ license, id, now });
}

/* ── Desistimiento ── */
/** { until, open } si es un particular con derecho a desistir y ya aceptó; until = null si el producto está sin entregar. */
function withdrawalOf(deal, today) {
  const c = deal.settings.consumer;
  if (c?.right !== 'yes' || !deal.accepted_at) return null;
  const from = c.kind === 'product' ? deal.delivered_on : madridDay(deal.accepted_at);
  const until = from ? nextWorkday(addDays(from, WITHDRAW_DAYS)) : null;
  return { until, open: deal.status === 'accepted' && (!until || today <= until) };
}

/* ── Lo que ve el dueño ── */
const optionView = (o, deal_o) => o && { off: o.off, base: o.base, total: o.total, deposit: o.deposit ? { pct: o.deposit.pct, days: o.deposit.days, amount: o.deposit.amount } : null, ...(deal_o?.by ? { by: deal_o.by } : {}) };
function ownerView({ license, id, now = new Date() }) {
  const q = P.getQuote(license.id, id);
  if (!q) return notFound;
  const today = todayMadrid(now), deal = DB.latest(license.id, id), profile = D.getBillingProfile(license.id);
  const ready = { iban: !!snapshotOf(license, q).iban, phone: !!profile.phone };
  if (!deal) return ok({ deal: null, ready });
  const inv = liveInvoice(license.id, deal.deposit?.invoice_id), w = withdrawalOf(deal, today), a = deal.accepted, opts = optionsOf(deal);
  const unsent = DB.unsentMails(license.id).filter(m => m.deal_id === deal.id && !m.kind.endsWith('_owner'));
  // Lo que dirá la factura final: las mismas líneas que pone quotes.toInvoice, con la señal ya restada.
  const taken = inv && q.status === 'accepted' ? depositTaken(license.id, id) : null, left = taken ? N.build({ ...docOf(deal.snapshot), body: q.body }, 0, [...q.body.lines, ...taken.lines])?.total ?? null : null;
  return ok({ ready, deal: {
    status: deal.status === 'open' && deal.valid_until < today ? 'expired' : deal.status, valid_until: deal.valid_until, created_at: deal.created_at, first_viewed_at: deal.first_viewed_at,
    settings: deal.settings, options: opts.map((o, i) => optionView(o, deal.state.shown[i - 1])), rounds: deal.state.rounds, events: DB.listEvents(license.id, deal.id),
    accepted: a && { at: a.at, name: a.name, email: a.email, total: a.total, base: a.base, start_early: a.start_early, verified: Sec.verify(a, deal.signature) },
    deposit: deal.deposit && { pct: deal.deposit.pct, amount: deal.deposit.amount, due: deal.deposit.due, state: inv ? 'paid' : depositPending(license.id, deal) ? 'pending' : 'closed', paid_on: inv ? deal.deposit.paid_on : null, left, invoice_id: inv?.id || null, invoice_number: inv?.number || null, cancelled_number: !inv && deal.deposit.invoice_number ? deal.deposit.invoice_number : null },
    withdrawal: w && { ...w, start_from: deal.settings.consumer.kind === 'service' && !a.start_early && deal.status === 'accepted' ? addDays(w.until, 1) : null },
    delivered_on: deal.delivered_on, withdrawn: deal.withdrawn && { at: deal.withdrawn.at, name: deal.withdrawn.name, email: deal.withdrawn.email, refund_by: deal.withdrawn.refund_by, can_charge: !!a.start_early },
    unsent: unsent.map(m => ({ kind: m.kind, to: m.to_email, at: m.created_at }))
  } });
}

/**
 * S23: lo que puede saber una IA del enlace. Una IA cuenta lo que lee, así que aquí se elige campo a campo: nunca las normas
 * del dueño (su mínimo, los descuentos preparados) ni que las hay. null si no hay enlace o el dueño lo anuló.
 */
function agentView({ license, id, now = new Date() }) {
  const d = ownerView({ license, id, now }).body.deal;
  if (!d || d.status === 'void') return null;
  const deal = DB.latest(license.id, id), dep = d.deposit, w = d.withdrawal, asks = d.events.filter(e => e.kind === 'ask').map(e => ({ type: 'price_request', total: e.data.ask, at: e.at }));
  const waiting = d.options[0]?.deposit;
  return {
    status: d.status, valid_until: d.valid_until, viewed_at: d.first_viewed_at,
    customer_requests: [...asks, ...DB.listProposals(license.id, deal.id).map(p => ({ type: 'proposal', total: p.total, name: p.name, message: p.message || null, status: p.status === 'pending' && gone(p, now) ? 'gone' : p.status, at: p.created_at }))].sort((a, b) => a.at.localeCompare(b.at)),
    accepted: d.accepted ? { at: d.accepted.at, name: d.accepted.name, email: d.accepted.email, total: d.accepted.total } : null,
    deposit: dep ? { amount: dep.amount, due: dep.due, state: dep.state, paid_on: dep.paid_on, left: dep.left, invoice_id: dep.invoice_id, invoice_number: dep.invoice_number }
      : waiting && ['open', 'expired'].includes(d.status) ? { amount: waiting.amount, due: null, state: 'requested', paid_on: null, left: null, invoice_id: null, invoice_number: null } : null,
    withdrawal: d.withdrawn ? { withdrawn_at: d.withdrawn.at, name: d.withdrawn.name, refund_by: d.withdrawn.refund_by, until: null, open: false } : w ? { withdrawn_at: null, name: null, refund_by: null, until: w.until, open: w.open } : null
  };
}

/* ── El cliente, con el enlace ── */
/** Acuerdo del enlace si aún se puede ver, o null. Uno aceptado se ve aunque la cuenta se cierre: el derecho a desistir es contra la empresa. */
function byToken(token, now) {
  const deal = DB.resolveLink(token), license = deal && getLicenseById(deal.license_id), today = todayMadrid(now);
  if (!license || deal.status === 'void') return null;
  if (['open', 'declined'].includes(deal.status)) return license.status === 'active' && deal.valid_until >= today ? { deal, license, today, now } : null;
  const from = deal.withdrawn?.at ? todayMadrid(new Date(deal.withdrawn.at)) : madridDay(deal.accepted_at);
  const last = require('./recurring').addMonths(from, KEEP_MONTHS, Number(from.slice(8, 10)));
  return today <= last || withdrawalOf(deal, today)?.open ? { deal, license, today, now } : null;
}
const customerNow = (deal) => { const q = P.getQuote(deal.license_id, deal.quote_id); return { q, card: q?.customer_id ? D.getCustomer(deal.license_id, q.customer_id) : null }; };
/** La factura va a necesitar NIF y no lo tenemos. */
const needsTaxId = (deal, total) => { const { card } = customerNow(deal); return total > M.SIMPLIFIED_MAX && !(card || deal.snapshot.customer)?.tax_id; };
const canAsk = (deal) => deal.status === 'open' && deal.settings.negotiate && !deal.state.exhausted && deal.state.rounds < N.MAX_ROUNDS;
const gone = (p, now) => p.status === 'gone' || (p.status === 'pending' && p.expires_at <= DB.sql(now));
function canPropose(deal, now) {
  if (deal.status !== 'open' || !deal.settings.negotiate || canAsk(deal)) return false;
  const l = DB.listProposals(deal.license_id, deal.id);
  return l.length < MAX_PROPOSALS && !l.some(p => p.status === 'pending' && !gone(p, now));
}
const infoOf = (deal, lang) => X.info(lang, { company: deal.snapshot.issuer, consumer: deal.settings.consumer, negotiate: deal.settings.negotiate, deposit: !!deal.settings.deposit || deal.settings.negotiate, payment_method: deal.snapshot.body.payment_method || 'transfer', contract_lang: deal.snapshot.lang, lines: deal.snapshot.body.lines });
const taxesView = (v) => ({ base: v.base, taxes: v.taxes.map(g => ({ vat_rate: g.vat_rate, amount: g.vat_amount, re_amount: g.re_amount })), irpf_amount: r2(v.base + v.taxes.reduce((s, g) => s + g.vat_amount + g.re_amount, 0) - v.total), total: v.total });

/** Todo lo que recibe la página del cliente. Nunca el mínimo, los cambios sin enseñar, cuántos hay ni ids internos. */
function publicView({ deal, today, now }, lang) {
  const { snapshot: snap, accepted: a } = deal, l = X.LANGS.includes(lang) ? lang : snap.lang, c = snap.issuer, consumer = deal.settings.consumer;
  const out = { status: deal.status, number: snap.number, issue_date: snap.issue_date, valid_until: deal.valid_until, lang: snap.lang,
    company: { name: c.name, tax_id: c.tax_id, address: c.address, postal_code: c.postal_code, city: c.city, phone: c.phone, email: c.email },
    customer_name: snap.customer?.name || '', notes: snap.body.notes || '', consumer: !!consumer, text: X.actions(l),
    lines: (a?.lines || snap.body.lines).map(x => ({ description: x.description, quantity: x.quantity, unit: x.unit || '', unit_price: x.unit_price, discount_pct: x.discount_pct || 0, vat_rate: x.vat_rate })) };
  if (consumer) { out.info = infoOf(deal, l); if (l !== 'es') out.info_es = infoOf(deal, 'es'); }
  if (deal.status === 'open') {
    const opts = optionsOf(deal), full = opts[0].total;
    out.options = opts.map((o, n) => ({ n, ...taxesView(o), saves: r2(full - o.total), deposit: o.deposit ? { pct: o.deposit.pct, amount: o.deposit.amount, due: addDays(today, o.deposit.days), rest: o.rest } : null, needs_tax_id: needsTaxId(deal, o.total), ...(deal.state.shown[n - 1]?.by === 'owner' ? { agreed: true } : {}) })); // agreed: su propuesta, ya aceptada por el dueño
    out.customer_email = snap.customer?.email || '';
    out.can_ask = canAsk(deal); out.can_propose = canPropose(deal, now);
    out.start_early = consumer?.kind === 'service' && consumer.right === 'yes';
    const p = DB.listProposals(deal.license_id, deal.id).at(-1);
    out.proposal = p ? { status: gone(p, now) ? 'gone' : p.status, total: p.total } : null;
  }
  if (a) {
    const paid = !!liveInvoice(deal.license_id, deal.deposit?.invoice_id), w = withdrawalOf(deal, today);
    // Aceptado, sin cobrar la señal y ya facturado entero: no se le pide una transferencia que sobra.
    const closed = deal.status === 'accepted' && !paid && !depositPending(deal.license_id, deal);
    out.accepted = { at: a.at, name: a.name, email: a.email, ...taxesView(a), start_early: a.start_early,
      deposit: deal.deposit && !closed ? { pct: deal.deposit.pct, amount: deal.deposit.amount, due: deal.deposit.due, rest: deal.deposit.rest, paid, ...(paid || deal.status !== 'accepted' ? {} : { iban: deal.deposit.iban, concept: snap.number }) } : null,
      sent: !DB.unsentMails(deal.license_id).some(m => m.deal_id === deal.id && m.kind === 'accepted') };
    out.withdraw = w && { until: w.until, open: w.open };
  }
  if (deal.withdrawn) out.withdrawn = { at: deal.withdrawn.at, name: deal.withdrawn.name, email: deal.withdrawn.email, refund_by: deal.withdrawn.refund_by, sent: !DB.unsentMails(deal.license_id).some(m => m.deal_id === deal.id && m.kind === 'withdrawn') };
  return out;
}
const again = (x) => ({ ...x, deal: DB.get(x.license.id, x.deal.id) });

function view({ body = {}, now = new Date() }) {
  const x = byToken(body.token, now);
  if (!x) return badLink;
  if (DB.markViewed(x.license.id, x.deal.id, now)) {
    DB.addEvent(x.license.id, x.deal.id, 'viewed', {}, now);
    notice(x.license.id, 'quote.viewed', x.deal.quote_id, (q) => require('./quotes').facts(q));
  }
  return ok(publicView(x, body.lang));
}

/** «Quiero pagar X»: contesta con las normas del dueño, contando en el servidor. */
function ask({ body = {}, now = new Date() }) {
  if (!byToken(body.token, now)) return badLink;
  if (typeof body.total !== 'number' || !Number.isFinite(body.total)) return bad('total');
  return getDB().transaction(() => {
    const x = byToken(body.token, now), { deal, license } = x;
    if (deal.status !== 'open') return fail(409, 'deal_closed', { view: publicView(x, body.lang) });
    if (!deal.settings.negotiate) return fail(409, 'not_available');
    const wanted = r2(body.total), st = deal.state, r = N.respond(docOf(deal.snapshot), deal.settings, st, wanted);
    if (r.error === 'total') return bad('total');
    if (r.error) return fail(409, 'not_available', { view: publicView(x, body.lang) });
    if (!r.repeat) {
      const n = r.offer ? st.shown.push({ ...r.offer, by: 'rule' }) : null;
      st.answers.push({ ask: wanted, n }); st.rounds++; if (r.max) st.exhausted = true;
      r.n = n;
      DB.saveState(license.id, deal.id, st, now);
      const o = n ? optionsOf(deal)[n] : null;
      DB.addEvent(license.id, deal.id, 'ask', { ask: wanted, ...(o ? { total: o.total, pct: o.deposit?.pct || 0, amount: o.deposit?.amount || 0 } : {}) }, now);
    }
    return ok({ result: r.n ? 'offer' : 'max', n: r.n, view: publicView(again(x), body.lang) });
  })();
}

const person = (body) => {
  const { EMAIL } = require('./send');
  const name = typeof body.name === 'string' ? sanitizeFreeText(body.name) : '', email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (name.length < 2 || name.length > 160) return { out: bad('name') };
  if (email.length > 160 || !EMAIL.test(email)) return { out: bad('email') };
  return { name, email };
};

/** Cuando las normas no dan más: su precio lo decide el dueño. */
async function propose({ body = {}, now = new Date() }) {
  if (!byToken(body.token, now)) return badLink;
  const who = person(body);
  if (typeof body.total !== 'number' || !Number.isFinite(body.total)) return bad('total');
  if (who.out) return who.out;
  if (body.message !== undefined && (typeof body.message !== 'string' || body.message.length > 1000)) return bad('message');
  let id = null, license = null, said = null;
  const out = getDB().transaction(() => {
    const x = byToken(body.token, now), { deal } = x;
    license = x.license;
    if (deal.status !== 'open') return fail(409, 'deal_closed', { view: publicView(x, body.lang) });
    if (!canPropose(deal, now)) return fail(409, 'not_available', { view: publicView(x, body.lang) });
    const doc = docOf(deal.snapshot), asked = r2(body.total), full = N.totals(doc, 0).total;
    if (asked <= 0 || asked >= full) return bad('total');
    const off = N.offFor(doc, asked, 99.99), o = off > 0 ? priced(deal.snapshot, { ...normalOf(deal.settings), off }) : null;
    if (!o) return bad('total');
    const week = DB.sql(new Date(now.getTime() + PROPOSAL_DAYS * 86400000)), end = endOfDay(deal.valid_until);
    id = DB.addProposal(license.id, deal.id, { asked, off, total: o.total, message: sanitizeFreeText(body.message || '').slice(0, 1000), ...who, expires_at: week < end ? week : end }, now).id;
    DB.addEvent(license.id, deal.id, 'proposal', { total: o.total, name: who.name }, now);
    said = { quote_id: deal.quote_id, proposed_total: o.total };
    return ok({ view: publicView(again(x), body.lang) }, 201);
  })();
  if (said) notice(license.id, 'quote.proposal', said.quote_id, (q) => ({ customer: q.customer?.name || '', total: q.total, proposed_total: said.proposed_total }));
  if (id) await require('../approvals').notify(license, 'deal', id);
  return out;
}

/** Datos para la factura que no tenemos. Mismas comprobaciones que al facturar. → { fields } o { out } */
function billingFields(body, base) {
  for (const k of ['tax_id', 'address', 'postal_code', 'city']) if (typeof body[k] !== 'string' || !body[k].trim()) return { out: bad(k) };
  const p = M.normalizeParty({ ...base, tax_id: body.tax_id, address: body.address, postal_code: body.postal_code, city: body.city });
  if (p.country === 'ES' ? !require('../invoiceChecks').validSpanishTaxId(p.tax_id) : p.tax_id.length < 2) return { out: bad('tax_id') };
  if (p.country === 'ES' && !/^\d{5}$/.test(p.postal_code)) return { out: bad('postal_code') };
  return { fields: { tax_id: p.tax_id, address: p.address, postal_code: p.postal_code, city: p.city } };
}
const fillGaps = (cur, extra) => Object.fromEntries(Object.entries(extra).filter(([k, v]) => v && !cur?.[k]));

/** Aceptar: una vez, con el total que estaba viendo y todo en la misma transacción. */
async function accept({ body = {}, now = new Date() }) {
  if (!byToken(body.token, now)) return badLink;
  if (!int(body.option, 0, 50)) return bad('option');
  if (typeof body.total !== 'number' || !Number.isFinite(body.total)) return bad('total');
  const who = person(body);
  if (who.out) return who.out;
  if (body.start_early !== undefined && typeof body.start_early !== 'boolean') return bad('start_early');
  let license = null, dealId = null;
  const out = Ev.together(() => getDB().transaction(() => {
    const x = byToken(body.token, now), { deal, today } = x, snap = deal.snapshot;
    license = x.license;
    if (deal.status !== 'open') return fail(409, 'deal_closed', { view: publicView(x, body.lang) });
    const choice = [normalOf(deal.settings), ...deal.state.shown][body.option], o = choice && priced(snap, choice);
    if (!o || o.total !== r2(body.total)) return fail(409, 'deal_changed', { view: publicView(x, body.lang) });
    const { q, card } = customerNow(deal);
    let extra = {};
    if (needsTaxId(deal, o.total)) { const b = billingFields(body, card || snap.customer || {}); if (b.out) return b.out; extra = b.fields; }
    const c = deal.settings.consumer, lang = snap.lang, shownLang = X.LANGS.includes(body.lang) ? body.lang : lang;
    const early = c?.kind === 'service' && c.right === 'yes' && body.start_early === true;
    const dep = o.deposit && { pct: o.deposit.pct, amount: o.deposit.amount, due: addDays(today, o.deposit.days), rest: o.rest, iban: snap.iban, lines: o.deposit.lines };
    const info = c ? Object.fromEntries([...new Set([lang, shownLang, 'es'])].map(l => [l, infoOf(deal, l)])) : null;
    const accepted = {
      v: X.VERSION, quote: snap.number, company: snap.issuer, customer_type: deal.settings.customer_type, at: now.toISOString(), name: who.name, email: who.email, ...extra,
      option: { off: o.off, deposit: choice.deposit, days: choice.days }, lines: o.lines, taxes: o.taxes, base: o.base, irpf_rate: snap.body.irpf_rate || 0, total: o.total,
      deposit: dep && { pct: dep.pct, amount: dep.amount, due: dep.due, iban: dep.iban }, consumer: c, start_early: early, lang: shownLang,
      texts: { button: X.actions(shownLang).accept, ...(early ? { start_early: X.actions(shownLang).start_early } : {}), ...(info ? { info } : {}) }, key_id: Sec.secretId()
    };
    const saved = JSON.parse(JSON.stringify(accepted)); // lo que se firma es exactamente lo que se guarda
    if (!DB.move(license.id, deal.id, 'open', 'accepted', { accepted_json: JSON.stringify(saved), signature: Sec.sign(saved), accepted_at: DB.sql(now), deposit_json: dep ? JSON.stringify(dep) : null }, now)) return fail(409, 'deal_closed');
    dealId = deal.id;
    // En la ficha del cliente solo se rellenan huecos: lo que ya puso el dueño no se pisa.
    const gaps = { ...extra, email: who.email };
    if (card) { const add = fillGaps(card, gaps); if (Object.keys(add).length) D.updateCustomer(license.id, card.id, add); }
    P.updateQuote(license.id, q.id, { ...q, customer: { ...q.customer, ...fillGaps(q.customer, gaps) }, body: { ...q.body, lines: o.lines }, base: o.base, total: o.total });
    P.setQuoteStatus(license.id, q.id, 'accepted');
    DB.addEvent(license.id, deal.id, 'accepted', { name: who.name, total: o.total, start_early: early }, now);
    DB.addMail(license.id, deal.id, 'accepted', who.email, { lang: shownLang }, now);
    DB.addMail(license.id, deal.id, 'accepted_owner', license.email, {}, now);
    syncEngine(license.id);
    audit('QUOTE_DEAL_ACCEPTED', { license_id: license.id, detail: `presupuesto=${q.id}` }); // sin IP: es de un tercero
    notice(license.id, 'quote.accepted', q.id, (n) => ({ customer_id: n.customer_id, customer: n.customer?.name || '', base: n.base, total: n.total, online: true, deposit: dep ? { amount: dep.amount, due: dep.due } : null }));
    return null;
  })());
  if (out) return out;
  await sendMails(license, dealId, now);
  return ok({ view: publicView(byToken(body.token, now), body.lang) });
}

function decline({ body = {}, now = new Date() }) {
  if (!byToken(body.token, now)) return badLink;
  return Ev.together(() => getDB().transaction(() => {
    const x = byToken(body.token, now), { deal, license } = x;
    if (deal.status !== 'open') return fail(409, 'deal_closed', { view: publicView(x, body.lang) });
    DB.move(license.id, deal.id, 'open', 'declined', {}, now);
    P.setQuoteStatus(license.id, deal.quote_id, 'rejected');
    DB.addEvent(license.id, deal.id, 'declined', {}, now);
    notice(license.id, 'quote.declined', deal.quote_id, (q) => ({ customer: q.customer?.name || '', total: q.total, online: true }));
    return ok({ view: publicView(again(x), body.lang) });
  })());
}

/** Desistir del contrato (art. 106 bis): sin motivos ni pasos de más, y con acuse al momento. */
async function withdraw({ body = {}, now = new Date() }) {
  if (!byToken(body.token, now)) return badLink;
  const who = person(body);
  if (who.out) return who.out;
  let license = null, dealId = null;
  const out = Ev.together(() => getDB().transaction(() => {
    const x = byToken(body.token, now), { deal, today } = x;
    license = x.license;
    if (!withdrawalOf(deal, today)?.open) return fail(409, 'not_available', { view: publicView(x, body.lang) });
    const w = { name: who.name, email: who.email, at: now.toISOString(), quote: deal.snapshot.number, refund_by: addDays(today, REFUND_DAYS), key_id: Sec.secretId() };
    if (!DB.move(license.id, deal.id, 'accepted', 'withdrawn', { withdrawn_json: JSON.stringify({ ...w, signature: Sec.sign(w) }) }, now)) return fail(409, 'not_available');
    dealId = deal.id;
    P.setQuoteStatus(license.id, deal.quote_id, 'rejected'); // si ya era una factura, se queda como factura
    DB.addEvent(license.id, deal.id, 'withdrawn', { name: who.name }, now);
    DB.addMail(license.id, deal.id, 'withdrawn', who.email, { lang: X.LANGS.includes(body.lang) ? body.lang : deal.accepted.lang }, now);
    DB.addMail(license.id, deal.id, 'withdrawn_owner', license.email, {}, now);
    syncEngine(license.id);
    audit('QUOTE_DEAL_WITHDRAWN', { license_id: license.id, detail: `presupuesto=${deal.quote_id}` });
    notice(license.id, 'quote.withdrawn', deal.quote_id, (q) => ({ customer: q.customer?.name || '', total: q.total, refund_by: w.refund_by }));
    return null;
  })());
  if (out) return out;
  await sendMails(license, dealId, now);
  return ok({ view: publicView(byToken(body.token, now), body.lang) });
}

async function pdf({ body = {}, now = new Date() }) {
  const x = byToken(body.token, now);
  if (!x) return badLink;
  return require('./quotes').pdf({ license: x.license, id: x.deal.quote_id });
}

/* ── Emails: se apuntan con el cambio y se envían después. Los que no salen, los reintenta la receta. ── */
async function buildMail(license, deal, m, now) {
  const { snapshot: snap, accepted: a, withdrawn: w } = deal, company = snap.issuer.name, n = snap.number;
  if (m.kind.endsWith('_owner')) {
    const lang = getCompanyProfile(license.id)?.lang || 'es', dep = deal.deposit, inv = liveInvoice(license.id, dep?.invoice_id), q = P.getQuote(license.id, deal.quote_id);
    if (m.kind === 'accepted_owner') {
      const wd = withdrawalOf(deal, todayMadrid(now)), svc = deal.settings.consumer?.kind === 'service' && wd;
      return (to) => Mail.sendOwnerEmail({ to, lang, kind: 'accepted', quoteId: deal.quote_id, lines: [...(dep ? ['dep'] : []), ...(svc ? [a.start_early ? 'started' : 'wait'] : [])],
        d: { n, name: a.name, email: a.email, at: a.at, total: a.total, amount: dep?.amount, due: dep?.due, start: svc ? addDays(wd.until, 1) : null } });
    }
    const bill = q?.status === 'invoiced' && q.invoice_id !== inv?.id ? q.invoice_number : null, product = deal.settings.consumer.kind === 'product';
    return (to) => Mail.sendOwnerEmail({ to, lang, kind: 'withdrawn', quoteId: deal.quote_id, lines: ['refund', ...(inv ? ['paid'] : []), ...(bill ? ['invoiced'] : []), product ? 'goods' : a.start_early ? 'part' : 'noPart'],
      d: { n, name: w.name, email: w.email, at: w.at, refundBy: w.refund_by, amount: inv?.total, invoice: inv ? inv.number : bill } });
  }
  const base = { lang: m.data.lang || snap.lang, kind: m.kind, replyTo: snap.issuer.email };
  const token = DB.createLink(license.id, deal.id, now);
  const until = deal.valid_until, dep = deal.deposit;
  if (m.kind === 'accepted') {
    const f = await require('./quotes').pdf({ license, id: deal.quote_id });
    if (!f.file) throw new Error('sin PDF');
    const info = a.texts.info ? [...new Set([a.lang, 'es'])].flatMap(l => a.texts.info[l]) : [];
    return (to) => Mail.sendCustomerEmail({ ...base, to, token, legal: info, start: a.texts.start_early || '', attachments: [{ filename: f.file.filename, content: f.file.body }],
      d: { n, company, name: a.name, at: a.at, total: a.total, amount: dep?.amount, due: dep?.due, rest: dep?.rest, iban: dep?.iban } });
  }
  if (m.kind === 'withdrawn') return (to) => Mail.sendCustomerEmail({ ...base, to, token, d: { n, company, name: w.name, email: w.email, at: w.at, acceptedAt: a.at, refundBy: w.refund_by } });
  if (m.kind === 'deposit_late') return (to) => Mail.sendCustomerEmail({ ...base, to, token, d: { n, company, name: a.name, amount: dep.amount, due: dep.due, iban: dep.iban } });
  return (to) => Mail.sendCustomerEmail({ ...base, to, token, d: { n, company, name: m.data.name, total: m.data.total, until } }); // offer_yes, offer_no
}
/** ¿Sigue teniendo sentido? No se reclama una señal que ya llegó ni se ofrece un precio de un enlace anulado. */
const stale = (license, deal, m) => (m.kind === 'deposit_late' ? !depositPending(license.id, deal) : ['offer_yes', 'offer_no'].includes(m.kind) ? deal.status !== 'open' : false);

/** → { ok } o { error }. Nunca lanza. */
async function sendMail(license, id, now = new Date()) {
  if (!DB.claimMail(license.id, id, now)) return DB.getMail(license.id, id)?.sent_at ? { ok: true } : { error: 'already_done' };
  const m = DB.getMail(license.id, id), deal = DB.get(license.id, m.deal_id);
  let error = null;
  try {
    if (!stale(license, deal, m)) {
      const Quota = require('../emailQuota'), owner = m.kind.endsWith('_owner');
      if (!owner && !Quota.allowSend(license.id)) error = 'send_rate_limited';
      else if ((await (await buildMail(license, deal, m, now))(m.to_email))?.skipped) error = 'email_unavailable';
      else if (!owner) Quota.countSend(license.id);
    }
  } catch (e) { console.error('[QUOTE_DEAL] email:', e.message); error = 'email_failed'; }
  DB.releaseMail(license.id, id, !error, now);
  return error ? { error } : { ok: true };
}
async function sendMails(license, deal_id, now) {
  await Promise.all(DB.unsentMails(license.id).filter(m => m.deal_id === deal_id).map(m => sendMail(license, m.id, now)));
  syncEngine(license.id);
}

/* ── Receta oculta: reintenta los emails y pide permiso para recordar la señal ── */
const needsEngine = (license_id) => DB.unsentMails(license_id).length > 0 || DB.listAccepted(license_id).some(d => depositPending(license_id, d));
/** El motor solo mira las cuentas que lo necesitan: se enciende y se apaga solo. */
function syncEngine(license_id) {
  const Auto = require('../../db/automations'), on = needsEngine(license_id);
  if (on !== Auto.isOn(license_id, RECIPE)) Auto.save(license_id, RECIPE, { enabled: on, mode: 'ask', max_amount: null, params: {} });
}
const recipe = {
  hidden: true, hours: [0, 24], params: {}, mails: (license, { mail_id }) => !DB.getMail(license.id, mail_id)?.kind.endsWith('_owner'),
  find({ license, now }) {
    const today = todayMadrid(now), old = DB.sql(new Date(now.getTime() - 2 * 60000)), first = DB.sql(new Date(now.getTime() - MAIL_RETRY_DAYS * 86400000));
    // El motor prueba 5 veces cada caso; cada 6 horas hay un caso nuevo hasta que el email salga.
    const slot = Math.floor(now.getTime() / (6 * 3600000));
    const mails = DB.unsentMails(license.id).filter(m => m.created_at <= old && m.created_at >= first).map(m => {
      const d = DB.get(license.id, m.deal_id);
      return { key: `mail:${m.id}:${slot}`, tool: 'auto_deal_mail', amount: null, ask: false, args: { mail_id: m.id }, summary: { party: d.accepted?.name || d.snapshot.customer?.name || '', number: d.snapshot.number, to: m.to_email } };
    });
    const h = now.getUTCHours(), rules = A.getRules(license.id);
    const late = h < 7 || h >= 19 ? [] : DB.listAccepted(license.id).filter(d => depositPending(license.id, d) && !d.deposit.invoice_id && !A.isBlocked(rules, { party_name: d.snapshot.customer?.name, party_nif: d.snapshot.customer?.tax_id })).flatMap(d => {
      const over = Math.round((Date.parse(today) - Date.parse(d.deposit.due)) / 86400000), stage = over >= 5 && over <= 30 ? 2 : over >= 1 && over < 5 ? 1 : 0;
      return stage ? [{ key: `deposit:${d.id}:${stage}`, tool: 'auto_deal_deposit', amount: d.deposit.amount, ask: true, args: { deal_id: d.id, stage }, summary: { party: d.accepted.name, number: d.snapshot.number, to: d.accepted.email } }] : [];
    });
    return [...mails, ...late];
  },
  check(license, { mail_id, deal_id, stage }) {
    if (mail_id) { const m = DB.getMail(license.id, mail_id); return !m ? 'not_found' : m.sent_at ? 'already_done' : null; }
    const d = DB.get(license.id, deal_id);
    if (!d) return 'not_found';
    if (!depositPending(license.id, d)) return 'already_paid';
    // Si ya se pregunta por el segundo aviso, el primero sobra.
    return stage === 1 && getDB().prepare('SELECT 1 FROM automation_runs WHERE license_id = ? AND recipe = ? AND case_key = ?').get(license.id, RECIPE, `deposit:${deal_id}:2`) ? 'already_done' : null;
  },
  async run(license, { mail_id, deal_id }, { now }) {
    let id = mail_id;
    if (!id) {
      const d = DB.get(license.id, deal_id);
      id = DB.addMail(license.id, d.id, 'deposit_late', d.accepted.email, { lang: d.accepted.lang }, now);
      DB.addEvent(license.id, d.id, 'deposit_late', { to: d.accepted.email }, now);
    }
    const r = await sendMail(license, id, now);
    syncEngine(license.id);
    if (r.ok || !mail_id) return { ok: true }; // el recordatorio ya está apuntado: si no ha salido, se reintenta como los demás
    return { error: r.error, retry: true };
  },
  issue({ license, now }) {
    const day = DB.sql(new Date(now.getTime() - 86400000));
    return DB.unsentMails(license.id).some(m => m.created_at <= day) ? { code: 'email_failed' } : null;
  },
  simulate: () => ({ items: [], notes: [] })
};

/* ── Permisos: la propuesta del cliente (services/approvals.js). Solo la decide el dueño ── */
const toApproval = (p, deal) => ({
  id: p.id, kind: 'deal', agent: p.name, tool: 'deal_proposal', amount: p.total, livemode: true, created_at: p.created_at, decided_at: p.decided_at, expires_at: p.expires_at,
  status: p.status === 'gone' ? 'expired' : p.status, executed_at: p.status === 'approved' ? p.decided_at : null, error: null,
  summary: { number: deal.snapshot.number, offered: p.total, price: optionsOf(deal)[0].total, message: p.message, below_min: priced(deal.snapshot, { ...normalOf(deal.settings), off: p.off }).base < deal.settings.min_base }
});
const approvals = {
  get(license_id, id) { const p = DB.getProposal(license_id, id); return p && toApproval(p, DB.get(license_id, p.deal_id)); },
  pending: (license_id, now = new Date()) => DB.pendingProposals(license_id, now).map(p => toApproval(p, DB.get(license_id, p.deal_id))),
  async decide(license, id, approve, { ip = null, now = new Date() } = {}) {
    const gone = { status: 404, body: { error: 'not_found', message: 'Ya no está pendiente.' } };
    const deal_id = getDB().transaction(() => {
      const p = DB.getProposal(license.id, id), deal = p && DB.get(license.id, p.deal_id);
      if (deal?.status !== 'open' || !DB.decideProposal(license.id, id, approve, now)) return null;
      if (approve) { deal.state.shown.push({ ...normalOf(deal.settings), off: p.off, by: 'owner' }); DB.saveState(license.id, deal.id, deal.state, now); }
      DB.addEvent(license.id, deal.id, approve ? 'proposal_yes' : 'proposal_no', { total: p.total, name: p.name }, now);
      DB.addMail(license.id, deal.id, approve ? 'offer_yes' : 'offer_no', p.email, { name: p.name, total: p.total }, now);
      return deal.id;
    })();
    if (!deal_id) return gone;
    audit('QUOTE_PROPOSAL_DECIDED', { license_id: license.id, ip, detail: `id=${id} ${approve ? 'approved' : 'rejected'}` });
    await sendMails(license, deal_id, now);
    return ok({ ...approvals.get(license.id, id), executed: approve });
  }
};

module.exports = { save, preview, link, cancel, ownerView, agentView, deposit, delivered, view, ask, propose, accept, decline, withdraw, pdf, guardQuote, release, onStatus, depositTaken, syncEngine, sendMail, recipe, approvals, openDeal, nextWorkday, endOfDay, withdrawalOf };
