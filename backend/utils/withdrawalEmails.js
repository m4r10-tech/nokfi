/**
 * utils/withdrawalEmails.js — S24: emails de quien desiste de su contrato con Nokfi (services/withdrawals.js).
 *   A quien desiste, en sus seis idiomas: el acuse de recibo con lo que envió, la fecha y la hora (art. 106 bis). Y al contratar
 *   como particular, en el email de la clave: qué ha contratado, su derecho y el modelo de formulario (art. 98.7: tiene que
 *   llegarle el texto, un enlace no basta).
 *   Al dueño de Nokfi, en español: cuánto devolver, dónde y hasta cuándo.
 * Los textos oficiales y los nombres de los botones salen de services/invoicing/dealTexts.js.
 */

'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');
const { actions, T: OFFICIAL } = require('../services/invoicing/dealTexts');
const { PLANS } = require('../config/plans');

const SUPPORT = 'soporte@nokfi.app';
/** Quién vende, en los textos oficiales. Al rellenar frontend/src/legal/owner.js, poner aquí también nombre, NIF y dirección. */
const SELLER = `Nokfi (nokfi.app), ${SUPPORT}`;

const T = {
  es: {
    subject: 'Acuse de recibo de tu desistimiento', got: 'Hemos recibido tu desistimiento. Esto es lo que enviaste:',
    lines: ['Contrato: {contract}', 'Nombre: {name}', 'Email para la confirmación: {email}', 'Declaración: «Desisto de este contrato»', 'Presentado el {at}', 'Referencia: {ref}'],
    plan: 'Nokfi, plan {plan}, contratado el {since}', pack: 'Nokfi, paquete de {credits} créditos, comprado el {since}', formPlan: 'Nokfi, mi plan', formPack: 'Nokfi, un paquete de créditos',
    planEnd: 'Tu plan ha terminado y no se te cobrará nada más.', packEnd: 'Los créditos sin gastar de ese paquete ya no están en tu cuenta. Tu plan sigue igual.',
    days: 'Plan: pagaste {paid} y has usado {used} de {total} días.', credits: 'Paquete de créditos: pagaste {paid} y has gastado {used} de {total} créditos.',
    refund: 'Te devolvemos {refund} con el mismo medio de pago, como muy tarde el {by}.', later: 'Te devolvemos lo que pagaste menos lo que has usado, con el mismo medio de pago y como muy tarde el {by}.', none: 'No hay nada que devolver.',
    review: 'Lo revisamos y te contestamos como muy tarde el {by}. Si puedes entrar en tu cuenta y contrataste como particular, desde Configuración › Plan se hace en el momento.',
    notYou: 'Si no has sido tú, escríbenos a {support}.',
    deal: 'Has contratado Nokfi, plan {plan}, por {price} al mes. Se renueva cada mes hasta que canceles en Configuración › Plan.', trial: 'La prueba gratis dura hasta el {trial}; hasta entonces no se te cobra nada.',
    key: 'Has contratado como particular y has pedido empezar ya. Hasta el {until} puedes desistir sin dar motivos: te devolvemos lo que hayas pagado menos los días usados. Si emites facturas con Nokfi, lo usas para tu negocio y este derecho no se aplica.', terms: 'Condiciones del contrato'
  },
  en: {
    subject: 'Acknowledgement of receipt of your withdrawal', got: 'We have received your withdrawal. This is what you sent:',
    lines: ['Contract: {contract}', 'Name: {name}', 'Email for the confirmation: {email}', 'Statement: “I withdraw from this contract”', 'Submitted on {at}', 'Reference: {ref}'],
    plan: 'Nokfi, {plan} plan, taken out on {since}', pack: 'Nokfi, pack of {credits} credits, bought on {since}', formPlan: 'Nokfi, my plan', formPack: 'Nokfi, a credit pack',
    planEnd: 'Your plan has ended and you will not be charged again.', packEnd: 'The unused credits from that pack are no longer in your account. Your plan stays the same.',
    days: 'Plan: you paid {paid} and have used {used} of {total} days.', credits: 'Credit pack: you paid {paid} and have used {used} of {total} credits.',
    refund: 'We will refund {refund} to the same payment method, by {by} at the latest.', later: 'We will refund what you paid minus what you have used, to the same payment method and by {by} at the latest.', none: 'There is nothing to refund.',
    review: 'We will review it and reply by {by} at the latest. If you can sign in to your account and you signed up as a private individual, it is done on the spot from Settings › Plan.',
    notYou: 'If this wasn’t you, write to us at {support}.',
    deal: 'You have signed up for Nokfi, {plan} plan, at {price} per month. It renews every month until you cancel in Settings › Plan.', trial: 'The free trial runs until {trial}; you are not charged anything until then.',
    key: 'You signed up as a private individual and asked to start right away. You can withdraw until {until} without giving a reason: we refund what you have paid minus the days used. If you issue invoices with Nokfi, you are using it for your business and this right does not apply.', terms: 'Contract terms'
  },
  fr: {
    subject: 'Accusé de réception de votre rétractation', got: 'Nous avons bien reçu votre rétractation. Voici ce que vous avez envoyé :',
    lines: ['Contrat : {contract}', 'Nom : {name}', 'Email pour la confirmation : {email}', 'Déclaration : « Je renonce à ce contrat »', 'Envoyé le {at}', 'Référence : {ref}'],
    plan: 'Nokfi, offre {plan}, souscrite le {since}', pack: 'Nokfi, pack de {credits} crédits, acheté le {since}', formPlan: 'Nokfi, mon offre', formPack: 'Nokfi, un pack de crédits',
    planEnd: 'Votre offre est terminée et rien ne vous sera plus débité.', packEnd: 'Les crédits non utilisés de ce pack ne sont plus sur votre compte. Votre offre ne change pas.',
    days: 'Offre : vous avez payé {paid} et utilisé {used} jours sur {total}.', credits: 'Pack de crédits : vous avez payé {paid} et utilisé {used} crédits sur {total}.',
    refund: 'Nous vous remboursons {refund} par le même moyen de paiement, au plus tard le {by}.', later: 'Nous vous remboursons ce que vous avez payé moins ce que vous avez utilisé, par le même moyen de paiement et au plus tard le {by}.', none: 'Il n’y a rien à rembourser.',
    review: 'Nous l’examinons et vous répondons au plus tard le {by}. Si vous pouvez vous connecter à votre compte et que vous avez souscrit en tant que particulier, cela se fait immédiatement depuis Paramètres › Formule.',
    notYou: 'Si ce n’était pas vous, écrivez-nous à {support}.',
    deal: 'Vous avez souscrit Nokfi, offre {plan}, pour {price} par mois. Elle se renouvelle chaque mois jusqu’à ce que vous la résiliiez dans Paramètres › Formule.', trial: 'L’essai gratuit dure jusqu’au {trial} ; rien ne vous est débité d’ici là.',
    key: 'Vous avez souscrit en tant que particulier et demandé à commencer tout de suite. Jusqu’au {until}, vous pouvez vous rétracter sans donner de motif : nous vous remboursons ce que vous avez payé moins les jours utilisés. Si vous émettez des factures avec Nokfi, vous l’utilisez pour votre activité professionnelle et ce droit ne s’applique pas.', terms: 'Conditions du contrat'
  },
  de: {
    subject: 'Eingangsbestätigung deines Widerrufs', got: 'Wir haben deinen Widerruf erhalten. Das hast du gesendet:',
    lines: ['Vertrag: {contract}', 'Name: {name}', 'E-Mail für die Bestätigung: {email}', 'Erklärung: „Ich widerrufe diesen Vertrag“', 'Eingegangen am {at}', 'Referenz: {ref}'],
    plan: 'Nokfi, Tarif {plan}, abgeschlossen am {since}', pack: 'Nokfi, Paket mit {credits} Credits, gekauft am {since}', formPlan: 'Nokfi, mein Tarif', formPack: 'Nokfi, ein Credit-Paket',
    planEnd: 'Dein Tarif ist beendet und dir wird nichts mehr berechnet.', packEnd: 'Die nicht genutzten Credits dieses Pakets sind nicht mehr in deinem Konto. Dein Tarif bleibt gleich.',
    days: 'Tarif: Du hast {paid} bezahlt und {used} von {total} Tagen genutzt.', credits: 'Credit-Paket: Du hast {paid} bezahlt und {used} von {total} Credits genutzt.',
    refund: 'Wir erstatten dir {refund} über dasselbe Zahlungsmittel, spätestens am {by}.', later: 'Wir erstatten dir, was du bezahlt hast, abzüglich dessen, was du genutzt hast, über dasselbe Zahlungsmittel und spätestens am {by}.', none: 'Es gibt nichts zu erstatten.',
    review: 'Wir prüfen es und antworten dir spätestens am {by}. Wenn du dich in deinem Konto anmelden kannst und als Privatperson abgeschlossen hast, geht es unter Einstellungen › Tarif sofort.',
    notYou: 'Wenn du das nicht warst, schreib uns an {support}.',
    deal: 'Du hast Nokfi im Tarif {plan} für {price} pro Monat abgeschlossen. Er verlängert sich jeden Monat, bis du unter Einstellungen › Tarif kündigst.', trial: 'Die kostenlose Testphase läuft bis zum {trial}; bis dahin wird dir nichts berechnet.',
    key: 'Du hast als Privatperson abgeschlossen und wolltest sofort beginnen. Bis zum {until} kannst du ohne Angabe von Gründen widerrufen: Wir erstatten dir, was du bezahlt hast, abzüglich der genutzten Tage. Wenn du mit Nokfi Rechnungen ausstellst, nutzt du es für dein Unternehmen und dieses Recht gilt nicht.', terms: 'Vertragsbedingungen'
  },
  it: {
    subject: 'Conferma di ricezione del tuo recesso', got: 'Abbiamo ricevuto il tuo recesso. Ecco cosa hai inviato:',
    lines: ['Contratto: {contract}', 'Nome: {name}', 'Email per la conferma: {email}', 'Dichiarazione: «Recedo da questo contratto»', 'Inviato il {at}', 'Riferimento: {ref}'],
    plan: 'Nokfi, piano {plan}, sottoscritto il {since}', pack: 'Nokfi, pacchetto di {credits} crediti, acquistato il {since}', formPlan: 'Nokfi, il mio piano', formPack: 'Nokfi, un pacchetto di crediti',
    planEnd: 'Il tuo piano è terminato e non ti verrà addebitato altro.', packEnd: 'I crediti non usati di quel pacchetto non sono più nel tuo account. Il tuo piano resta uguale.',
    days: 'Piano: hai pagato {paid} e hai usato {used} giorni su {total}.', credits: 'Pacchetto di crediti: hai pagato {paid} e hai usato {used} crediti su {total}.',
    refund: 'Ti rimborsiamo {refund} con lo stesso metodo di pagamento, al più tardi il {by}.', later: 'Ti rimborsiamo quanto hai pagato meno quanto hai usato, con lo stesso metodo di pagamento e al più tardi il {by}.', none: 'Non c’è nulla da rimborsare.',
    review: 'Lo esaminiamo e ti rispondiamo al più tardi il {by}. Se puoi accedere al tuo account e hai sottoscritto come privato, da Impostazioni › Piano si fa subito.',
    notYou: 'Se non l’hai inviato tu, scrivici a {support}.',
    deal: 'Hai sottoscritto Nokfi, piano {plan}, a {price} al mese. Si rinnova ogni mese finché non lo annulli in Impostazioni › Piano.', trial: 'La prova gratuita dura fino al {trial}; fino ad allora non ti viene addebitato nulla.',
    key: 'Hai sottoscritto come privato e hai chiesto di iniziare subito. Fino al {until} puoi recedere senza dare spiegazioni: ti rimborsiamo quanto hai pagato meno i giorni usati. Se emetti fatture con Nokfi, lo usi per la tua attività e questo diritto non si applica.', terms: 'Condizioni del contratto'
  },
  pl: {
    subject: 'Potwierdzenie otrzymania odstąpienia od umowy', got: 'Otrzymaliśmy Twoje odstąpienie od umowy. Oto przesłana treść:',
    lines: ['Umowa: {contract}', 'Imię i nazwisko: {name}', 'E-mail do potwierdzenia: {email}', 'Oświadczenie: „Odstępuję od tej umowy”', 'Złożono {at}', 'Numer: {ref}'],
    plan: 'Nokfi, plan {plan}, umowa z dnia {since}', pack: 'Nokfi, pakiet {credits} kredytów, kupiony {since}', formPlan: 'Nokfi, mój plan', formPack: 'Nokfi, pakiet kredytów',
    planEnd: 'Twój plan się zakończył i nic więcej nie zostanie pobrane.', packEnd: 'Niewykorzystanych kredytów z tego pakietu nie ma już na Twoim koncie. Twój plan się nie zmienia.',
    days: 'Plan: zapłacono {paid}, wykorzystano {used} z {total} dni.', credits: 'Pakiet kredytów: zapłacono {paid}, wykorzystano {used} z {total} kredytów.',
    refund: 'Zwrócimy Ci {refund} tą samą metodą płatności, najpóźniej {by}.', later: 'Zwrócimy Ci zapłaconą kwotę pomniejszoną o to, co zostało wykorzystane, tą samą metodą płatności i najpóźniej {by}.', none: 'Nie ma nic do zwrotu.',
    review: 'Sprawdzimy to i odpowiemy najpóźniej {by}. Jeśli możesz zalogować się na swoje konto, a umowa została zawarta jako osoba prywatna, w Ustawieniach › Plan dzieje się to od razu.',
    notYou: 'Jeśli to nie Ty, napisz do nas: {support}.',
    deal: 'Zawarto umowę na Nokfi, plan {plan}, za {price} miesięcznie. Odnawia się co miesiąc, dopóki nie anulujesz jej w Ustawieniach › Plan.', trial: 'Bezpłatny okres próbny trwa do {trial}; do tego czasu nic nie zostanie pobrane.',
    key: 'Umowa została zawarta jako osoba prywatna, z prośbą o rozpoczęcie od razu. Do {until} możesz odstąpić bez podania przyczyny: zwracamy zapłaconą kwotę pomniejszoną o wykorzystane dni. Jeśli wystawiasz faktury w Nokfi, używasz go w swojej firmie i to prawo nie przysługuje.', terms: 'Warunki umowy'
  }
};

const langOf = (l) => (Object.hasOwn(T, l) ? l : 'es');
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const eur = (cents, lang) => (cents / 100).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR' });
const LONG = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' };
const day = (value, lang) => new Date(value).toLocaleDateString(LOCALES[lang], LONG);
const moment = (value, lang) => new Date(value).toLocaleString(LOCALES[lang], { ...LONG, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
const planName = (id) => id.charAt(0).toUpperCase() + id.slice(1);

const P = 'style="color:#c9c9c5;line-height:1.6;"';
const p = (text) => `<p ${P}>${escapeHtml(text)}</p>`;
const link = (url, text) => `<a href="${escapeHtml(url)}" style="color:#10B981;">${escapeHtml(text)}</a>`;
const list = (items) => `<ul ${P}>${items.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`;
const h2 = (text) => `<h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(text)}</h2>`;

const describe = (w, t, lang) => (w.source === 'form' ? t[w.contract === 'plan' ? 'formPlan' : 'formPack']
  : fill(w.contract === 'plan' ? t.plan : t.pack, { plan: planName(w.detail.plan || ''), credits: w.detail.credits, since: day(w.detail.since, lang) }));
const breakdown = (payments, t, lang) => payments.map((x) => fill(x.kind === 'plan' ? t.days : t.credits, { paid: eur(x.paid, lang), used: x.used, total: x.total }));
const refundOf = (w) => w.payments && w.payments.reduce((sum, x) => sum + x.refund, 0);

/** Acuse a quien desiste. */
async function sendAck(w) {
  const lang = langOf(w.lang), t = T[lang], by = day(w.refund_by, lang), refund = refundOf(w);
  const sent = t.lines.map((l) => fill(l, { contract: describe(w, t, lang), name: w.name, email: w.email, at: moment(w.created_at, lang), ref: w.reference }));
  const rest = w.source === 'form' ? [fill(t.review, { by })] : [
    w.contract === 'plan' ? t.planEnd : t.packEnd,
    ...(refund ? breakdown(w.payments, t, lang) : []),
    refund === null ? fill(t.later, { by }) : refund ? fill(t.refund, { refund: eur(refund, lang), by }) : t.none
  ];
  const html = baseTemplate({ title: t.subject, lang, bodyHtml: `${h2(t.subject)}${p(t.got)}${list(sent)}${rest.map(p).join('')}${p(fill(t.notYou, { support: SUPPORT }))}` });
  return dispatch({ to: w.email, subject: `${t.subject} · Nokfi`, html, replyTo: SUPPORT });
}

/* El texto oficial habla de «este mismo enlace» (es el del presupuesto de un cliente): aquí va la dirección de la página. */
const HERE = { es: 'este mismo enlace', en: 'this same link', fr: 'ce même lien', de: 'diesem Link', it: 'questo stesso link', pl: 'stronie, do której prowadzi ten link' };
const PAGE = `${APP_URL.replace(/^https?:\/\//, '')}/app/desistir`;

/** Información sobre el derecho a desistir y modelo de formulario (anexo I de la ley), para /app/desistir y para el email de la
 *  clave: [{ title, text: [párrafos], form? }]. */
function legalInfo(l) {
  const lang = langOf(l), { A, B } = OFFICIAL[lang];
  return [
    { title: A.title, text: [A.intro, A.service, A.notify(SELLER), A.online.replace(HERE[lang], lang === 'pl' ? `stronie ${PAGE}` : PAGE), A.time] },
    { title: A.effects, text: [A.refund, A.part] },
    { title: B.title, form: true, text: [B.only, `${B.to}: ${SELLER}`, `${B.service} Nokfi`, ...[B.on, B.name, B.address, B.sign, B.date].map((x) => `${x}:`), B.strike] }
  ];
}

/** Lo que añade el email de la clave cuando se contrata como particular. */
function keyEmailNote(l, { plan, trial_ends_at }, until) {
  const lang = langOf(l), t = T[lang], small = 'style="color:#8f8f8a;font-size:12px;line-height:1.5;"';
  if (!until) return '';
  const deal = [fill(t.deal, { plan: planName(plan), price: eur(PLANS[plan].eur * 100, lang) }), trial_ends_at && fill(t.trial, { trial: day(trial_ends_at, lang) })].filter(Boolean).join(' ');
  return `${p(deal)}${p(fill(t.key, { until: day(until, lang) }))}<p ${P}>${link(`${APP_URL}/app/desistir`, actions(lang).withdraw)} · ${link(`${APP_URL}/terminos`, t.terms)}</p>
    ${legalInfo(lang).map((s) => `<p ${small}><b>${escapeHtml(s.title)}</b><br>${s.text.map(escapeHtml).join('<br>')}</p>`).join('')}`;
}

/* ── Al dueño de Nokfi ── */
const stripeUrl = (path) => `https://dashboard.stripe.com/${/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || '') ? '' : 'test/'}${path}`;
const OWNER = { days: 'Plan: pagó {paid} y ha usado {used} de {total} días.', credits: 'Paquete de créditos: pagó {paid} y ha gastado {used} de {total} créditos.' };
const BUYER = { business: 'para su negocio', consumer: 'como particular', null: 'no se le preguntó (contrató antes del cambio)' };
const REPLY = 'Hola: Nokfi es un servicio para profesionales y tu cuenta se ha usado para una actividad profesional. El derecho a desistir en 14 días es solo para particulares, así que no corresponde devolver el importe. Puedes cancelar tu plan cuando quieras en Configuración › Plan y seguir usándolo hasta el final del periodo pagado.';

/** `facts` (services/withdrawals.js) solo si viene del formulario: desde la cuenta ya está todo decidido. */
async function sendOwnerNotice(w, facts) {
  const t = T.es, by = day(w.refund_by, 'es'), form = w.source === 'form', payments = form ? facts?.payments || [] : w.payments, refund = refundOf({ payments });
  const about = facts ? [`Al contratar dijo: ${BUYER[facts.buyer]}.`, `Contratado el ${day(facts.since, 'es')}.`, `Facturas emitidas con Nokfi: ${facts.invoices}.`, `Tiene un NIF en sus datos de facturación: ${facts.tax_id ? 'sí' : 'no'}.`] : [];
  const who = w.name ? `${w.name} (${w.email})` : 'Una cuenta que ya se ha borrado';
  const title = form ? `Desistimiento por el formulario, ${w.reference}: contesta antes del ${by}` : refund ? `Desistimiento ${w.reference}: devuelve ${eur(refund, 'es')} antes del ${by}` : `Desistimiento ${w.reference}: no hay nada que devolver`;
  const pay = (x) => `<li>${escapeHtml(breakdown([x], OWNER, 'es')[0])} <b style="color:#F5F5F5;">Devuelve ${escapeHtml(eur(x.refund, 'es'))}</b>: ${link(stripeUrl(`payments/${x.pi}`), 'abrir el cobro en Stripe')}</li>`;
  const toPay = refund ? `<ul ${P}>${payments.filter((x) => x.refund).map(pay).join('')}</ul>${p(`Abre cada cobro, pulsa «Reembolsar» y escribe esa cifra, no el importe entero. Tienes hasta el ${by}.${form ? '' : ' Cuando lo hagas, Nokfi se entera solo y deja de recordártelo.'}`)}` : '';
  const body = form
    ? `${p(`${who} ha mandado el formulario de desistimiento (${describe(w, t, 'es')}) sin entrar en su cuenta. Nokfi no ha tocado nada: puede no ser quien dice.`)}${list(about)}
       ${facts?.open ? `${p(`Dijo que era un particular y está en plazo: tiene derecho. ${w.contract === 'plan' ? 'Abre el cliente en Stripe y cancela su suscripción «inmediatamente», sin reembolso en ese paso; Nokfi cerrará la cuenta solo. ' : ''}${refund ? 'Tienes que devolverle esto:' : 'No hay nada que devolver.'}`)}${toPay}` : p('No le corresponde: contrató para su negocio, ha emitido facturas con Nokfi o ya han pasado los 14 días. Lo normal es contestárselo. Si demuestra que es un particular y está en plazo, cancela su suscripción en Stripe y devuélvele lo pagado menos los días usados.')}
       ${facts?.customer ? `<p ${P}>${link(stripeUrl(`customers/${facts.customer}`), 'Abrir el cliente en Stripe')}</p>` : ''}`
    : `${p(`${who} contrató como particular y ha desistido: ${describe(w, t, 'es')}. ${w.contract === 'plan' ? 'Su plan ya ha terminado y no se le cobrará más.' : 'Los créditos sin gastar ya no están en su cuenta.'}`)}
       ${refund ? toPay : p('No había pagado nada o ya lo había usado todo. No tienes que hacer nada.')}`;
  const reply = form && w.email ? `${p('Si ves que usa Nokfi para su negocio, la ley no le da este derecho. Puedes responder a este mismo email (le llega a esa persona) con esto:')}<p style="color:#F5F5F5;line-height:1.6;border-left:2px solid #10B981;padding-left:12px;">${escapeHtml(REPLY)}</p>` : '';
  return dispatch({ to: process.env.OPS_EMAIL || 'admin@nokfi.app', subject: title, html: baseTemplate({ title, bodyHtml: `${h2(title)}${body}${reply}`, canReply: !!w.email }), ...(w.email ? { replyTo: w.email } : {}) });
}

/** Una línea en el informe diario, sin datos personales. */
function reportLine(w, today) {
  const refund = refundOf(w), what = refund === null ? 'falta calcular la devolución (Stripe no contesta)' : `faltan por devolver ${eur(refund, 'es')} en Stripe`;
  return `Desistimiento ${w.reference}: ${what}, ${today > w.refund_by ? 'el plazo acabó' : 'hasta'} el ${day(w.refund_by, 'es')}`;
}

module.exports = { langOf, sendAck, sendOwnerNotice, keyEmailNote, legalInfo, reportLine, LANGS: Object.keys(T) };
