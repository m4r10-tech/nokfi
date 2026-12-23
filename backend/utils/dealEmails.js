/**
 * utils/dealEmails.js — S22: emails de los presupuestos que se aceptan con un enlace. Seis idiomas.
 * Al cliente: con el aspecto de una factura (manda la empresa). Al dueño: con la plantilla de Nokfi.
 */
'use strict';

const { dispatch, baseTemplate, escapeHtml, headerName, LOCALES, APP_URL } = require('./mailer');

const CUSTOMER = {
  es: {
    hello: (n) => `Hola${n ? ` ${n}` : ''}:`, thanks: 'Un saludo,', see: 'Ver el presupuesto', footer: (c) => `Este email lo envía ${c} a través de Nokfi. Si tienes cualquier duda, responde a este mensaje.`,
    link: 'También puedes verlo y aceptarlo desde aquí, sin crear ninguna cuenta:', linkBtn: 'Ver y responder',
    accepted: { subject: 'Has aceptado el presupuesto {n} de {company}', body: 'Este email confirma que {name} aceptó el presupuesto {n} el {at}. Total, con impuestos: {total}. Lo tienes adjunto en PDF.', start: 'Lo que pediste al aceptar:' },
    dep: 'Para empezar hace falta la señal: {amount} por transferencia, como muy tarde el {due}.', iban: 'IBAN: {iban}', concept: 'Concepto: {n}', notInvoice: 'Esto no es una factura: la recibirás cuando llegue el pago.', rest: 'El resto, {rest}, se paga con la factura final.',
    withdrawn: { subject: 'Acuse de recibo: has desistido del presupuesto {n}', body: 'Hemos recibido tu desistimiento. Esto es lo que enviaste:', lines: ['Contrato: presupuesto {n} de {company}, aceptado el {acceptedAt}', 'Nombre: {name}', 'Email para la confirmación: {email}', 'Declaración: «Desisto de este contrato»', 'Presentado el {at}'], refund: '{company} te devolverá lo que hayas pagado, como muy tarde el {refundBy}.' },
    offer_yes: { subject: '{company} acepta tu precio para el presupuesto {n}', body: '{company} ha dicho que sí a tu propuesta: {total}, con impuestos. Entra para aceptarlo. Puedes hacerlo hasta el {until}.' },
    offer_no: { subject: 'Sobre tu propuesta para el presupuesto {n}', body: '{company} no puede bajar a {total}. El presupuesto sigue en pie con las opciones que ya has visto, hasta el {until}.' },
    deposit_late: { subject: 'Falta la señal del presupuesto {n}', body: 'Aún no nos ha llegado la señal del presupuesto {n}: {amount}. La esperábamos el {due}. Si ya la has enviado, no hagas caso de este mensaje.' }
  },
  en: {
    hello: (n) => `Hello${n ? ` ${n}` : ''},`, thanks: 'Kind regards,', see: 'View the quote', footer: (c) => `This email is sent by ${c} via Nokfi. If you have any questions, just reply to this message.`,
    link: 'You can also view and accept it here, without creating an account:', linkBtn: 'View and reply',
    accepted: { subject: 'You have accepted quote {n} from {company}', body: 'This email confirms that {name} accepted quote {n} on {at}. Total, taxes included: {total}. It is attached as a PDF.', start: 'What you requested when accepting:' },
    dep: 'A deposit is needed to get started: {amount} by bank transfer, by {due} at the latest.', iban: 'IBAN: {iban}', concept: 'Reference: {n}', notInvoice: 'This is not an invoice: you will receive it once the payment arrives.', rest: 'The remaining {rest} is paid with the final invoice.',
    withdrawn: { subject: 'Acknowledgement: you have withdrawn from quote {n}', body: 'We have received your withdrawal. This is what you sent:', lines: ['Contract: quote {n} from {company}, accepted on {acceptedAt}', 'Name: {name}', 'Email for the confirmation: {email}', 'Statement: “I withdraw from this contract”', 'Submitted on {at}'], refund: '{company} will refund what you have paid by {refundBy} at the latest.' },
    offer_yes: { subject: '{company} accepts your price for quote {n}', body: '{company} has said yes to your proposal: {total}, taxes included. Open it to accept. You can do so until {until}.' },
    offer_no: { subject: 'About your proposal for quote {n}', body: '{company} cannot go down to {total}. The quote still stands with the options you have already seen, until {until}.' },
    deposit_late: { subject: 'The deposit for quote {n} is missing', body: 'We have not received the deposit for quote {n} yet: {amount}. We expected it on {due}. If you have already sent it, please ignore this message.' }
  },
  fr: {
    hello: (n) => `Bonjour${n ? ` ${n}` : ''},`, thanks: 'Cordialement,', see: 'Voir le devis', footer: (c) => `Cet email est envoyé par ${c} via Nokfi. Pour toute question, répondez simplement à ce message.`,
    link: 'Vous pouvez aussi le consulter et l’accepter ici, sans créer de compte :', linkBtn: 'Voir et répondre',
    accepted: { subject: 'Vous avez accepté le devis {n} de {company}', body: 'Cet email confirme que {name} a accepté le devis {n} le {at}. Total, taxes comprises : {total}. Vous le trouverez ci-joint en PDF.', start: 'Ce que vous avez demandé en acceptant :' },
    dep: 'Pour commencer, un acompte est nécessaire : {amount} par virement, au plus tard le {due}.', iban: 'IBAN : {iban}', concept: 'Référence : {n}', notInvoice: 'Ceci n’est pas une facture : vous la recevrez à l’arrivée du paiement.', rest: 'Le solde, {rest}, se paie avec la facture finale.',
    withdrawn: { subject: 'Accusé de réception : vous vous êtes rétracté du devis {n}', body: 'Nous avons bien reçu votre rétractation. Voici ce que vous avez envoyé :', lines: ['Contrat : devis {n} de {company}, accepté le {acceptedAt}', 'Nom : {name}', 'Email pour la confirmation : {email}', 'Déclaration : « Je me rétracte de ce contrat »', 'Envoyé le {at}'], refund: '{company} vous remboursera ce que vous avez payé au plus tard le {refundBy}.' },
    offer_yes: { subject: '{company} accepte votre prix pour le devis {n}', body: '{company} a dit oui à votre proposition : {total}, taxes comprises. Ouvrez le devis pour l’accepter, jusqu’au {until}.' },
    offer_no: { subject: 'À propos de votre proposition pour le devis {n}', body: '{company} ne peut pas descendre à {total}. Le devis reste valable avec les options déjà vues, jusqu’au {until}.' },
    deposit_late: { subject: 'L’acompte du devis {n} n’est pas arrivé', body: 'Nous n’avons pas encore reçu l’acompte du devis {n} : {amount}. Nous l’attendions le {due}. Si vous l’avez déjà envoyé, ne tenez pas compte de ce message.' }
  },
  de: {
    hello: (n) => `Hallo${n ? ` ${n}` : ''},`, thanks: 'Mit freundlichen Grüßen', see: 'Angebot ansehen', footer: (c) => `Diese E-Mail wird von ${c} über Nokfi gesendet. Bei Fragen antworten Sie einfach auf diese Nachricht.`,
    link: 'Sie können es auch hier ansehen und annehmen, ohne ein Konto anzulegen:', linkBtn: 'Ansehen und antworten',
    accepted: { subject: 'Sie haben das Angebot {n} von {company} angenommen', body: 'Diese E-Mail bestätigt, dass {name} das Angebot {n} am {at} angenommen hat. Gesamtbetrag inkl. Steuern: {total}. Sie finden es als PDF im Anhang.', start: 'Was Sie bei der Annahme verlangt haben:' },
    dep: 'Zum Start ist eine Anzahlung nötig: {amount} per Überweisung, spätestens am {due}.', iban: 'IBAN: {iban}', concept: 'Verwendungszweck: {n}', notInvoice: 'Dies ist keine Rechnung: Sie erhalten sie, sobald die Zahlung eingegangen ist.', rest: 'Der Rest, {rest}, wird mit der Schlussrechnung bezahlt.',
    withdrawn: { subject: 'Eingangsbestätigung: Widerruf zum Angebot {n}', body: 'Wir haben Ihren Widerruf erhalten. Das haben Sie gesendet:', lines: ['Vertrag: Angebot {n} von {company}, angenommen am {acceptedAt}', 'Name: {name}', 'E-Mail für die Bestätigung: {email}', 'Erklärung: „Ich widerrufe diesen Vertrag“', 'Eingegangen am {at}'], refund: '{company} erstattet Ihnen Ihre Zahlungen spätestens am {refundBy}.' },
    offer_yes: { subject: '{company} akzeptiert Ihren Preis für das Angebot {n}', body: '{company} hat Ihrem Vorschlag zugestimmt: {total} inkl. Steuern. Öffnen Sie das Angebot, um es anzunehmen. Das geht bis zum {until}.' },
    offer_no: { subject: 'Zu Ihrem Vorschlag für das Angebot {n}', body: '{company} kann nicht auf {total} heruntergehen. Das Angebot gilt weiterhin mit den Optionen, die Sie schon gesehen haben, bis zum {until}.' },
    deposit_late: { subject: 'Die Anzahlung für das Angebot {n} fehlt', body: 'Die Anzahlung für das Angebot {n} ist noch nicht eingegangen: {amount}. Wir hatten sie am {due} erwartet. Falls Sie bereits überwiesen haben, ignorieren Sie diese Nachricht bitte.' }
  },
  it: {
    hello: (n) => `Buongiorno${n ? ` ${n}` : ''},`, thanks: 'Cordiali saluti,', see: 'Vedere il preventivo', footer: (c) => `Questa email è inviata da ${c} tramite Nokfi. Per qualsiasi domanda, rispondi a questo messaggio.`,
    link: 'Si può anche vedere e accettare qui, senza creare un account:', linkBtn: 'Vedere e rispondere',
    accepted: { subject: 'Preventivo {n} di {company} accettato', body: 'Questa email conferma che {name} ha accettato il preventivo {n} il {at}. Totale, imposte incluse: {total}. È allegato in PDF.', start: 'Che cosa è stato richiesto all’accettazione:' },
    dep: 'Per iniziare serve l’acconto: {amount} con bonifico, al più tardi il {due}.', iban: 'IBAN: {iban}', concept: 'Causale: {n}', notInvoice: 'Questa non è una fattura: arriverà quando riceveremo il pagamento.', rest: 'Il resto, {rest}, si paga con la fattura finale.',
    withdrawn: { subject: 'Avviso di ricevimento: recesso dal preventivo {n}', body: 'Abbiamo ricevuto il recesso. Ecco che cosa è stato inviato:', lines: ['Contratto: preventivo {n} di {company}, accettato il {acceptedAt}', 'Nome: {name}', 'Email per la conferma: {email}', 'Dichiarazione: «Recedo da questo contratto»', 'Inviato il {at}'], refund: '{company} rimborserà quanto pagato al più tardi il {refundBy}.' },
    offer_yes: { subject: '{company} accetta il prezzo proposto per il preventivo {n}', body: '{company} ha detto sì alla proposta: {total}, imposte incluse. Si può accettare dal link, fino al {until}.' },
    offer_no: { subject: 'Sulla proposta per il preventivo {n}', body: '{company} non può scendere a {total}. Il preventivo resta valido con le opzioni già viste, fino al {until}.' },
    deposit_late: { subject: 'Manca l’acconto del preventivo {n}', body: 'Non abbiamo ancora ricevuto l’acconto del preventivo {n}: {amount}. Lo aspettavamo il {due}. Se il pagamento è già partito, ignora questo messaggio.' }
  },
  pl: {
    hello: (n) => `Dzień dobry${n ? ` ${n}` : ''},`, thanks: 'Z poważaniem', see: 'Zobacz ofertę', footer: (c) => `Ten e-mail wysyła ${c} za pośrednictwem Nokfi. W razie pytań po prostu odpowiedz na tę wiadomość.`,
    link: 'Ofertę można też zobaczyć i zaakceptować tutaj, bez zakładania konta:', linkBtn: 'Zobacz i odpowiedz',
    accepted: { subject: 'Oferta {n} od {company} zaakceptowana', body: 'Ta wiadomość potwierdza, że {name} zaakceptował(a) ofertę {n} dnia {at}. Razem z podatkami: {total}. Oferta jest w załączniku PDF.', start: 'Żądanie złożone przy akceptacji:' },
    dep: 'Aby zacząć, potrzebna jest zaliczka: {amount} przelewem, najpóźniej {due}.', iban: 'IBAN: {iban}', concept: 'Tytuł przelewu: {n}', notInvoice: 'To nie jest faktura: wyślemy ją po otrzymaniu płatności.', rest: 'Pozostałą kwotę, {rest}, płaci się na podstawie faktury końcowej.',
    withdrawn: { subject: 'Potwierdzenie otrzymania: odstąpienie od oferty {n}', body: 'Otrzymaliśmy odstąpienie od umowy. Oto przesłana treść:', lines: ['Umowa: oferta {n} od {company}, zaakceptowana {acceptedAt}', 'Imię i nazwisko: {name}', 'E-mail do potwierdzenia: {email}', 'Oświadczenie: „Odstępuję od tej umowy”', 'Złożono {at}'], refund: '{company} zwróci wpłacone kwoty najpóźniej {refundBy}.' },
    offer_yes: { subject: '{company} akceptuje proponowaną cenę oferty {n}', body: '{company} zgadza się na propozycję: {total} z podatkami. Ofertę można zaakceptować pod linkiem do {until}.' },
    offer_no: { subject: 'W sprawie propozycji do oferty {n}', body: '{company} nie może zejść do {total}. Oferta pozostaje ważna z opcjami już pokazanymi, do {until}.' },
    deposit_late: { subject: 'Brakuje zaliczki do oferty {n}', body: 'Nie otrzymaliśmy jeszcze zaliczki do oferty {n}: {amount}. Oczekiwaliśmy jej {due}. Jeśli przelew został już wysłany, prosimy zignorować tę wiadomość.' }
  }
};

const OWNER = {
  es: {
    cta: 'Abrir el presupuesto',
    accepted: { subject: '{name} ha aceptado el presupuesto {n}: {total}', body: '{name} ({email}) lo aceptó el {at}.', dep: 'Te debe una señal de {amount}, como muy tarde el {due}. Cuando llegue, márcala en el presupuesto y Nokfi hará su factura.', wait: 'Es un particular y no ha pedido que empieces ya: no empieces hasta el {start}.', started: 'Es un particular y ha pedido que empieces antes de que acaben sus 14 días para echarse atrás.' },
    withdrawn: { subject: '{name} se ha echado atrás: presupuesto {n}', body: '{name} ({email}) desistió el {at}, dentro de su plazo. El presupuesto ya no se puede facturar.', refund: 'Devuélvele lo que te haya pagado, como muy tarde el {refundBy}, por el mismo medio que usó.', paid: 'Tienes facturada y cobrada su señal: {amount}, factura {invoice}. Después de devolverla, rectifica esa factura.', invoiced: 'Ya habías hecho la factura {invoice}: tendrás que rectificarla.', part: 'Pidió que empezaras antes de los 14 días: puedes cobrarle la parte que ya hayas hecho.', noPart: 'No pidió que empezaras antes, así que no puedes cobrarle nada de lo ya hecho.', goods: 'Puedes esperar a recibir el producto, o la prueba de que lo ha enviado, antes de devolver el dinero.' }
  },
  en: {
    cta: 'Open the quote',
    accepted: { subject: '{name} has accepted quote {n}: {total}', body: '{name} ({email}) accepted it on {at}.', dep: 'They owe you a deposit of {amount}, by {due} at the latest. When it arrives, mark it on the quote and Nokfi will issue its invoice.', wait: 'They are a private customer and have not asked you to start right away: do not start until {start}.', started: 'They are a private customer and have asked you to start before their 14-day withdrawal period ends.' },
    withdrawn: { subject: '{name} has withdrawn: quote {n}', body: '{name} ({email}) withdrew on {at}, within the time allowed. The quote can no longer be invoiced.', refund: 'Refund what they have paid you by {refundBy} at the latest, using the same payment method.', paid: 'Their deposit is invoiced and collected: {amount}, invoice {invoice}. After refunding it, issue a corrective invoice.', invoiced: 'You had already issued invoice {invoice}: you will need to correct it.', part: 'They asked you to start before the 14 days: you can charge for the part already done.', noPart: 'They did not ask you to start early, so you cannot charge for anything already done.', goods: 'You can wait until you receive the goods, or proof that they have been sent back, before refunding.' }
  },
  fr: {
    cta: 'Ouvrir le devis',
    accepted: { subject: '{name} a accepté le devis {n} : {total}', body: '{name} ({email}) l’a accepté le {at}.', dep: 'Un acompte de {amount} est attendu, au plus tard le {due}. À son arrivée, indiquez-le dans le devis et Nokfi établira sa facture.', wait: 'C’est un particulier et il n’a pas demandé que vous commenciez tout de suite : ne commencez pas avant le {start}.', started: 'C’est un particulier et il a demandé que vous commenciez avant la fin de ses 14 jours de rétractation.' },
    withdrawn: { subject: '{name} s’est rétracté : devis {n}', body: '{name} ({email}) s’est rétracté le {at}, dans le délai. Le devis ne peut plus être facturé.', refund: 'Remboursez ce qui vous a été payé au plus tard le {refundBy}, par le même moyen de paiement.', paid: 'Son acompte est facturé et encaissé : {amount}, facture {invoice}. Après le remboursement, rectifiez cette facture.', invoiced: 'Vous aviez déjà émis la facture {invoice} : il faudra la rectifier.', part: 'Le client avait demandé que vous commenciez avant les 14 jours : vous pouvez facturer la partie déjà réalisée.', noPart: 'Le client n’avait pas demandé de commencer plus tôt : vous ne pouvez rien facturer de ce qui est déjà fait.', goods: 'Vous pouvez attendre de recevoir le bien, ou la preuve de son renvoi, avant de rembourser.' }
  },
  de: {
    cta: 'Angebot öffnen',
    accepted: { subject: '{name} hat das Angebot {n} angenommen: {total}', body: '{name} ({email}) hat es am {at} angenommen.', dep: 'Eine Anzahlung von {amount} ist fällig, spätestens am {due}. Sobald sie da ist, markiere sie im Angebot und Nokfi erstellt die Rechnung dazu.', wait: 'Es ist ein Privatkunde, der keinen sofortigen Beginn verlangt hat: Fang nicht vor dem {start} an.', started: 'Es ist ein Privatkunde, der einen Beginn vor Ablauf der 14-tägigen Widerrufsfrist verlangt hat.' },
    withdrawn: { subject: '{name} hat widerrufen: Angebot {n}', body: '{name} ({email}) hat am {at} fristgerecht widerrufen. Das Angebot kann nicht mehr abgerechnet werden.', refund: 'Erstatte alles, was dir bezahlt wurde, spätestens am {refundBy}, auf demselben Zahlungsweg.', paid: 'Die Anzahlung ist abgerechnet und bezahlt: {amount}, Rechnung {invoice}. Korrigiere diese Rechnung nach der Erstattung.', invoiced: 'Du hattest schon die Rechnung {invoice} ausgestellt: Du musst sie korrigieren.', part: 'Es wurde ein Beginn vor Ablauf der 14 Tage verlangt: Du kannst den bereits erbrachten Teil berechnen.', noPart: 'Es wurde kein früherer Beginn verlangt: Du kannst nichts von dem berechnen, was schon erledigt ist.', goods: 'Du kannst mit der Erstattung warten, bis die Ware oder der Nachweis der Rücksendung da ist.' }
  },
  it: {
    cta: 'Apri il preventivo',
    accepted: { subject: '{name} ha accettato il preventivo {n}: {total}', body: '{name} ({email}) lo ha accettato il {at}.', dep: 'Ti deve un acconto di {amount}, al più tardi il {due}. Quando arriva, segnalo nel preventivo e Nokfi farà la sua fattura.', wait: 'È un privato e non ha chiesto di iniziare subito: non iniziare prima del {start}.', started: 'È un privato e ha chiesto di iniziare prima della fine dei suoi 14 giorni per recedere.' },
    withdrawn: { subject: '{name} ha receduto: preventivo {n}', body: '{name} ({email}) ha receduto il {at}, entro il termine. Il preventivo non si può più fatturare.', refund: 'Restituisci quanto ti ha pagato al più tardi il {refundBy}, con lo stesso mezzo di pagamento.', paid: 'Il suo acconto è fatturato e incassato: {amount}, fattura {invoice}. Dopo averlo restituito, rettifica quella fattura.', invoiced: 'Avevi già emesso la fattura {invoice}: dovrai rettificarla.', part: 'Aveva chiesto di iniziare prima dei 14 giorni: puoi far pagare la parte già eseguita.', noPart: 'Non aveva chiesto di iniziare prima, quindi non puoi far pagare nulla di ciò che hai già fatto.', goods: 'Puoi aspettare di ricevere il bene, o la prova che è stato rispedito, prima di restituire il denaro.' }
  },
  pl: {
    cta: 'Otwórz ofertę',
    accepted: { subject: 'Oferta {n} zaakceptowana: {name}, {total}', body: 'Akceptacja: {name} ({email}), {at}.', dep: 'Należy Ci się zaliczka {amount}, najpóźniej {due}. Gdy dotrze, oznacz ją w ofercie, a Nokfi wystawi do niej fakturę.', wait: 'To klient indywidualny, który nie zażądał szybszego startu: nie zaczynaj przed {start}.', started: 'To klient indywidualny, który zażądał rozpoczęcia przed upływem 14 dni na odstąpienie.' },
    withdrawn: { subject: 'Odstąpienie od umowy: {name}, oferta {n}', body: 'Klient {name} ({email}) odstąpił od umowy {at}, w terminie. Tej oferty nie można już zafakturować.', refund: 'Zwróć wszystkie wpłaty najpóźniej {refundBy}, tą samą metodą płatności.', paid: 'Zaliczka jest zafakturowana i opłacona: {amount}, faktura {invoice}. Po zwrocie skoryguj tę fakturę.', invoiced: 'Faktura {invoice} była już wystawiona: trzeba ją skorygować.', part: 'Klient zażądał rozpoczęcia przed upływem 14 dni: możesz policzyć część już wykonaną.', noPart: 'Klient nie zażądał wcześniejszego rozpoczęcia, więc nie możesz policzyć niczego, co już zrobiono.', goods: 'Ze zwrotem możesz poczekać do otrzymania towaru lub dowodu jego odesłania.' }
  }
};

const langOf = (l) => (Object.hasOwn(CUSTOMER, l) ? l : 'es');
const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ').slice(0, 180);
const fmt = (lang) => ({
  eur: (n) => Number(n || 0).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR' }),
  day: (s) => new Date(`${s}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  // Con su zona: es la prueba de cuándo se aceptó o se desistió.
  at: (iso) => new Date(iso).toLocaleString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid', timeZoneName: 'short' })
});
/** data → textos ya con formato: los importes, las fechas y las horas, según el campo. */
function vars(lang, d) {
  const f = fmt(lang), out = {};
  for (const [k, v] of Object.entries(d)) out[k] = v === null || v === undefined ? '' : ['total', 'amount', 'rest'].includes(k) ? f.eur(v) : ['due', 'until', 'refundBy', 'start'].includes(k) ? f.day(v) : ['at', 'acceptedAt'].includes(k) ? f.at(v) : String(v);
  return out;
}
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const groupIban = (s) => String(s || '').replace(/(.{4})/g, '$1 ').trim();
const dealUrl = (token) => `${APP_URL}/app/presupuesto#${token}`;

/** Lo que se añade al email del presupuesto cuando va con enlace. */
const quoteLink = (lang, token) => ({ text: CUSTOMER[langOf(lang)].link, label: CUSTOMER[langOf(lang)].linkBtn, url: dealUrl(token) });

/**
 * Email al cliente. d = datos de la plantilla ({ n, company, name, … }).
 * token: enlace nuevo a su presupuesto · legal: [{ title, text }] que va al final · start: lo que pidió al aceptar
 */
function buildCustomerEmail({ lang: l, kind, d, token, legal = [], start = '' }) {
  const lang = langOf(l), tx = CUSTOMER[lang], k = tx[kind], v = vars(lang, { ...d, iban: groupIban(d.iban) });
  const subject = oneLine(fill(k.subject, v));
  const p = (txt, extra = '') => `<p style="margin:0 0 14px;line-height:1.6;${extra}">${escapeHtml(txt)}</p>`;
  const pay = d.amount && (kind === 'accepted' || kind === 'deposit_late');
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><title>${escapeHtml(subject)}</title></head>
  <body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1f2328;font-size:15px;">
    <div style="max-width:560px;margin:0 auto;padding:32px 24px;">
      ${p(tx.hello(d.name))}
      ${p(fill(k.body, v))}
      ${kind === 'withdrawn' ? `<ul style="margin:0 0 14px;padding-left:20px;line-height:1.6;">${k.lines.map(x => `<li>${escapeHtml(fill(x, v))}</li>`).join('')}</ul>${p(fill(k.refund, v))}` : ''}
      ${pay ? `<div style="border:1px solid #d0d7de;border-radius:8px;padding:14px 16px;margin:0 0 14px;">
        ${kind === 'accepted' ? p(fill(tx.dep, v)) : ''}<p style="margin:0;line-height:1.7;">${escapeHtml(fill(tx.iban, v))}<br>${escapeHtml(fill(tx.concept, v))}</p>
        ${p(tx.notInvoice, 'color:#57606a;font-size:13px;margin:10px 0 0;')}</div>${kind === 'accepted' && d.rest ? p(fill(tx.rest, v)) : ''}` : ''}
      ${start ? `${p(tx.accepted.start, 'margin-bottom:4px;')}${p(`«${start}»`)}` : ''}
      ${token ? `<p style="margin:20px 0;"><a href="${dealUrl(token)}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(tx.see)}</a></p>` : ''}
      <p style="margin:0 0 14px;line-height:1.6;">${escapeHtml(tx.thanks)}<br><strong>${escapeHtml(d.company)}</strong></p>
      ${legal.map(s => `<h3 style="font-size:14px;margin:18px 0 6px;">${escapeHtml(s.title)}</h3>${s.text.map(x => p(x, 'font-size:13px;margin-bottom:8px;')).join('')}`).join('')}
      ${p(tx.footer(d.company), 'color:#8b949e;font-size:12px;margin-top:28px;')}
    </div>
  </body></html>`;
  return { subject, html };
}
function sendCustomerEmail({ to, replyTo, attachments, ...o }) {
  const name = headerName(o.d.company);
  return dispatch({ to, replyTo, attachments, fromName: name ? `${name} (vía Nokfi)` : undefined, ...buildCustomerEmail(o) });
}

/** Email al dueño. `lines` = claves de los párrafos que tocan, en orden. */
function buildOwnerEmail({ lang: l, kind, d, lines = [], quoteId }) {
  const lang = langOf(l), tx = OWNER[lang], k = tx[kind], v = vars(lang, d), subject = oneLine(fill(k.subject, v));
  const p = (t) => `<p style="color:#c9c9c5;line-height:1.6;">${escapeHtml(t)}</p>`;
  return { subject, html: baseTemplate({ lang, title: subject, bodyHtml: `
      <h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(subject)}</h2>
      ${['body', ...lines].map(x => p(fill(k[x], v))).join('')}
      <p style="margin:24px 0;"><a href="${APP_URL}/app/finanzas/facturas/presupuestos?open=${quoteId}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(tx.cta)}</a></p>` }) };
}
const sendOwnerEmail = ({ to, ...o }) => dispatch({ to, ...buildOwnerEmail(o) });

module.exports = { CUSTOMER, OWNER, dealUrl, quoteLink, buildCustomerEmail, sendCustomerEmail, buildOwnerEmail, sendOwnerEmail };
