/**
 * utils/ownerEmails.js — S21: emails al dueño de la cuenta que piden su sí.
 * El envío y la plantilla son los de utils/mailer.js. Seis idiomas.
 */

'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');

const ACTIONS = {
  es: { add_ledger_entries: 'Añadir apuntes al libro', undo_agent_entry: 'Deshacer un apunte', mark_entry_paid: 'Marcar como cobrada o pagada', set_cash_balance: 'Actualizar el saldo de caja', issue_invoice: 'Emitir una factura', rectify_invoice: 'Emitir una factura rectificativa', cancel_invoice: 'Anular una factura', set_invoice_status: 'Cambiar el estado de una factura' },
  en: { add_ledger_entries: 'Add entries to the books', undo_agent_entry: 'Undo an entry', mark_entry_paid: 'Mark as collected or paid', set_cash_balance: 'Update the cash balance', issue_invoice: 'Issue an invoice', rectify_invoice: 'Issue a corrective invoice', cancel_invoice: 'Cancel an invoice', set_invoice_status: 'Change an invoice status' },
  fr: { add_ledger_entries: 'Ajouter des écritures au livre', undo_agent_entry: 'Annuler une écriture', mark_entry_paid: 'Marquer comme encaissée ou payée', set_cash_balance: 'Mettre à jour le solde de trésorerie', issue_invoice: 'Émettre une facture', rectify_invoice: 'Émettre une facture rectificative', cancel_invoice: 'Annuler une facture', set_invoice_status: "Changer le statut d'une facture" },
  de: { add_ledger_entries: 'Buchungen hinzufügen', undo_agent_entry: 'Buchung rückgängig machen', mark_entry_paid: 'Als bezahlt markieren', set_cash_balance: 'Kassenstand aktualisieren', issue_invoice: 'Rechnung ausstellen', rectify_invoice: 'Korrekturrechnung ausstellen', cancel_invoice: 'Rechnung stornieren', set_invoice_status: 'Rechnungsstatus ändern' },
  it: { add_ledger_entries: 'Aggiungere voci al registro', undo_agent_entry: 'Annullare una voce', mark_entry_paid: 'Segnare come incassata o pagata', set_cash_balance: 'Aggiornare il saldo di cassa', issue_invoice: 'Emettere una fattura', rectify_invoice: 'Emettere una fattura rettificativa', cancel_invoice: 'Annullare una fattura', set_invoice_status: 'Cambiare lo stato di una fattura' },
  pl: { add_ledger_entries: 'Dodanie wpisów do księgi', undo_agent_entry: 'Cofnięcie wpisu', mark_entry_paid: 'Oznaczenie jako zapłacone', set_cash_balance: 'Aktualizacja salda', issue_invoice: 'Wystawienie faktury', rectify_invoice: 'Wystawienie faktury korygującej', cancel_invoice: 'Anulowanie faktury', set_invoice_status: 'Zmiana statusu faktury' }
};
const APPROVAL = {
  es: { asks: (n) => `${n} te pide permiso`, agent: 'Tu agente', cta: 'Ver y decidir', how: 'El botón abre la petición. Nada se hace hasta que pulses «Aprobar»; si lo apruebas, Nokfi lo hace al momento.', until: (d) => `Puedes decidir hasta el ${d}.`, others: (n) => `Hay ${n} más esperando en Inicio.`, safe: 'Quien tenga este enlace puede decidir por ti: no reenvíes este email.', off: 'Puedes desactivar estos avisos en Desarrolladores › Agentes.' },
  en: { asks: (n) => `${n} is asking for your permission`, agent: 'Your agent', cta: 'View and decide', how: 'The button opens the request. Nothing happens until you press “Approve”; if you approve it, Nokfi does it right away.', until: (d) => `You can decide until ${d}.`, others: (n) => `${n} more waiting on your Home screen.`, safe: 'Anyone with this link can decide for you: do not forward this email.', off: 'You can turn these emails off in Developers › Agents.' },
  fr: { asks: (n) => `${n} vous demande la permission`, agent: 'Votre agent', cta: 'Voir et décider', how: 'Le bouton ouvre la demande. Rien ne se fait tant que vous n’appuyez pas sur « Approuver » ; si vous l’approuvez, Nokfi le fait aussitôt.', until: (d) => `Vous pouvez décider jusqu’au ${d}.`, others: (n) => `${n} de plus en attente dans l’Accueil.`, safe: 'Toute personne ayant ce lien peut décider à votre place : ne transférez pas cet email.', off: 'Vous pouvez désactiver ces emails dans Développeurs › Agents.' },
  de: { asks: (n) => `${n} bittet um deine Erlaubnis`, agent: 'Dein Agent', cta: 'Ansehen und entscheiden', how: 'Der Button öffnet die Anfrage. Es passiert nichts, bis du auf „Genehmigen“ klickst; dann erledigt Nokfi es sofort.', until: (d) => `Du kannst bis zum ${d} entscheiden.`, others: (n) => `${n} weitere warten auf der Startseite.`, safe: 'Wer diesen Link hat, kann für dich entscheiden: Leite diese E-Mail nicht weiter.', off: 'Du kannst diese E-Mails unter Entwickler › Agenten abschalten.' },
  it: { asks: (n) => `${n} ti chiede il permesso`, agent: 'Il tuo agente', cta: 'Vedi e decidi', how: 'Il pulsante apre la richiesta. Non succede nulla finché non premi «Approva»; se approvi, Nokfi lo fa subito.', until: (d) => `Puoi decidere fino al ${d}.`, others: (n) => `Altre ${n} in attesa nella Home.`, safe: 'Chi ha questo link può decidere al posto tuo: non inoltrare questa email.', off: 'Puoi disattivare queste email in Sviluppatori › Agenti.' },
  pl: { asks: (n) => `${n} prosi o Twoją zgodę`, agent: 'Twój agent', cta: 'Zobacz i zdecyduj', how: 'Przycisk otwiera prośbę. Nic się nie stanie, dopóki nie klikniesz „Zatwierdź”; po zatwierdzeniu Nokfi zrobi to od razu.', until: (d) => `Możesz zdecydować do ${d}.`, others: (n) => `Kolejne oczekujące na ekranie głównym: ${n}.`, safe: 'Każdy, kto ma ten link, może zdecydować za Ciebie: nie przesyłaj dalej tej wiadomości.', off: 'Możesz wyłączyć te wiadomości w sekcji Deweloperzy › Agenci.' }
};

const langOf = (l) => (APPROVAL[l] ? l : 'es');
const money = (lang) => (n) => Number(n || 0).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR' });
const day = (lang) => (s) => new Date(`${String(s).slice(0, 10)}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Datos de la petición en líneas cortas (mismo criterio que frontend/src/utils/agentSummary.js). */
function summaryLines(s, lang) {
  const eur = money(lang), date = day(lang);
  const item = (x) => String(x)
    .replace(/^([+−])(-?\d+(?:\.\d+)?) €(?= · )/, (_, sign, n) => eur(sign === '−' ? -Number(n) : Number(n)))
    .replace(/^(\S+ × .* · )(-?\d+(?:\.\d+)?) €$/, (_, head, n) => head + eur(Number(n)))
    .replace(/( · )(\d{4}-\d{2}-\d{2})$/, (_, dot, d) => dot + date(d));
  const hide = s?.items ? ['type', 'count', 'total'] : [];
  return Object.entries(s || {}).filter(([k, v]) => !hide.includes(k) && v !== null && v !== '' && v !== undefined).flatMap(([k, v]) => {
    if (Array.isArray(v)) return v.map(item);
    if (['total', 'total_with_vat', 'balance'].includes(k) && typeof v === 'number') return [eur(v)];
    if (k === 'paid_at') return [date(v)];
    if (/_id$/.test(k)) return [`#${v}`];
    return [String(v)];
  });
}

function buildApprovalEmail({ lang: l, approval: a, token, others = 0 }) {
  const lang = langOf(l), tx = APPROVAL[lang];
  const who = a.agent || tx.agent;
  const what = ACTIONS[lang][a.tool] || a.tool;
  const amount = typeof a.amount === 'number' ? ` · ${money(lang)(a.amount)}` : '';
  const url = `${APP_URL}/app/aprobar#${token}`;
  const p = (t, style = 'color:#c9c9c5;') => `<p style="${style}line-height:1.6;">${escapeHtml(t)}</p>`;
  const subject = `${who}: ${what}${amount}`.replace(/[\r\n]+/g, ' ').slice(0, 180);
  const html = baseTemplate({
    title: subject,
    bodyHtml: `
      <h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(tx.asks(who))}</h2>
      <div style="background:#0F0F0F;border:1px solid #2A2A28;border-radius:8px;padding:16px;color:#F5F5F5;line-height:1.6;">
        <strong>${escapeHtml(`${what}${amount}`)}</strong>
        ${summaryLines(a.summary, lang).slice(0, 20).map(x => `<div style="color:#c9c9c5;font-size:14px;">${escapeHtml(x)}</div>`).join('')}
      </div>
      <p style="margin:24px 0;"><a href="${url}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(tx.cta)}</a></p>
      ${p(tx.how)}
      ${p(`${tx.until(day(lang)(a.expires_at))}${others > 0 ? ` ${tx.others(others)}` : ''}`)}
      ${p(`${tx.safe} ${tx.off}`, 'color:#6b6b67;font-size:12px;')}
    `
  });
  return { subject, html };
}

const sendApprovalEmail = ({ to, ...o }) => dispatch({ to, ...buildApprovalEmail(o) });

module.exports = { ACTIONS, summaryLines, buildApprovalEmail, sendApprovalEmail };
