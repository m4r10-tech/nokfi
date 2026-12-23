/**
 * utils/awayEmails.js — S22 «Modo vacaciones»: lo que se escribe a la persona de confianza (aceptar) y al dueño
 * (ha dicho que no, la línea del día y el resumen de la vuelta). Seis idiomas; plurales con Intl.PluralRules.
 * Las peticiones que ella decide salen por utils/ownerEmails.js, como las del dueño.
 */
'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');
const { ACTIONS } = require('./ownerEmails');

const T = {
  es: {
    single: (a) => `el ${a}`, range: (a, b) => `del ${a} al ${b}`,
    n: { issued: ['{n} factura emitida', '{n} facturas emitidas'], claimed: ['{n} cobro reclamado', '{n} cobros reclamados'], sent: ['{n} factura enviada', '{n} facturas enviadas'], collected: ['{n} cobro recibido', '{n} cobros recibidos'], quarter: ['trimestre enviado', '{n} trimestres enviados'], quotes: ['{n} presupuesto aceptado', '{n} presupuestos aceptados'], agents: ['{n} cosa hecha por tus agentes', '{n} cosas hechas por tus agentes'],
      wait: ['Te espera 1 cosa.', 'Te esperan {n} cosas.'], them: ['{who} tiene 1 cosa por decidir.', '{who} tiene {n} cosas por decidir.'], issues: ['Hay 1 automatización que necesita que la mires.', 'Hay {n} automatizaciones que necesitan que las mires.'], more: ['Y 1 más.', 'Y {n} más.'] },
    ok: (w, n) => `${w} aprobó ${n}`, no: (w, n) => `${w} rechazó ${n}`, failed: (w, n) => `${w} aprobó ${n} que no se ha podido hacer`,
    day: (d, t, x) => `Día ${d} de ${t}: ${x}.`, nothing: 'hoy no ha pasado nada', until: (d) => `hasta el ${d}`, did: { ok: 'aprobada', no: 'rechazada', failed: 'aprobada, pero no se ha podido hacer' },
    waitTitle: 'Te espera', whoTitle: (w) => `Lo que decidió ${w}`, home: 'Abrir Inicio',
    pending: (w) => `${w} todavía no ha aceptado: mientras tanto, todo te llega a ti.`, declined: (w) => `${w} ha dicho que no puede: todo te llega a ti.`,
    dailyOff: 'Te lo enviamos cada tarde mientras dure el modo vacaciones. Puedes terminarlo cuando quieras en Automatizaciones.',
    invite: { subject: (o) => `${o} te pide que decidas en su nombre`, body: (o, r, c) => `${o} se va ${r} y te pide que decidas en su nombre en Nokfi: cobros, facturas y apuntes de hasta ${c} cada uno.`, hi: (n) => `Hola, ${n}:`, how: 'Nokfi es el programa con el que lleva su negocio. Si aceptas, te llegará un email por cada cosa y dirás sí o no. No necesitas cuenta. Podrás dejarlo cuando quieras.', cta: 'Ver y responder', safe: 'Tu dirección solo se usa para esto y se borra al terminar. No reenvíes este email: el enlace es solo para ti.' },
    declinedMail: { subject: (w) => `${w} no puede decidir por ti`, body: 'Todo te seguirá llegando a ti, como siempre.', planned: 'Aún puedes elegir a otra persona antes de irte.', cta: 'Abrir el modo vacaciones' },
    end: { subject: (r) => `Lo que ha pasado ${r}`, body: 'El modo vacaciones ha terminado.', nothing: 'No ha pasado nada en estos días.', wait0: 'No te espera nada.', restored: (l) => `Vuelve a estar como antes: ${l}.`, kept: (l) => `Lo cambiaste durante estos días y lo hemos dejado como lo pusiste: ${l}.`, access: (w) => `${w} ya no puede decidir nada y hemos borrado su email.` },
    recipe: { collect: 'reclamar cobros', send_invoice: 'enviar facturas', quarter_send: 'enviar el trimestre' }
  },
  en: {
    single: (a) => `on ${a}`, range: (a, b) => `from ${a} to ${b}`,
    n: { issued: ['{n} invoice issued', '{n} invoices issued'], claimed: ['{n} payment chased', '{n} payments chased'], sent: ['{n} invoice sent', '{n} invoices sent'], collected: ['{n} payment received', '{n} payments received'], quarter: ['quarter sent', '{n} quarters sent'], quotes: ['{n} quote accepted', '{n} quotes accepted'], agents: ['{n} thing done by your agents', '{n} things done by your agents'],
      wait: ['1 thing is waiting for you.', '{n} things are waiting for you.'], them: ['{who} has 1 thing to decide.', '{who} has {n} things to decide.'], issues: ['1 automation needs your attention.', '{n} automations need your attention.'], more: ['And 1 more.', 'And {n} more.'] },
    ok: (w, n) => `${w} approved ${n}`, no: (w, n) => `${w} rejected ${n}`, failed: (w, n) => `${w} approved ${n} that could not be done`,
    day: (d, t, x) => `Day ${d} of ${t}: ${x}.`, nothing: 'nothing happened today', until: (d) => `until ${d}`, did: { ok: 'approved', no: 'rejected', failed: 'approved, but it could not be done' },
    waitTitle: 'Waiting for you', whoTitle: (w) => `What ${w} decided`, home: 'Open Home',
    pending: (w) => `${w} has not accepted yet: until then, everything comes to you.`, declined: (w) => `${w} said they can’t: everything comes to you.`,
    dailyOff: 'We send you this every evening while holiday mode is on. You can end it at any time in Automations.',
    invite: { subject: (o) => `${o} is asking you to decide on their behalf`, body: (o, r, c) => `${o} will be away ${r} and is asking you to decide on their behalf in Nokfi: payments, invoices and entries of up to ${c} each.`, hi: (n) => `Hi ${n},`, how: 'Nokfi is the software they run their business with. If you accept, you will get one email per item and say yes or no. You don’t need an account. You can stop whenever you like.', cta: 'View and reply', safe: 'Your address is only used for this and is deleted at the end. Do not forward this email: the link is only for you.' },
    declinedMail: { subject: (w) => `${w} can’t decide for you`, body: 'Everything will keep coming to you, as usual.', planned: 'You can still choose someone else before you leave.', cta: 'Open holiday mode' },
    end: { subject: (r) => `What happened ${r}`, body: 'Holiday mode has ended.', nothing: 'Nothing happened during these days.', wait0: 'Nothing is waiting for you.', restored: (l) => `Back to how it was: ${l}.`, kept: (l) => `You changed this during these days, so we left it as you set it: ${l}.`, access: (w) => `${w} can no longer decide anything and we have deleted their email.` },
    recipe: { collect: 'chasing payments', send_invoice: 'sending invoices', quarter_send: 'sending the quarter' }
  },
  fr: {
    single: (a) => `le ${a}`, range: (a, b) => `du ${a} au ${b}`,
    n: { issued: ['{n} facture émise', '{n} factures émises'], claimed: ['{n} impayé relancé', '{n} impayés relancés'], sent: ['{n} facture envoyée', '{n} factures envoyées'], collected: ['{n} encaissement reçu', '{n} encaissements reçus'], quarter: ['trimestre envoyé', '{n} trimestres envoyés'], quotes: ['{n} devis accepté', '{n} devis acceptés'], agents: ['{n} action faite par vos agents', '{n} actions faites par vos agents'],
      wait: ['1 chose vous attend.', '{n} choses vous attendent.'], them: ['{who} a 1 chose à décider.', '{who} a {n} choses à décider.'], issues: ['1 automatisation a besoin de votre attention.', '{n} automatisations ont besoin de votre attention.'], more: ['Et 1 de plus.', 'Et {n} de plus.'] },
    ok: (w, n) => `${w} a approuvé ${n}`, no: (w, n) => `${w} a refusé ${n}`, failed: (w, n) => `${w} a approuvé ${n} sans que cela puisse se faire`,
    day: (d, t, x) => `Jour ${d} sur ${t} : ${x}.`, nothing: 'rien ne s’est passé aujourd’hui', until: (d) => `jusqu’au ${d}`, did: { ok: 'approuvée', no: 'refusée', failed: 'approuvée, mais impossible à faire' },
    waitTitle: 'Vous attend', whoTitle: (w) => `Ce que ${w} a décidé`, home: 'Ouvrir l’Accueil',
    pending: (w) => `${w} n’a pas encore accepté : en attendant, tout vous arrive.`, declined: (w) => `${w} ne peut pas : tout vous arrive.`,
    dailyOff: 'Nous vous l’envoyons chaque soir tant que le mode vacances est actif. Vous pouvez l’arrêter quand vous voulez dans Automatisations.',
    invite: { subject: (o) => `${o} vous demande de décider en son nom`, body: (o, r, c) => `${o} s’absente ${r} et vous demande de décider en son nom dans Nokfi : encaissements, factures et écritures jusqu’à ${c} chacun.`, hi: (n) => `Bonjour ${n},`, how: 'Nokfi est le logiciel avec lequel cette personne gère son activité. Si vous acceptez, vous recevrez un email par demande et répondrez oui ou non. Pas besoin de compte. Vous pourrez arrêter quand vous voulez.', cta: 'Voir et répondre', safe: 'Votre adresse ne sert qu’à cela et sera supprimée à la fin. Ne transférez pas cet email : le lien est réservé à vous.' },
    declinedMail: { subject: (w) => `${w} ne peut pas décider pour vous`, body: 'Tout continuera à vous arriver, comme d’habitude.', planned: 'Vous pouvez encore choisir une autre personne avant de partir.', cta: 'Ouvrir le mode vacances' },
    end: { subject: (r) => `Ce qui s’est passé ${r}`, body: 'Le mode vacances est terminé.', nothing: 'Il ne s’est rien passé ces jours-ci.', wait0: 'Rien ne vous attend.', restored: (l) => `De nouveau comme avant : ${l}.`, kept: (l) => `Vous l’avez modifié pendant ces jours, nous l’avons laissé tel quel : ${l}.`, access: (w) => `${w} ne peut plus rien décider et son email a été supprimé.` },
    recipe: { collect: 'relancer les impayés', send_invoice: 'envoyer les factures', quarter_send: 'envoyer le trimestre' }
  },
  de: {
    single: (a) => `am ${a}`, range: (a, b) => `vom ${a} bis ${b}`,
    n: { issued: ['{n} Rechnung ausgestellt', '{n} Rechnungen ausgestellt'], claimed: ['{n} Zahlung angemahnt', '{n} Zahlungen angemahnt'], sent: ['{n} Rechnung gesendet', '{n} Rechnungen gesendet'], collected: ['{n} Zahlung erhalten', '{n} Zahlungen erhalten'], quarter: ['Quartal gesendet', '{n} Quartale gesendet'], quotes: ['{n} Angebot angenommen', '{n} Angebote angenommen'], agents: ['{n} Aufgabe von deinen Agenten erledigt', '{n} Aufgaben von deinen Agenten erledigt'],
      wait: ['1 Sache wartet auf dich.', '{n} Sachen warten auf dich.'], them: ['{who} muss noch 1 Sache entscheiden.', '{who} muss noch {n} Sachen entscheiden.'], issues: ['1 Automatisierung braucht deine Aufmerksamkeit.', '{n} Automatisierungen brauchen deine Aufmerksamkeit.'], more: ['Und 1 weitere.', 'Und {n} weitere.'] },
    ok: (w, n) => `${w} hat ${n} genehmigt`, no: (w, n) => `${w} hat ${n} abgelehnt`, failed: (w, n) => `${w} hat ${n} genehmigt, was nicht ausgeführt werden konnte`,
    day: (d, t, x) => `Tag ${d} von ${t}: ${x}.`, nothing: 'heute ist nichts passiert', until: (d) => `bis ${d}`, did: { ok: 'genehmigt', no: 'abgelehnt', failed: 'genehmigt, konnte aber nicht ausgeführt werden' },
    waitTitle: 'Wartet auf dich', whoTitle: (w) => `Was ${w} entschieden hat`, home: 'Startseite öffnen',
    pending: (w) => `${w} hat noch nicht zugesagt: Bis dahin kommt alles zu dir.`, declined: (w) => `${w} kann nicht: Alles kommt zu dir.`,
    dailyOff: 'Das schicken wir dir jeden Abend, solange der Urlaubsmodus läuft. Du kannst ihn jederzeit unter Automatisierungen beenden.',
    invite: { subject: (o) => `${o} bittet dich um Vertretung`, body: (o, r, c) => `${o} ist ${r} weg und bittet dich, in Nokfi zu vertreten: Zahlungen, Rechnungen und Buchungen bis jeweils ${c}.`, hi: (n) => `Hallo ${n},`, how: 'Nokfi ist die Software, mit der dieses Geschäft geführt wird. Wenn du zusagst, bekommst du pro Anfrage eine E-Mail und sagst Ja oder Nein. Du brauchst kein Konto. Du kannst jederzeit aufhören.', cta: 'Ansehen und antworten', safe: 'Deine Adresse wird nur dafür verwendet und am Ende gelöscht. Leite diese E-Mail nicht weiter: Der Link ist nur für dich.' },
    declinedMail: { subject: (w) => `${w} kann dich nicht vertreten`, body: 'Alles kommt weiterhin zu dir, wie immer.', planned: 'Du kannst vor der Abreise noch jemand anderen auswählen.', cta: 'Urlaubsmodus öffnen' },
    end: { subject: (r) => `Was ${r} passiert ist`, body: 'Der Urlaubsmodus ist beendet.', nothing: 'In diesen Tagen ist nichts passiert.', wait0: 'Nichts wartet auf dich.', restored: (l) => `Wieder wie vorher: ${l}.`, kept: (l) => `Das hast du in diesen Tagen geändert, deshalb bleibt es so: ${l}.`, access: (w) => `${w} kann nichts mehr entscheiden und die E-Mail-Adresse ist gelöscht.` },
    recipe: { collect: 'Zahlungen anmahnen', send_invoice: 'Rechnungen senden', quarter_send: 'Quartal senden' }
  },
  it: {
    single: (a) => (/^(8|11)\b/.test(a) ? `l’${a}` : `il ${a}`), range: (a, b) => `${/^(8|11)\b/.test(a) ? 'dall’' : 'dal '}${a} ${/^(8|11)\b/.test(b) ? 'all’' : 'al '}${b}`,
    n: { issued: ['{n} fattura emessa', '{n} fatture emesse'], claimed: ['{n} pagamento sollecitato', '{n} pagamenti sollecitati'], sent: ['{n} fattura inviata', '{n} fatture inviate'], collected: ['{n} incasso ricevuto', '{n} incassi ricevuti'], quarter: ['trimestre inviato', '{n} trimestri inviati'], quotes: ['{n} preventivo accettato', '{n} preventivi accettati'], agents: ['{n} cosa fatta dai tuoi agenti', '{n} cose fatte dai tuoi agenti'],
      wait: ['Ti aspetta 1 cosa.', 'Ti aspettano {n} cose.'], them: ['{who} ha 1 cosa da decidere.', '{who} ha {n} cose da decidere.'], issues: ['C’è 1 automazione da controllare.', 'Ci sono {n} automazioni da controllare.'], more: ['E un’altra.', 'E altre {n}.'] },
    ok: (w, n) => `${w} ne ha approvate ${n}`, no: (w, n) => `${w} ne ha rifiutate ${n}`, failed: (w, n) => `${w} ne ha approvate ${n} che non si sono potute fare`,
    day: (d, t, x) => `Giorno ${d} di ${t}: ${x}.`, nothing: 'oggi non è successo nulla', until: (d) => `entro il ${d}`, did: { ok: 'approvata', no: 'rifiutata', failed: 'approvata, ma non si è potuta fare' },
    waitTitle: 'Ti aspetta', whoTitle: (w) => `Cosa ha deciso ${w}`, home: 'Apri la Home',
    pending: (w) => `${w} non ha ancora accettato: nel frattempo arriva tutto a te.`, declined: (w) => `${w} ha detto che non può: arriva tutto a te.`,
    dailyOff: 'Te lo inviamo ogni sera finché dura la modalità vacanze. Puoi terminarla quando vuoi in Automazioni.',
    invite: { subject: (o) => `${o} ti chiede di decidere a nome suo`, body: (o, r, c) => `${o} sarà via ${r} e ti chiede di decidere a nome suo in Nokfi: incassi, fatture e voci fino a ${c} ciascuna.`, hi: (n) => `Ciao ${n},`, how: 'Nokfi è il programma con cui gestisce la sua attività. Se accetti, riceverai un’email per ogni richiesta e dirai sì o no. Non ti serve un account. Potrai smettere quando vuoi.', cta: 'Vedi e rispondi', safe: 'Il tuo indirizzo si usa solo per questo e alla fine viene cancellato. Non inoltrare questa email: il link è solo per te.' },
    declinedMail: { subject: (w) => `${w} non può decidere per te`, body: 'Continuerà ad arrivare tutto a te, come sempre.', planned: 'Puoi ancora scegliere un’altra persona prima di partire.', cta: 'Apri la modalità vacanze' },
    end: { subject: (r) => `Cosa è successo ${r}`, body: 'La modalità vacanze è terminata.', nothing: 'In questi giorni non è successo nulla.', wait0: 'Non ti aspetta nulla.', restored: (l) => `Di nuovo come prima: ${l}.`, kept: (l) => `L’hai cambiato in questi giorni e l’abbiamo lasciato così: ${l}.`, access: (w) => `${w} non può più decidere nulla e abbiamo cancellato la sua email.` },
    recipe: { collect: 'sollecitare i pagamenti', send_invoice: 'inviare le fatture', quarter_send: 'inviare il trimestre' }
  },
  pl: {
    single: (a) => a, range: (a, b) => `od ${a} do ${b}`,
    n: { issued: ['{n} wystawiona faktura', '{n} wystawione faktury', '{n} wystawionych faktur'], claimed: ['{n} przypomnienie o płatności', '{n} przypomnienia o płatności', '{n} przypomnień o płatności'], sent: ['{n} wysłana faktura', '{n} wysłane faktury', '{n} wysłanych faktur'], collected: ['{n} otrzymana płatność', '{n} otrzymane płatności', '{n} otrzymanych płatności'], quarter: ['wysłany kwartał', '{n} wysłane kwartały', '{n} wysłanych kwartałów'], quotes: ['{n} przyjęta oferta', '{n} przyjęte oferty', '{n} przyjętych ofert'], agents: ['{n} rzecz zrobiona przez agentów', '{n} rzeczy zrobione przez agentów', '{n} rzeczy zrobionych przez agentów'],
      wait: ['Czeka na Ciebie 1 sprawa.', 'Czekają na Ciebie {n} sprawy.', 'Czeka na Ciebie {n} spraw.'], them: ['{who} ma do rozstrzygnięcia 1 sprawę.', '{who} ma do rozstrzygnięcia {n} sprawy.', '{who} ma do rozstrzygnięcia {n} spraw.'], issues: ['1 automatyzacja wymaga Twojej uwagi.', '{n} automatyzacje wymagają Twojej uwagi.', '{n} automatyzacji wymaga Twojej uwagi.'], more: ['I jeszcze 1.', 'I jeszcze {n}.', 'I jeszcze {n}.'] },
    ok: (w, n) => `${w} – zatwierdzone: ${n}`, no: (w, n) => `${w} – odrzucone: ${n}`, failed: (w, n) => `${w} – zatwierdzone, ale niewykonane: ${n}`,
    day: (d, t, x) => `Dzień ${d} z ${t}: ${x}.`, nothing: 'dziś nic się nie wydarzyło', until: (d) => `do ${d}`, did: { ok: 'zatwierdzone', no: 'odrzucone', failed: 'zatwierdzone, ale nie udało się wykonać' },
    waitTitle: 'Czeka na Ciebie', whoTitle: (w) => `Decyzje: ${w}`, home: 'Otwórz ekran główny',
    pending: (w) => `${w} – jeszcze bez zgody: na razie wszystko trafia do Ciebie.`, declined: (w) => `${w} – odmowa: wszystko trafia do Ciebie.`,
    dailyOff: 'Wysyłamy to co wieczór, dopóki działa tryb urlopowy. Możesz go zakończyć w każdej chwili w sekcji Automatyzacje.',
    invite: { subject: (o) => `${o} prosi Cię o decyzje w swoim imieniu`, body: (o, r, c) => `${o} – nieobecność ${r}. To prośba o podejmowanie decyzji w Nokfi w imieniu tej osoby: płatności, faktury i wpisy do ${c} każdy.`, hi: (n) => `Cześć ${n},`, how: 'Nokfi to program, w którym ta osoba prowadzi firmę. Jeśli się zgodzisz, dostaniesz e-mail o każdej sprawie i odpowiesz tak lub nie. Nie potrzebujesz konta. Możesz zrezygnować w każdej chwili.', cta: 'Zobacz i odpowiedz', safe: 'Twój adres służy tylko do tego i na koniec zostanie usunięty. Nie przesyłaj dalej tej wiadomości: link jest tylko dla Ciebie.' },
    declinedMail: { subject: (w) => `${w} nie może decydować za Ciebie`, body: 'Wszystko nadal będzie trafiać do Ciebie, jak zawsze.', planned: 'Przed wyjazdem możesz jeszcze wybrać inną osobę.', cta: 'Otwórz tryb urlopowy' },
    end: { subject: (r) => `Co się wydarzyło ${r}`, body: 'Tryb urlopowy się zakończył.', nothing: 'W tych dniach nic się nie wydarzyło.', wait0: 'Nic na Ciebie nie czeka.', restored: (l) => `Znów tak jak wcześniej: ${l}.`, kept: (l) => `Te ustawienia zmieniono w tym czasie, więc zostają bez zmian: ${l}.`, access: (w) => `${w} nie może już o niczym decydować, a adres e-mail został usunięty.` },
    recipe: { collect: 'przypomnienia o płatnościach', send_invoice: 'wysyłanie faktur', quarter_send: 'wysyłanie kwartału' }
  }
};

const langOf = (l) => (Object.hasOwn(T, l) ? l : 'es');
const money = (lang) => (v) => Number(v || 0).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
function count(lang, key, n, who = '') {
  const f = T[lang].n[key], rule = new Intl.PluralRules(LOCALES[lang]).select(n), i = rule === 'one' ? 0 : f.length === 3 && rule === 'many' ? 2 : 1;
  return f[i].replace('{n}', n).replace('{who}', () => who);
}
const fmt = (lang, iso, o) => new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { timeZone: 'UTC', ...o });
const date = (lang, iso) => fmt(lang, iso, { day: 'numeric', month: 'long' }).replace(/^1(?= )/, lang === 'fr' ? '1er' : '1');
/** «del 1 al 15 de agosto»; si cambia el mes, «del 28 de julio al 3 de agosto». */
function rangeText(lang, from, until) {
  if (from === until) return T[lang].single(date(lang, from));
  const same = from.slice(0, 7) === until.slice(0, 7), d = Number(from.slice(8));
  return T[lang].range(same ? (lang === 'de' ? `${d}.` : lang === 'fr' && d === 1 ? '1er' : String(d)) : date(lang, from), date(lang, until));
}

/** «2 facturas emitidas (540 €), 1 cobro reclamado, Ana aprobó 1». `full`: también el importe de lo reclamado. */
function parts(lang, stats, decisions, who, full = false) {
  const eur = money(lang), tx = T[lang], out = [];
  for (const k of ['issued', 'claimed', 'sent', 'collected', 'quarter', 'quotes', 'agents']) {
    const v = stats[k], n = typeof v === 'number' ? v : v.n;
    if (n) out.push(`${count(lang, k, n)}${v.total && (full || k !== 'claimed') ? ` (${eur(v.total)})` : ''}`);
  }
  const by = { ok: decisions.filter(d => d.approve && d.done).length, no: decisions.filter(d => !d.approve).length, failed: decisions.filter(d => d.approve && !d.done).length };
  for (const k of ['ok', 'no', 'failed']) if (by[k]) out.push(tx[k](who, by[k]));
  return out;
}
const item = (lang, i, extra) => [ACTIONS[lang][i.tool], i.party, i.number, typeof i.amount === 'number' ? money(lang)(i.amount) : '', extra].filter(Boolean).join(' · ');
const MAX_ITEMS = 20;

const p = (t, style = 'color:#c9c9c5;') => `<p style="${style}line-height:1.6;">${escapeHtml(t)}</p>`;
const listHtml = (lang, title, lines) => (lines.length ? `<h3 style="color:#F5F5F5;font-size:15px;margin:20px 0 6px;">${escapeHtml(title)}</h3>${lines.slice(0, MAX_ITEMS).map(x => `<div style="color:#c9c9c5;font-size:14px;line-height:1.8;">${escapeHtml(x)}</div>`).join('')}${lines.length > MAX_ITEMS ? p(count(lang, 'more', lines.length - MAX_ITEMS)) : ''}` : '');
function build(lang, subject, title, body, cta, url, foot) {
  const s = subject.replace(/[\r\n]+/g, ' ').slice(0, 200);
  return { subject: s, html: baseTemplate({ lang, title: s, bodyHtml: `
      <h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(title)}</h2>
      ${body}
      <p style="margin:24px 0;"><a href="${url}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(cta)}</a></p>
      ${foot ? p(foot, 'color:#8f8f8b;font-size:12px;') : ''}` }) };
}
const HOME = `${APP_URL}/app/home`, PAGE = `${APP_URL}/app/automatizaciones/vacaciones`;

function buildInvite({ lang: l, owner, name, from, until, cap, token }) {
  const lang = langOf(l), tx = T[lang].invite;
  return build(lang, tx.subject(owner), tx.subject(owner), p(tx.hi(name)) + p(tx.body(owner, rangeText(lang, from, until), money(lang)(cap)), 'color:#F5F5F5;') + p(tx.how), tx.cta, `${APP_URL}/app/ausencia#${token}`, tx.safe);
}
function buildDeclined({ lang: l, name, planned, waiting }) {
  const lang = langOf(l), tx = T[lang].declinedMail;
  return build(lang, tx.subject(name), tx.subject(name), p(tx.body) + (planned ? p(tx.planned) : '') + (waiting ? p(count(lang, 'wait', waiting)) : ''), planned ? tx.cta : T[lang].home, planned ? PAGE : HOME);
}
function buildDaily({ lang: l, day, days, name, state, stats, decisions, waiting, issues }) {
  const lang = langOf(l), tx = T[lang], wait = waiting.you.length ? count(lang, 'wait', waiting.you.length) : '';
  const line = (full) => `${tx.day(day, days, parts(lang, stats, decisions, name, full).join(', ') || tx.nothing)}${wait ? ` ${wait}` : ''}`;
  const notes = [waiting.them ? count(lang, 'them', waiting.them, name) : '', state === 'pending' ? tx.pending(name) : state === 'declined' ? tx.declined(name) : '', issues ? count(lang, 'issues', issues) : ''].filter(Boolean);
  return build(lang, line(false), line(true), notes.map(x => p(x)).join('') + listHtml(lang, tx.waitTitle, waiting.you.map(i => item(lang, i, tx.until(date(lang, i.expires_at)))))
    + listHtml(lang, tx.whoTitle(name), decisions.map(d => item(lang, d, tx.did[!d.approve ? 'no' : d.done ? 'ok' : 'failed']))), tx.home, HOME, tx.dailyOff);
}
function buildSummary({ lang: l, from, until, name, stats, decisions, waiting, changes }) {
  const lang = langOf(l), tx = T[lang], e = tx.end, done = parts(lang, stats, decisions, name, true);
  const names = (end) => changes.filter(c => c.end === end).map(c => tx.recipe[c.recipe]).join(', '), restored = names('restored'), kept = names('kept');
  const title = e.subject(rangeText(lang, from, until));
  return build(lang, title, title, p(e.body) + (done.length ? done.map(x => `<div style="color:#F5F5F5;font-size:15px;line-height:1.8;">${escapeHtml(x)}</div>`).join('') : p(e.nothing, 'color:#F5F5F5;'))
    + p(waiting.length ? count(lang, 'wait', waiting.length) : e.wait0) + listHtml(lang, tx.waitTitle, waiting.map(i => item(lang, i, tx.until(date(lang, i.expires_at)))))
    + listHtml(lang, tx.whoTitle(name), decisions.map(d => item(lang, d, tx.did[!d.approve ? 'no' : d.done ? 'ok' : 'failed'])))
    + (restored ? p(e.restored(restored)) : '') + (kept ? p(e.kept(kept)) : ''), tx.home, HOME, name ? e.access(name) : '');
}

const sender = (make) => ({ to, ...o }) => dispatch({ to, ...make(o) });
module.exports = { T, buildInvite, buildDeclined, buildDaily, buildSummary, sendInvite: sender(buildInvite), sendDeclined: sender(buildDeclined), sendDaily: sender(buildDaily), sendSummary: sender(buildSummary) };
