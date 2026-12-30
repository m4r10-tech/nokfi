/**
 * utils/ownerEmails.js — S21: emails al dueño de la cuenta que piden su sí.
 * El envío y la plantilla son los de utils/mailer.js. Seis idiomas.
 */

'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');

const ACTIONS = {
  es: { add_ledger_entries: 'Añadir apuntes al libro', undo_agent_entry: 'Deshacer un apunte', mark_entry_paid: 'Marcar como cobrada o pagada', set_cash_balance: 'Actualizar el saldo de caja', issue_invoice: 'Emitir una factura', rectify_invoice: 'Emitir una factura rectificativa', cancel_invoice: 'Anular una factura', set_invoice_status: 'Cambiar el estado de una factura', auto_collect: 'Reclamar un cobro por email', auto_send_invoice: 'Enviar una factura al cliente', auto_issue: 'Emitir una factura que se repite', auto_issue_send: 'Emitir y enviar una factura que se repite', auto_quarter_send: 'Enviar el trimestre a la gestoría', deal_proposal: 'Precio que propone un cliente', auto_deal_mail: 'Reenviar un email de un presupuesto', auto_deal_deposit: 'Recordar a un cliente la señal', auto_goal_claim: 'Reclamar un cobro para tu meta', auto_goal_quote: 'Recordar un presupuesto para tu meta', update_ledger_entry: 'Cambiar un apunte del libro', save_customer: 'Guardar los datos de un cliente', send_invoice: 'Enviar una factura al cliente', request_upload: 'Subir un documento', attach_document: 'Guardar un documento con su apunte', create_quote: 'Crear un presupuesto', send_quote: 'Enviar un presupuesto al cliente', set_quote_status: 'Marcar un presupuesto', invoice_quote: 'Facturar un presupuesto', send_reminder: 'Recordar un cobro', ask_supplier_invoice: 'Pedir una factura a un proveedor', save_recurring_invoice: 'Repetir una factura' },
  en: { add_ledger_entries: 'Add entries to the books', undo_agent_entry: 'Undo an entry', mark_entry_paid: 'Mark as collected or paid', set_cash_balance: 'Update the cash balance', issue_invoice: 'Issue an invoice', rectify_invoice: 'Issue a corrective invoice', cancel_invoice: 'Cancel an invoice', set_invoice_status: 'Change an invoice status', auto_collect: 'Chase a payment by email', auto_send_invoice: 'Send an invoice to the customer', auto_issue: 'Issue a recurring invoice', auto_issue_send: 'Issue and send a recurring invoice', auto_quarter_send: 'Send the quarter to the accountant', deal_proposal: 'Price proposed by a customer', auto_deal_mail: 'Resend a quote email', auto_deal_deposit: 'Remind a customer about the deposit', auto_goal_claim: 'Chase a payment for your goal', auto_goal_quote: 'Follow up on a quote for your goal', update_ledger_entry: 'Change an entry in the books', save_customer: 'Save a customer’s details', send_invoice: 'Send an invoice to the customer', request_upload: 'Upload a document', attach_document: 'Save a document with its entry', create_quote: 'Create a quote', send_quote: 'Send a quote to the customer', set_quote_status: 'Mark a quote', invoice_quote: 'Invoice a quote', send_reminder: 'Remind a customer to pay', ask_supplier_invoice: 'Ask a supplier for an invoice', save_recurring_invoice: 'Repeat an invoice' },
  fr: { add_ledger_entries: 'Ajouter des écritures au livre', undo_agent_entry: 'Annuler une écriture', mark_entry_paid: 'Marquer comme encaissée ou payée', set_cash_balance: 'Mettre à jour le solde de trésorerie', issue_invoice: 'Émettre une facture', rectify_invoice: 'Émettre une facture rectificative', cancel_invoice: 'Annuler une facture', set_invoice_status: "Changer le statut d'une facture", auto_collect: 'Relancer un impayé par email', auto_send_invoice: 'Envoyer une facture au client', auto_issue: 'Émettre une facture récurrente', auto_issue_send: 'Émettre et envoyer une facture récurrente', auto_quarter_send: 'Envoyer le trimestre au comptable', deal_proposal: 'Prix proposé par un client', auto_deal_mail: 'Renvoyer un email de devis', auto_deal_deposit: 'Rappeler l’acompte à un client', auto_goal_claim: 'Relancer un paiement pour votre objectif', auto_goal_quote: 'Relancer un devis pour votre objectif', update_ledger_entry: 'Modifier une écriture du livre', save_customer: 'Enregistrer les données d’un client', send_invoice: 'Envoyer une facture au client', request_upload: 'Envoyer un document à Nokfi', attach_document: 'Enregistrer un document avec son écriture', create_quote: 'Créer un devis', send_quote: 'Envoyer un devis au client', set_quote_status: 'Marquer un devis', invoice_quote: 'Facturer un devis', send_reminder: 'Rappeler un paiement', ask_supplier_invoice: 'Demander une facture à un fournisseur', save_recurring_invoice: 'Répéter une facture' },
  de: { add_ledger_entries: 'Buchungen hinzufügen', undo_agent_entry: 'Buchung rückgängig machen', mark_entry_paid: 'Als bezahlt markieren', set_cash_balance: 'Kassenstand aktualisieren', issue_invoice: 'Rechnung ausstellen', rectify_invoice: 'Korrekturrechnung ausstellen', cancel_invoice: 'Rechnung stornieren', set_invoice_status: 'Rechnungsstatus ändern', auto_collect: 'Zahlung per E-Mail anmahnen', auto_send_invoice: 'Rechnung an den Kunden senden', auto_issue: 'Wiederkehrende Rechnung ausstellen', auto_issue_send: 'Wiederkehrende Rechnung ausstellen und senden', auto_quarter_send: 'Das Quartal an die Steuerberatung senden', deal_proposal: 'Preisvorschlag eines Kunden', auto_deal_mail: 'E-Mail zu einem Angebot erneut senden', auto_deal_deposit: 'Kunden an die Anzahlung erinnern', auto_goal_claim: 'Zahlung für dein Ziel anmahnen', auto_goal_quote: 'An ein Angebot für dein Ziel erinnern', update_ledger_entry: 'Buchung ändern', save_customer: 'Kundendaten speichern', send_invoice: 'Rechnung an den Kunden senden', request_upload: 'Beleg hochladen', attach_document: 'Beleg zur Buchung speichern', create_quote: 'Angebot erstellen', send_quote: 'Angebot an den Kunden senden', set_quote_status: 'Angebot markieren', invoice_quote: 'Angebot in Rechnung stellen', send_reminder: 'An eine Zahlung erinnern', ask_supplier_invoice: 'Rechnung bei einem Lieferanten anfordern', save_recurring_invoice: 'Rechnung wiederholen' },
  it: { add_ledger_entries: 'Aggiungere voci al registro', undo_agent_entry: 'Annullare una voce', mark_entry_paid: 'Segnare come incassata o pagata', set_cash_balance: 'Aggiornare il saldo di cassa', issue_invoice: 'Emettere una fattura', rectify_invoice: 'Emettere una fattura rettificativa', cancel_invoice: 'Annullare una fattura', set_invoice_status: 'Cambiare lo stato di una fattura', auto_collect: 'Sollecitare un pagamento via email', auto_send_invoice: 'Inviare una fattura al cliente', auto_issue: 'Emettere una fattura ricorrente', auto_issue_send: 'Emettere e inviare una fattura ricorrente', auto_quarter_send: 'Inviare il trimestre al commercialista', deal_proposal: 'Prezzo proposto da un cliente', auto_deal_mail: 'Rinviare un’email di un preventivo', auto_deal_deposit: 'Ricordare l’acconto a un cliente', auto_goal_claim: 'Sollecitare un pagamento per il tuo obiettivo', auto_goal_quote: 'Ricordare un preventivo per il tuo obiettivo', update_ledger_entry: 'Modificare una voce del registro', save_customer: 'Salvare i dati di un cliente', send_invoice: 'Inviare una fattura al cliente', request_upload: 'Caricare un documento', attach_document: 'Salvare un documento con la sua voce', create_quote: 'Creare un preventivo', send_quote: 'Inviare un preventivo al cliente', set_quote_status: 'Segnare un preventivo', invoice_quote: 'Fatturare un preventivo', send_reminder: 'Ricordare un pagamento', ask_supplier_invoice: 'Chiedere una fattura a un fornitore', save_recurring_invoice: 'Ripetere una fattura' },
  pl: { add_ledger_entries: 'Dodanie wpisów do księgi', undo_agent_entry: 'Cofnięcie wpisu', mark_entry_paid: 'Oznaczenie jako zapłacone', set_cash_balance: 'Aktualizacja salda', issue_invoice: 'Wystawienie faktury', rectify_invoice: 'Wystawienie faktury korygującej', cancel_invoice: 'Anulowanie faktury', set_invoice_status: 'Zmiana statusu faktury', auto_collect: 'Przypomnienie o płatności e-mailem', auto_send_invoice: 'Wysłanie faktury do klienta', auto_issue: 'Wystawienie faktury cyklicznej', auto_issue_send: 'Wystawienie i wysłanie faktury cyklicznej', auto_quarter_send: 'Wysłanie kwartału do biura rachunkowego', deal_proposal: 'Cena zaproponowana przez klienta', auto_deal_mail: 'Ponowne wysłanie e-maila o ofercie', auto_deal_deposit: 'Przypomnienie klientowi o zaliczce', auto_goal_claim: 'Przypomnienie o płatności dla Twojego celu', auto_goal_quote: 'Przypomnienie o ofercie dla Twojego celu', update_ledger_entry: 'Zmiana wpisu w księdze', save_customer: 'Zapisanie danych klienta', send_invoice: 'Wysłanie faktury do klienta', request_upload: 'Przesłanie dokumentu', attach_document: 'Zapisanie dokumentu przy wpisie', create_quote: 'Utworzenie oferty', send_quote: 'Wysłanie oferty do klienta', set_quote_status: 'Oznaczenie oferty', invoice_quote: 'Wystawienie faktury z oferty', send_reminder: 'Przypomnienie o płatności', ask_supplier_invoice: 'Prośba do dostawcy o fakturę', save_recurring_invoice: 'Powtarzanie faktury' }
};
const APPROVAL = {
  es: { asks: (n) => `${n} te pide permiso`, agent: 'Tu agente', cta: 'Ver y decidir', how: 'El botón abre la petición. Nada se hace hasta que pulses «Aprobar»; si lo apruebas, Nokfi lo hace al momento.', until: (d) => `Puedes decidir hasta el ${d}.`, others: (n) => `Hay ${n} más esperando en Inicio.`, safe: 'Quien tenga este enlace puede decidir por ti: no reenvíes este email.', off: 'Puedes desactivar estos avisos en Desarrolladores › Agentes.', offAuto: 'Puedes desactivar estos avisos en Automatizaciones.' },
  en: { asks: (n) => `${n} is asking for your permission`, agent: 'Your agent', cta: 'View and decide', how: 'The button opens the request. Nothing happens until you press “Approve”; if you approve it, Nokfi does it right away.', until: (d) => `You can decide until ${d}.`, others: (n) => `${n} more waiting on your Home screen.`, safe: 'Anyone with this link can decide for you: do not forward this email.', off: 'You can turn these emails off in Developers › Agents.', offAuto: 'You can turn these emails off in Automations.' },
  fr: { asks: (n) => `${n} vous demande la permission`, agent: 'Votre agent', cta: 'Voir et décider', how: 'Le bouton ouvre la demande. Rien ne se fait tant que vous n’appuyez pas sur « Approuver » ; si vous l’approuvez, Nokfi le fait aussitôt.', until: (d) => `Vous pouvez décider jusqu’au ${d}.`, others: (n) => `${n} de plus en attente dans l’Accueil.`, safe: 'Toute personne ayant ce lien peut décider à votre place : ne transférez pas cet email.', off: 'Vous pouvez désactiver ces emails dans Développeurs › Agents.', offAuto: 'Vous pouvez désactiver ces emails dans Automatisations.' },
  de: { asks: (n) => `${n} bittet um deine Erlaubnis`, agent: 'Dein Agent', cta: 'Ansehen und entscheiden', how: 'Der Button öffnet die Anfrage. Es passiert nichts, bis du auf „Genehmigen“ klickst; dann erledigt Nokfi es sofort.', until: (d) => `Du kannst bis zum ${d} entscheiden.`, others: (n) => `${n} weitere warten auf der Startseite.`, safe: 'Wer diesen Link hat, kann für dich entscheiden: Leite diese E-Mail nicht weiter.', off: 'Du kannst diese E-Mails unter Entwickler › Agenten abschalten.', offAuto: 'Du kannst diese E-Mails unter Automatisierungen abschalten.' },
  it: { asks: (n) => `${n} ti chiede il permesso`, agent: 'Il tuo agente', cta: 'Vedi e decidi', how: 'Il pulsante apre la richiesta. Non succede nulla finché non premi «Approva»; se approvi, Nokfi lo fa subito.', until: (d) => `Puoi decidere fino al ${d}.`, others: (n) => `Altre ${n} in attesa nella Home.`, safe: 'Chi ha questo link può decidere al posto tuo: non inoltrare questa email.', off: 'Puoi disattivare queste email in Sviluppatori › Agenti.', offAuto: 'Puoi disattivare queste email in Automazioni.' },
  pl: { asks: (n) => `${n} prosi o Twoją zgodę`, agent: 'Twój agent', cta: 'Zobacz i zdecyduj', how: 'Przycisk otwiera prośbę. Nic się nie stanie, dopóki nie klikniesz „Zatwierdź”; po zatwierdzeniu Nokfi zrobi to od razu.', until: (d) => `Możesz zdecydować do ${d}.`, others: (n) => `Kolejne oczekujące na ekranie głównym: ${n}.`, safe: 'Każdy, kto ma ten link, może zdecydować za Ciebie: nie przesyłaj dalej tej wiadomości.', off: 'Możesz wyłączyć te wiadomości w sekcji Deweloperzy › Agenci.', offAuto: 'Możesz wyłączyć te wiadomości w sekcji Automatyzacje.' }
};

/** S23: la factura que pide un agente lleva una cuenta que no es la del dueño (services/agents/otherIban.js). Lo mismo que approvals.otherIban en la web. */
const OTHER_IBAN = {
  es: (x) => `Ojo: la factura lleva otra cuenta, ${x}, que no es la que tienes guardada. El cliente podría pagar ahí.`,
  en: (x) => `Careful: the invoice shows another account, ${x}, not the one you have saved. The customer could pay into it.`,
  fr: (x) => `Attention : la facture indique un autre compte, ${x}, qui n’est pas celui que vous avez enregistré. Le client pourrait y payer.`,
  de: (x) => `Achtung: Auf der Rechnung steht ein anderes Konto, ${x}, nicht das, das du gespeichert hast. Der Kunde könnte dorthin zahlen.`,
  it: (x) => `Attenzione: la fattura riporta un altro conto, ${x}, che non è quello che hai salvato. Il cliente potrebbe pagare lì.`,
  pl: (x) => `Uwaga: na fakturze jest inne konto, ${x}, a nie to, które masz zapisane. Klient mógłby tam zapłacić.`
};
const langOf = (l) => (APPROVAL[l] ? l : 'es');
const money = (lang) => (n) => Number(n || 0).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR' });
const day = (lang) => (s) => new Date(`${String(s).slice(0, 10)}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** S23: lo que cambia (los campos, con el nombre que tienen en la web), el documento y a quién va un email. */
const FIELDS = ['party_name', 'party_nif', 'party_email', 'invoice_number', 'invoice_date', 'due_date', 'concept', 'category', 'base', 'vat_rate', 'vat_amount', 'irpf_rate', 'irpf_amount', 'total', 'vat_period', 'paid', 'name', 'tax_id', 'email', 'address', 'postal_code', 'city', 'province', 'country', 'equivalence_surcharge', 'every_months', 'next_date', 'end_date', 'auto', 'send', 'active'];
const DETAIL = {
  es: { field: ['Cliente / proveedor', 'NIF', 'Email', 'Nº factura', 'Fecha', 'Vencimiento', 'Concepto', 'Categoría', 'Base', 'IVA %', 'IVA', 'IRPF %', 'Retención', 'Total', 'Trimestre del IVA', 'Pagada/cobrada', 'Nombre o razón social', 'NIF', 'Email', 'Dirección', 'Código postal', 'Ciudad', 'Provincia', 'País (código)', 'Recargo de equivalencia', 'Cada cuántos meses', 'Próxima factura', 'Última fecha', 'Emitir sin preguntar', 'Enviar al cliente', 'En marcha'],
    change: (f, a, b) => `${f}: ${a} → ${b}`, empty: 'vacío', yes: 'Sí', no: 'No', quarter: (n) => `${n}T`, document: (x) => `Documento: ${x}`, documents: (x) => `Con su documento: ${x}`, replaces: (x) => `Sustituye a: ${x}`, saved: (x) => `No es la dirección que tienes guardada (${x})`, unsaved: 'Este cliente no tiene ningún email guardado' },
  en: { field: ['Client / supplier', 'Tax ID', 'Email', 'Invoice no.', 'Date', 'Due date', 'Description', 'Category', 'Net', 'VAT %', 'VAT', 'IRPF %', 'Withholding', 'Total', 'VAT quarter', 'Paid/collected', 'Name or company name', 'Tax ID', 'Email', 'Address', 'Postcode', 'City', 'Province', 'Country (code)', 'Equivalence surcharge', 'Every how many months', 'Next invoice', 'End date', 'Issue without asking', 'Send to the customer', 'Running'],
    change: (f, a, b) => `${f}: ${a} → ${b}`, empty: 'empty', yes: 'Yes', no: 'No', quarter: (n) => `Q${n}`, document: (x) => `Document: ${x}`, documents: (x) => `With its document: ${x}`, replaces: (x) => `Replaces: ${x}`, saved: (x) => `This is not the address you have saved (${x})`, unsaved: 'This customer has no email saved' },
  fr: { field: ['Client / fournisseur', 'N° fiscal', 'E-mail', 'N° de facture', 'Date', 'Échéance', 'Libellé', 'Catégorie', 'HT', 'TVA %', 'TVA', 'IRPF %', 'Retenue', 'Total', 'Trimestre de TVA', 'Payée/encaissée', 'Nom ou raison sociale', 'N° fiscal', 'E-mail', 'Adresse', 'Code postal', 'Ville', 'Province', 'Pays (code)', "Supplément d'équivalence", 'Tous les combien de mois', 'Prochaine facture', 'Date de fin', 'Émettre sans demander', 'Envoyer au client', 'Active'],
    change: (f, a, b) => `${f} : ${a} → ${b}`, empty: 'vide', yes: 'Oui', no: 'Non', quarter: (n) => `T${n}`, document: (x) => `Document : ${x}`, documents: (x) => `Avec son document : ${x}`, replaces: (x) => `Remplace : ${x}`, saved: (x) => `Ce n’est pas l’adresse que vous avez enregistrée (${x})`, unsaved: 'Ce client n’a aucun email enregistré' },
  de: { field: ['Kunde / Lieferant', 'Steuernr.', 'E-Mail', 'Rechnungsnr.', 'Datum', 'Fälligkeit', 'Beschreibung', 'Kategorie', 'Netto', 'USt. %', 'USt.', 'IRPF %', 'Einbehalt', 'Gesamt', 'USt-Quartal', 'Bezahlt/erhalten', 'Name oder Firma', 'Steuernr.', 'E-Mail', 'Adresse', 'PLZ', 'Ort', 'Provinz', 'Land (Code)', 'Ausgleichszuschlag', 'Alle wie viele Monate', 'Nächste Rechnung', 'Enddatum', 'Ohne Rückfrage ausstellen', 'An den Kunden senden', 'Aktiv'],
    change: (f, a, b) => `${f}: ${a} → ${b}`, empty: 'leer', yes: 'Ja', no: 'Nein', quarter: (n) => `Q${n}`, document: (x) => `Beleg: ${x}`, documents: (x) => `Mit Beleg: ${x}`, replaces: (x) => `Ersetzt: ${x}`, saved: (x) => `Das ist nicht die Adresse, die du gespeichert hast (${x})`, unsaved: 'Für diesen Kunden ist keine E-Mail-Adresse gespeichert' },
  it: { field: ['Cliente / fornitore', 'Cod. fiscale', 'Email', 'N. fattura', 'Data', 'Scadenza', 'Descrizione', 'Categoria', 'Imponibile', 'IVA %', 'IVA', 'IRPF %', 'Ritenuta', 'Totale', 'Trimestre IVA', 'Pagata/incassata', 'Nome o ragione sociale', 'Cod. fiscale', 'Email', 'Indirizzo', 'CAP', 'Città', 'Provincia', 'Paese (codice)', 'Sovrattassa di equivalenza', 'Ogni quanti mesi', 'Prossima fattura', 'Data di fine', 'Emettere senza chiedere', 'Inviare al cliente', 'Attiva'],
    change: (f, a, b) => `${f}: ${a} → ${b}`, empty: 'vuoto', yes: 'Sì', no: 'No', quarter: (n) => `T${n}`, document: (x) => `Documento: ${x}`, documents: (x) => `Con il suo documento: ${x}`, replaces: (x) => `Sostituisce: ${x}`, saved: (x) => `Non è l’indirizzo che hai salvato (${x})`, unsaved: 'Questo cliente non ha un’email salvata' },
  pl: { field: ['Klient / dostawca', 'Nr podatkowy', 'E-mail', 'Nr faktury', 'Data', 'Termin płatności', 'Opis', 'Kategoria', 'Netto', 'VAT %', 'VAT', 'IRPF %', 'Potrącenie', 'Razem', 'Kwartał VAT', 'Zapłacona/pobrana', 'Imię i nazwisko lub nazwa', 'Nr podatkowy', 'E-mail', 'Adres', 'Kod pocztowy', 'Miasto', 'Prowincja', 'Kraj (kod)', 'Dopłata wyrównawcza', 'Co ile miesięcy', 'Następna faktura', 'Data końcowa', 'Wystawianie bez pytania', 'Wysyłka do klienta', 'Aktywna'],
    change: (f, a, b) => `${f}: ${a} → ${b}`, empty: 'puste', yes: 'Tak', no: 'Nie', quarter: (n) => `Q${n}`, document: (x) => `Dokument: ${x}`, documents: (x) => `Z dokumentem: ${x}`, replaces: (x) => `Zastępuje: ${x}`, saved: (x) => `To nie jest zapisany przez Ciebie adres (${x})`, unsaved: 'Ten klient nie ma zapisanego adresu e-mail' }
};
/** S23: presupuestos, cobros, trimestre y facturas que se repiten. Los mismos textos que approvals.* en la web, y {x} es el dato. */
const MORE = {
  es: { sendTo: 'Y enviar la factura a {x}', unconfirmed: 'Este email lo ha puesto tu IA. Compruébalo antes de aprobar', dayLimit: 'Con esto pasa de tu máximo al día: {x}', online: 'Lleva un enlace para que lo acepte', deposit: 'Señal al aceptar: {x}', business: 'Se le envía como empresa o autónomo. Si es un particular, di que no y créale el enlace desde Nokfi', closesLink: 'El enlace que tiene tu cliente dejará de funcionar', notAccepted: 'El cliente aún no lo ha aceptado', depositPaid: 'Solo la señal, cobrada el {x}', validUntil: 'Vale hasta el {x}', dueOn: 'Vence el {x}', newStatus: 'Pasa a: {x}', stage: 'Aviso {x} de 3', noSupplierEmail: 'Este proveedor no tiene ningún email guardado', insist: 'Si no contesta, Nokfi se lo recordará hasta dos veces más', nextOn: 'La próxima, el {x}', endOn: 'Hasta el {x}', autoSend: 'Se emitirá y se enviará sola, sin preguntarte', autoOnly: 'Se emitirá sola, sin preguntarte', autoAsk: 'Te preguntará antes de emitir cada una',
    status: { open: 'Sin respuesta', accepted: 'Aceptado', rejected: 'Rechazado' }, every: { 1: 'Cada mes', 2: 'Cada 2 meses', 3: 'Cada 3 meses', 6: 'Cada 6 meses', 12: 'Cada año' } },
  en: { sendTo: 'And email the invoice to {x}', unconfirmed: 'Your AI entered this email. Check it before you approve', dayLimit: 'This goes over your maximum per day: {x}', online: 'Includes a link to accept it', deposit: 'Deposit on acceptance: {x}', business: 'It is sent as to a business or freelancer. If this is a private customer, say no and create the link yourself in Nokfi', closesLink: 'The link your customer has will stop working', notAccepted: 'The customer has not accepted it yet', depositPaid: 'Only the deposit, received on {x}', validUntil: 'Valid until {x}', dueOn: 'Due on {x}', newStatus: 'Changes to: {x}', stage: 'Reminder {x} of 3', noSupplierEmail: 'This supplier has no email saved', insist: 'If they do not reply, Nokfi will remind them up to twice more', nextOn: 'The next one, on {x}', endOn: 'Until {x}', autoSend: 'It will be issued and sent automatically, without asking you', autoOnly: 'It will be issued automatically, without asking you', autoAsk: 'It will ask you before issuing each one',
    status: { open: 'Awaiting reply', accepted: 'Accepted', rejected: 'Declined' }, every: { 1: 'Every month', 2: 'Every 2 months', 3: 'Every 3 months', 6: 'Every 6 months', 12: 'Every year' } },
  fr: { sendTo: 'Et envoyer la facture à {x}', unconfirmed: 'C’est votre IA qui a saisi cet email. Vérifiez-le avant d’approuver', dayLimit: 'Cela dépasse votre maximum par jour : {x}', online: 'Avec un lien pour l’accepter', deposit: 'Acompte à l’acceptation : {x}', business: 'Il est envoyé comme à une entreprise ou à un indépendant. Si c’est un particulier, refusez et créez-lui le lien depuis Nokfi', closesLink: 'Le lien de votre client cessera de fonctionner', notAccepted: 'Le client ne l’a pas encore accepté', depositPaid: 'Uniquement l’acompte, encaissé le {x}', validUntil: 'Valable jusqu’au {x}', dueOn: 'Échéance le {x}', newStatus: 'Nouvel état : {x}', stage: 'Rappel {x} sur 3', noSupplierEmail: 'Ce fournisseur n’a aucun email enregistré', insist: 'Sans réponse, Nokfi le relancera jusqu’à deux fois de plus', nextOn: 'La prochaine, le {x}', endOn: 'Jusqu’au {x}', autoSend: 'Elle sera émise et envoyée seule, sans vous demander', autoOnly: 'Elle sera émise seule, sans vous demander', autoAsk: 'Nokfi vous demandera avant d’émettre chacune',
    status: { open: 'En attente', accepted: 'Accepté', rejected: 'Refusé' }, every: { 1: 'Chaque mois', 2: 'Tous les 2 mois', 3: 'Tous les 3 mois', 6: 'Tous les 6 mois', 12: 'Chaque année' } },
  de: { sendTo: 'Und die Rechnung an {x} senden', unconfirmed: 'Diese E-Mail-Adresse hat deine KI eingetragen. Prüfe sie, bevor du genehmigst', dayLimit: 'Damit wird dein Höchstbetrag pro Tag überschritten: {x}', online: 'Mit einem Link zum Annehmen', deposit: 'Anzahlung bei Annahme: {x}', business: 'Es wird wie an ein Unternehmen oder Selbstständige gesendet. Wenn es eine Privatperson ist, lehne ab und erstelle den Link in Nokfi', closesLink: 'Der Link deines Kunden funktioniert dann nicht mehr', notAccepted: 'Der Kunde hat es noch nicht angenommen', depositPaid: 'Nur die Anzahlung, erhalten am {x}', validUntil: 'Gültig bis {x}', dueOn: 'Fällig am {x}', newStatus: 'Neuer Status: {x}', stage: 'Erinnerung {x} von 3', noSupplierEmail: 'Für diesen Lieferanten ist keine E-Mail-Adresse gespeichert', insist: 'Ohne Antwort erinnert Nokfi noch bis zu zweimal', nextOn: 'Die nächste am {x}', endOn: 'Bis {x}', autoSend: 'Sie wird automatisch ausgestellt und gesendet, ohne dich zu fragen', autoOnly: 'Sie wird automatisch ausgestellt, ohne dich zu fragen', autoAsk: 'Nokfi fragt dich vor jeder Rechnung',
    status: { open: 'Offen', accepted: 'Angenommen', rejected: 'Abgelehnt' }, every: { 1: 'Jeden Monat', 2: 'Alle 2 Monate', 3: 'Alle 3 Monate', 6: 'Alle 6 Monate', 12: 'Jedes Jahr' } },
  it: { sendTo: 'E inviare la fattura a {x}', unconfirmed: 'Questa email l’ha inserita la tua IA. Controllala prima di approvare', dayLimit: 'Così si supera il tuo massimo al giorno: {x}', online: 'Con un link per accettarlo', deposit: 'Acconto all’accettazione: {x}', business: 'Viene inviato come a un’azienda o a un autonomo. Se è un privato, rifiuta e crea il link da Nokfi', closesLink: 'Il link del tuo cliente smetterà di funzionare', notAccepted: 'Il cliente non l’ha ancora accettato', depositPaid: 'Solo l’acconto, incassato il {x}', validUntil: 'Valido fino al {x}', dueOn: 'Scade il {x}', newStatus: 'Passa a: {x}', stage: 'Sollecito {x} di 3', noSupplierEmail: 'Questo fornitore non ha un’email salvata', insist: 'Se non risponde, Nokfi glielo ricorderà fino ad altre due volte', nextOn: 'La prossima, il {x}', endOn: 'Fino al {x}', autoSend: 'Verrà emessa e inviata da sola, senza chiederti', autoOnly: 'Verrà emessa da sola, senza chiederti', autoAsk: 'Ti chiederà prima di emetterne ognuna',
    status: { open: 'In attesa', accepted: 'Accettato', rejected: 'Rifiutato' }, every: { 1: 'Ogni mese', 2: 'Ogni 2 mesi', 3: 'Ogni 3 mesi', 6: 'Ogni 6 mesi', 12: 'Ogni anno' } },
  pl: { sendTo: 'I wysłanie faktury na adres {x}', unconfirmed: 'Ten adres e-mail wpisała Twoja AI. Sprawdź go przed zatwierdzeniem', dayLimit: 'To przekracza Twoje maksimum na dzień: {x}', online: 'Zawiera link do akceptacji', deposit: 'Zaliczka przy akceptacji: {x}', business: 'Wysyłka jak do firmy lub przedsiębiorcy. Jeśli to osoba prywatna, odmów i utwórz link w Nokfi', closesLink: 'Link, który ma Twój klient, przestanie działać', notAccepted: 'Klient jeszcze jej nie zaakceptował', depositPaid: 'Tylko zaliczka, otrzymana {x}', validUntil: 'Ważna do {x}', dueOn: 'Termin płatności: {x}', newStatus: 'Nowy status: {x}', stage: 'Przypomnienie {x} z 3', noSupplierEmail: 'Ten dostawca nie ma zapisanego adresu e-mail', insist: 'Jeśli nie odpowie, Nokfi przypomni mu jeszcze najwyżej dwa razy', nextOn: 'Następna: {x}', endOn: 'Do {x}', autoSend: 'Zostanie wystawiona i wysłana automatycznie, bez pytania', autoOnly: 'Zostanie wystawiona automatycznie, bez pytania', autoAsk: 'Nokfi zapyta Cię przed wystawieniem każdej z nich',
    status: { open: 'Bez odpowiedzi', accepted: 'Przyjęta', rejected: 'Odrzucona' }, every: { 1: 'Co miesiąc', 2: 'Co 2 miesiące', 3: 'Co 3 miesiące', 6: 'Co 6 miesięcy', 12: 'Co rok' } }
};
const FLAG = { unconfirmed_email: 'unconfirmed', accept_online: 'online', as_business: 'business', closes_link: 'closesLink', not_accepted: 'notAccepted', no_supplier_email: 'noSupplierEmail', insist: 'insist' };
const DATED = { deposit_paid_on: 'depositPaid', valid_until: 'validUntil', due_date: 'dueOn', next_date: 'nextOn', end_date: 'endOn' };
/** Un dato de estos → su línea, o null si no es de los de aquí. */
function moreLine(k, v, s, lang) {
  const tx = MORE[lang], put = (name, x) => tx[name].replace('{x}', () => x);
  if (FLAG[k]) return tx[FLAG[k]];
  if (DATED[k]) return put(DATED[k], day(lang)(v));
  if (k === 'send_to') return put('sendTo', v);
  if (k === 'deposit') return put('deposit', money(lang)(v));
  if (k === 'day_limit') return put('dayLimit', money(lang)(v)); // S24
  if (k === 'quote_status') return put('newStatus', tx.status[v] || v);
  if (k === 'reminder_stage') return put('stage', String(v));
  if (k === 'every_months') return tx.every[v] || String(v);
  if (k === 'auto') return tx[!v ? 'autoAsk' : s.send_to ? 'autoSend' : 'autoOnly'];
  return null;
}
/** Lo que el dueño no debe pasar por alto. */
const LOUD = ['unconfirmed', 'business', 'closesLink', 'notAccepted', 'noSupplierEmail', 'autoSend', 'autoOnly'];

/** «Total: 121,00 € → 242,00 €» */
function changeLine({ field, from, to }, lang) {
  const tx = DETAIL[lang];
  const show = (v) => {
    if (v === null) return tx.empty;
    if (typeof v === 'boolean') return v ? tx.yes : tx.no;
    if (typeof v === 'number') return /_rate$|^every_months$/.test(field) ? v.toLocaleString(LOCALES[lang]) : money(lang)(v);
    return /_date$/.test(field) ? day(lang)(v) : field === 'vat_period' ? `${tx.quarter(v.slice(-1))} ${v.slice(0, 4)}` : v;
  };
  return tx.change(tx.field[FIELDS.indexOf(field)] || field, show(from), show(to));
}

/** Datos de la petición en líneas cortas (mismo criterio que frontend/src/utils/agentSummary.js). */
function summaryLines(s, lang) {
  const eur = money(lang), date = day(lang), tx = DETAIL[lang];
  const item = (x) => String(x)
    .replace(/^([+−])(-?\d+(?:\.\d+)?) €(?= · )/, (_, sign, n) => eur(sign === '−' ? -Number(n) : Number(n)))
    .replace(/^(\S+ × .* · )(-?\d+(?:\.\d+)?) €$/, (_, head, n) => head + eur(Number(n)))
    .replace(/( · )(\d{4}-\d{2}-\d{2})$/, (_, dot, d) => dot + date(d));
  const hide = s?.items ? ['type', 'count', 'total'] : [];
  return Object.entries(s || {}).filter(([k, v]) => !hide.includes(k) && v !== null && v !== '' && v !== undefined).flatMap(([k, v]) => {
    if (k === 'changes') return v.map(c => changeLine(c, lang)); // S23
    if (k === 'documents') return [tx.documents(v.join(', '))];
    if (k === 'document' || k === 'replaces') return [tx[k](v)];
    if (k === 'saved_email') return [tx.saved(v)];
    if (k === 'no_saved_email') return [tx.unsaved];
    if (k === 'message') return [`«${v}»`];
    const more = moreLine(k, v, s, lang); // S23
    if (more) return [more];
    if (Array.isArray(v)) return v.map(item);
    if (['total', 'total_with_vat', 'balance'].includes(k) && typeof v === 'number') return [eur(v)];
    if (k === 'paid_at' || k === 'invoice_date') return [date(v)];
    if (/_id$/.test(k)) return [`#${v}`];
    if (k === 'other_iban') return []; // va aparte, en rojo
    if (k === 'notes') return [`«${v}»`];
    return [String(v)];
  });
}

/** S22: un cliente propone otro precio para un presupuesto. */
const DEAL = {
  es: { asks: (n) => `${n} te propone otro precio`, offered: (x) => `Ofrece: ${x}, con impuestos`, price: (x) => `Tu precio: ${x}`, quote: (n) => `Presupuesto ${n}`, min: 'Está por debajo de tu mínimo.', how: 'El botón abre la propuesta. Si dices que sí, le avisamos por email y tu cliente todavía tiene que aceptarla. Si dices que no, sigue pudiendo aceptar el precio de antes.' },
  en: { asks: (n) => `${n} is proposing another price`, offered: (x) => `Their offer: ${x}, taxes included`, price: (x) => `Your price: ${x}`, quote: (n) => `Quote ${n}`, min: 'This is below your minimum.', how: 'The button opens the proposal. If you say yes, we email your customer, who still has to accept it. If you say no, they can still accept the earlier price.' },
  fr: { asks: (n) => `${n} vous propose un autre prix`, offered: (x) => `Son offre : ${x}, taxes comprises`, price: (x) => `Votre prix : ${x}`, quote: (n) => `Devis ${n}`, min: 'C’est en dessous de votre minimum.', how: 'Le bouton ouvre la proposition. Si vous dites oui, nous prévenons votre client par email et il doit encore l’accepter. Si vous dites non, il peut toujours accepter le prix précédent.' },
  de: { asks: (n) => `${n} schlägt dir einen anderen Preis vor`, offered: (x) => `Vorschlag: ${x}, inkl. Steuern`, price: (x) => `Dein Preis: ${x}`, quote: (n) => `Angebot ${n}`, min: 'Das liegt unter deinem Minimum.', how: 'Der Button öffnet den Vorschlag. Wenn du zustimmst, benachrichtigen wir deinen Kunden per E-Mail; er muss ihn dann noch annehmen. Wenn du ablehnst, kann er weiterhin den bisherigen Preis annehmen.' },
  it: { asks: (n) => `${n} ti propone un altro prezzo`, offered: (x) => `Offre: ${x}, tasse incluse`, price: (x) => `Il tuo prezzo: ${x}`, quote: (n) => `Preventivo ${n}`, min: 'È sotto il tuo minimo.', how: 'Il pulsante apre la proposta. Se dici di sì, avvisiamo il cliente per email e lui deve ancora accettarla. Se dici di no, può comunque accettare il prezzo di prima.' },
  pl: { asks: (n) => `${n} proponuje inną cenę`, offered: (x) => `Propozycja: ${x}, z podatkami`, price: (x) => `Twoja cena: ${x}`, quote: (n) => `Oferta ${n}`, min: 'To poniżej Twojego minimum.', how: 'Przycisk otwiera propozycję. Jeśli się zgodzisz, powiadomimy klienta e-mailem, a on musi ją jeszcze zaakceptować. Jeśli odmówisz, nadal może przyjąć poprzednią cenę.' }
};
function dealLines(s, lang) {
  const tx = DEAL[lang], eur = money(lang);
  return [tx.quote(s.number), tx.offered(eur(s.offered)), tx.price(eur(s.price)), ...(s.below_min ? [tx.min] : []), ...(s.message ? [`«${s.message}»`] : [])];
}

/** S22: a la persona de confianza, mientras el dueño está fuera (approval.away = { owner, until }). */
const AWAY = {
  es: { asks: (o) => `${o} te pide que decidas`, safe: (o) => `Te llega porque aceptaste decidir por ${o} mientras está fuera. Quien tenga este enlace puede decidir: no reenvíes este email.` },
  en: { asks: (o) => `${o} needs you to decide`, safe: (o) => `You get this because you agreed to decide for ${o} while they are away. Anyone with this link can decide: do not forward this email.` },
  fr: { asks: (o) => `${o} vous demande de décider`, safe: (o) => `Vous le recevez car vous avez accepté de décider pour ${o} pendant son absence. Toute personne ayant ce lien peut décider : ne transférez pas cet email.` },
  de: { asks: (o) => `${o} braucht deine Entscheidung`, safe: (o) => `Du bekommst das, weil du ${o} während der Abwesenheit vertrittst. Wer diesen Link hat, kann entscheiden: Leite diese E-Mail nicht weiter.` },
  it: { asks: (o) => `${o} ti chiede di decidere`, safe: (o) => `Lo ricevi perché hai accettato di decidere per ${o} durante la sua assenza. Chi ha questo link può decidere: non inoltrare questa email.` },
  pl: { asks: (o) => `${o} prosi Cię o decyzję`, safe: (o) => `Otrzymujesz to, bo zgadzasz się decydować w imieniu: ${o}, na czas nieobecności. Każdy, kto ma ten link, może zdecydować: nie przesyłaj dalej tej wiadomości.` }
};

function buildApprovalEmail({ lang: l, approval: a, token, others = 0 }) {
  const lang = langOf(l), away = a.away && AWAY[lang], deal = a.kind === 'deal', tx = deal ? { ...APPROVAL[lang], ...DEAL[lang] } : APPROVAL[lang];
  const who = away ? a.away.owner : a.agent || tx.agent;
  const what = ACTIONS[lang][a.tool] || a.tool;
  const amount = typeof a.amount === 'number' ? ` · ${money(lang)(a.amount)}` : '';
  const url = `${APP_URL}/app/aprobar#${token}`;
  const warn = [DETAIL[lang].saved(a.summary?.saved_email), DETAIL[lang].unsaved, ...LOUD.map(k => MORE[lang][k])]; // S23: que no pase desapercibido
  const p = (t, style = 'color:#c9c9c5;') => `<p style="${style}line-height:1.6;">${escapeHtml(t)}</p>`;
  const subject = `${who}: ${what}${amount}`.replace(/[\r\n]+/g, ' ').slice(0, 180);
  const html = baseTemplate({
    lang, title: subject,
    bodyHtml: `
      <h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml((away || tx).asks(who))}</h2>
      <div style="background:#0F0F0F;border:1px solid #2A2A28;border-radius:8px;padding:16px;color:#F5F5F5;line-height:1.6;overflow-wrap:anywhere;word-break:break-word;">
        <strong>${escapeHtml(`${what}${amount}`)}</strong>
        ${a.summary?.other_iban ? `<div style="color:#F25F5F;font-weight:600;font-size:14px;">${escapeHtml(OTHER_IBAN[lang](a.summary.other_iban))}</div>` : ''}
        ${(deal ? dealLines(a.summary, lang) : summaryLines(a.summary, lang)).slice(0, 21).map(x => `<div style="color:${warn.includes(x) ? '#F59E0B;font-weight:600' : '#c9c9c5'};font-size:14px;">${escapeHtml(x).replace(/\n/g, '<br>')}</div>`).join('')}
      </div>
      <p style="margin:24px 0;"><a href="${url}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(tx.cta)}</a></p>
      ${p(tx.how)}
      ${p(`${tx.until(day(lang)(a.expires_at))}${others > 0 ? ` ${tx.others(others)}` : ''}`)}
      ${p(away ? away.safe(who) : `${tx.safe} ${a.kind === 'automation' ? tx.offAuto : tx.off}`, 'color:#6b6b67;font-size:12px;')}
    `
  });
  return { subject, html };
}

const sendApprovalEmail = ({ to, ...o }) => dispatch({ to, ...buildApprovalEmail(o) });

/* ── Avisos de las automatizaciones (solo informan) ── */
const NOTICE = {
  es: {
    webhook_off: { subject: (x) => `Tu webhook se ha desactivado: ${x.host}`, body: (x) => `Nokfi ya no envía avisos a ${x.host}: los últimos ${x.n} no se han podido entregar. Motivo: ${x.reason}. Cuando esté arreglado, pulsa «Activar» y luego «Enviar prueba». Mientras tanto no le llega nada.`, cta: 'Ver mis webhooks', off: 'Te lo envía Nokfi porque tienes un webhook en tu cuenta.',
      reason: { http: (c) => `tu servidor responde con un error (HTTP ${c})`, timeout: 'tu servidor tarda más de 10 segundos en responder', dns: 'ese dominio no existe', refused: 'tu servidor rechaza la conexión', tls: 'su certificado https no es válido', blocked: 'la dirección apunta a una red privada', other: 'no se ha podido conectar' } },
    goal_weekly: { off: 'Te lo envía Nokfi porque pusiste una meta en Previsión.', cta: 'Ver mi meta', ctaAsk: 'Poner mi saldo',
      week: (x) => [`Meta de ${x.month}: vas a ${x.projection} de ${x.amount}`, [`Por este camino tendrás ${x.projection} el ${x.date}.`, x.before && `La semana pasada, ${x.before}.`, x.waiting === 1 ? 'Esta semana: 1 cosa espera tu sí.' : x.waiting > 1 && `Esta semana: ${x.waiting} cosas esperan tu sí.`]],
      ask: (x) => ['Ha llegado el día de tu meta: ¿cuánto tienes en el banco?', [`Querías tener ${x.amount} el ${x.date}. Dime tu saldo y te digo si lo has conseguido.`]],
      result: (x) => [x.reached ? `Lo has conseguido: ${x.balance}` : `Te has quedado en ${x.balance}`, [`Tu meta era tener ${x.amount} el ${x.date}.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Resultado: ${x.label}` : `Ya tienes el resultado de ${x.n} cambios`), body: (x) => (x.n === 1 ? `Han pasado tres meses desde el cambio que apuntaste. ${x.result}` : 'Han pasado tres meses desde estos cambios que apuntaste:'), cta: 'Ver el resultado', off: 'Te lo envía Nokfi porque apuntaste un cambio en Previsión.',
      moreExpected: (v) => `Esperabas ${v} más.`, lessExpected: (v) => `Esperabas ${v} menos.`, noneExpected: 'No esperabas ningún cambio.', more: (v) => `Han sido ${v} más.`, less: (v) => `Han sido ${v} menos.`, same: 'No ha cambiado nada.', noInvoices: 'No hay facturas desde entonces, así que no se puede comparar.', noExpenses: 'No hay gastos apuntados desde entonces, así que no se puede comparar.' },
    quarter_missing: { subject: (x) => (x.covers ? (x.n === 1 ? `Te falta 1 factura del ${x.q}` : `Te faltan ${x.n} facturas del ${x.q}`) : `Sube el extracto para cerrar el ${x.q}`), body: (x) => (x.covers ? `Son pagos del banco sin factura en tu libro. El plazo del trimestre acaba el ${x.date}. Desde Nokfi puedes pedírselas a cada proveedor.` : `El plazo del trimestre acaba el ${x.date}. Con el extracto del banco, Nokfi te dice qué facturas te faltan.`), cta: 'Cerrar el trimestre' },
    cash_alert: { subject: (x) => `Tu caja puede bajar de ${x.threshold}`, body: (x) => `Con los cobros y pagos que tienes en Nokfi, el ${x.date} tu saldo bajaría de ${x.threshold}. El punto más bajo sería ${x.min}, el ${x.min_date}.`, cta: 'Ver la previsión' },
    bills_due: { subject: (x) => (x.n === 1 ? 'Tienes 1 pago que vence pronto' : `Tienes ${x.n} pagos que vencen pronto`), body: (x) => `Vencen en los próximos ${x.days} días:`, cta: 'Ver el libro' },
    balance_old: { subject: () => 'El aviso de caja necesita tu saldo', body: (x) => (x.days ? `Tu saldo es de hace ${x.days} días, así que el aviso de caja puede fallar. Actualízalo o sube el extracto del banco.` : 'Has encendido el aviso de caja, pero falta tu saldo. Ponlo o sube el extracto del banco.'), cta: 'Subir el extracto' },
    off: 'Te lo envía una automatización que encendiste tú. Puedes apagarla en Automatizaciones.'
  },
  en: {
    webhook_off: { subject: (x) => `Your webhook has been disabled: ${x.host}`, body: (x) => `Nokfi no longer sends notifications to ${x.host}: the last ${x.n} could not be delivered. Reason: ${x.reason}. Once it is fixed, press “Enable” and then “Send test”. Until then it receives nothing.`, cta: 'See my webhooks', off: 'Nokfi sends you this because you have a webhook in your account.',
      reason: { http: (c) => `your server answers with an error (HTTP ${c})`, timeout: 'your server takes more than 10 seconds to answer', dns: 'that domain does not exist', refused: 'your server refuses the connection', tls: 'its https certificate is not valid', blocked: 'the address points to a private network', other: 'the connection failed' } },
    goal_weekly: { off: 'Nokfi sends you this because you set a goal in Forecast.', cta: 'See my goal', ctaAsk: 'Enter my balance',
      week: (x) => [`${x.month} goal: heading for ${x.projection} of ${x.amount}`, [`At this rate you will have ${x.projection} on ${x.date}.`, x.before && `Last week, ${x.before}.`, x.waiting === 1 ? 'This week: 1 thing is waiting for your yes.' : x.waiting > 1 && `This week: ${x.waiting} things are waiting for your yes.`]],
      ask: (x) => ['Your goal date is here: how much do you have in the bank?', [`You wanted to have ${x.amount} on ${x.date}. Tell me your balance and I will tell you if you made it.`]],
      result: (x) => [x.reached ? `You made it: ${x.balance}` : `You ended up at ${x.balance}`, [`Your goal was to have ${x.amount} on ${x.date}.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Result: ${x.label}` : `The results of ${x.n} changes are in`), body: (x) => (x.n === 1 ? `Three months have passed since the change you noted down. ${x.result}` : 'Three months have passed since these changes you noted down:'), cta: 'See the result', off: 'Nokfi sends you this because you noted down a change in Forecast.',
      moreExpected: (v) => `You expected ${v} more.`, lessExpected: (v) => `You expected ${v} less.`, noneExpected: 'You expected no change.', more: (v) => `It was ${v} more.`, less: (v) => `It was ${v} less.`, same: 'Nothing changed.', noInvoices: 'There are no invoices since then, so there is nothing to compare.', noExpenses: 'There are no expenses recorded since then, so there is nothing to compare.' },
    quarter_missing: { subject: (x) => (x.covers ? (x.n === 1 ? `1 invoice is missing for ${x.q}` : `${x.n} invoices are missing for ${x.q}`) : `Upload your statement to close ${x.q}`), body: (x) => (x.covers ? `These are bank payments with no invoice in your ledger. The quarter’s deadline is ${x.date}. You can ask each supplier for them from Nokfi.` : `The quarter’s deadline is ${x.date}. With your bank statement, Nokfi tells you which invoices are missing.`), cta: 'Close the quarter' },
    cash_alert: { subject: (x) => `Your cash may drop below ${x.threshold}`, body: (x) => `Based on the income and payments in Nokfi, your balance would drop below ${x.threshold} on ${x.date}. The lowest point would be ${x.min} on ${x.min_date}.`, cta: 'View the forecast' },
    bills_due: { subject: (x) => (x.n === 1 ? 'You have 1 payment due soon' : `You have ${x.n} payments due soon`), body: (x) => `Due in the next ${x.days} days:`, cta: 'Open the ledger' },
    balance_old: { subject: () => 'The cash alert needs your balance', body: (x) => (x.days ? `Your balance is ${x.days} days old, so the cash alert may be wrong. Update it or upload your bank statement.` : 'You turned on the cash alert, but your balance is missing. Enter it or upload your bank statement.'), cta: 'Upload the statement' },
    off: 'Sent by an automation you turned on. You can turn it off in Automations.'
  },
  fr: {
    webhook_off: { subject: (x) => `Votre webhook a été désactivé : ${x.host}`, body: (x) => `Nokfi n’envoie plus de notifications à ${x.host} : les ${x.n} dernières n’ont pas pu être remises. Motif : ${x.reason}. Une fois le problème réglé, cliquez sur « Activer » puis sur « Envoyer un test ». D’ici là, il ne reçoit rien.`, cta: 'Voir mes webhooks', off: 'Nokfi vous l’envoie car vous avez un webhook sur votre compte.',
      reason: { http: (c) => `votre serveur répond par une erreur (HTTP ${c})`, timeout: 'votre serveur met plus de 10 secondes à répondre', dns: 'ce domaine n’existe pas', refused: 'votre serveur refuse la connexion', tls: 'son certificat https n’est pas valide', blocked: 'l’adresse pointe vers un réseau privé', other: 'la connexion a échoué' } },
    goal_weekly: { off: 'Nokfi vous l’envoie car vous avez fixé un objectif dans Prévision.', cta: 'Voir mon objectif', ctaAsk: 'Saisir mon solde',
      week: (x) => [`Objectif (${x.month}) : vous allez vers ${x.projection} sur ${x.amount}`, [`À ce rythme, vous aurez ${x.projection} le ${x.date}.`, x.before && `La semaine dernière : ${x.before}.`, x.waiting === 1 ? 'Cette semaine : 1 chose attend votre oui.' : x.waiting > 1 && `Cette semaine : ${x.waiting} choses attendent votre oui.`]],
      ask: (x) => ['Le jour de votre objectif est arrivé : combien avez-vous en banque ?', [`Vous vouliez avoir ${x.amount} le ${x.date}. Indiquez votre solde et je vous dirai si vous avez réussi.`]],
      result: (x) => [x.reached ? `Objectif atteint : ${x.balance}` : `Vous en êtes resté à ${x.balance}`, [`Votre objectif était d’avoir ${x.amount} le ${x.date}.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Résultat : ${x.label}` : `Les résultats de ${x.n} changements sont là`), body: (x) => (x.n === 1 ? `Trois mois se sont écoulés depuis le changement que vous avez noté. ${x.result}` : 'Trois mois se sont écoulés depuis ces changements que vous avez notés :'), cta: 'Voir le résultat', off: 'Nokfi vous l’envoie car vous avez noté un changement dans Prévision.',
      moreExpected: (v) => `Vous attendiez ${v} de plus.`, lessExpected: (v) => `Vous attendiez ${v} de moins.`, noneExpected: 'Vous n’attendiez aucun changement.', more: (v) => `Résultat : ${v} de plus.`, less: (v) => `Résultat : ${v} de moins.`, same: 'Rien n’a changé.', noInvoices: 'Il n’y a aucune facture depuis : impossible de comparer.', noExpenses: 'Aucune dépense enregistrée depuis : impossible de comparer.' },
    quarter_missing: { subject: (x) => (x.covers ? (x.n === 1 ? `Il vous manque 1 facture du ${x.q}` : `Il vous manque ${x.n} factures du ${x.q}`) : `Importez le relevé pour clôturer le ${x.q}`), body: (x) => (x.covers ? `Ce sont des paiements bancaires sans facture dans votre registre. L’échéance du trimestre est le ${x.date}. Depuis Nokfi, vous pouvez les demander à chaque fournisseur.` : `L’échéance du trimestre est le ${x.date}. Avec le relevé bancaire, Nokfi vous dit quelles factures manquent.`), cta: 'Clôturer le trimestre' },
    cash_alert: { subject: (x) => `Votre trésorerie peut passer sous ${x.threshold}`, body: (x) => `D’après les encaissements et paiements présents dans Nokfi, votre solde passerait sous ${x.threshold} le ${x.date}. Le point le plus bas serait de ${x.min}, le ${x.min_date}.`, cta: 'Voir la prévision' },
    bills_due: { subject: (x) => (x.n === 1 ? 'Vous avez 1 paiement à échéance proche' : `Vous avez ${x.n} paiements à échéance proche`), body: (x) => `Échéance dans les ${x.days} prochains jours :`, cta: 'Voir le registre' },
    balance_old: { subject: () => 'L’alerte de trésorerie a besoin de votre solde', body: (x) => (x.days ? `Votre solde date d’il y a ${x.days} jours : l’alerte de trésorerie peut se tromper. Mettez-le à jour ou importez le relevé bancaire.` : 'Vous avez activé l’alerte de trésorerie, mais votre solde manque. Saisissez-le ou importez le relevé bancaire.'), cta: 'Importer le relevé' },
    off: 'Envoyé par une automatisation que vous avez activée. Vous pouvez la désactiver dans Automatisations.'
  },
  de: {
    webhook_off: { subject: (x) => `Dein Webhook wurde deaktiviert: ${x.host}`, body: (x) => `Nokfi sendet keine Benachrichtigungen mehr an ${x.host}: Die letzten ${x.n} konnten nicht zugestellt werden. Grund: ${x.reason}. Wenn das Problem behoben ist, klicke auf „Aktivieren“ und dann auf „Test senden“. Bis dahin kommt dort nichts an.`, cta: 'Meine Webhooks ansehen', off: 'Nokfi schickt dir das, weil du einen Webhook in deinem Konto hast.',
      reason: { http: (c) => `dein Server antwortet mit einem Fehler (HTTP ${c})`, timeout: 'dein Server braucht länger als 10 Sekunden für eine Antwort', dns: 'diese Domain existiert nicht', refused: 'dein Server lehnt die Verbindung ab', tls: 'das https-Zertifikat ist ungültig', blocked: 'die Adresse zeigt auf ein privates Netz', other: 'die Verbindung ist fehlgeschlagen' } },
    goal_weekly: { off: 'Nokfi schickt dir das, weil du unter Prognose ein Ziel gesetzt hast.', cta: 'Mein Ziel ansehen', ctaAsk: 'Kontostand eintragen',
      week: (x) => [`Ziel für ${x.month}: voraussichtlich ${x.projection} von ${x.amount}`, [`Wenn es so weitergeht, hast du am ${x.date} ${x.projection}.`, x.before && `Letzte Woche: ${x.before}.`, x.waiting === 1 ? 'Diese Woche: 1 Sache wartet auf dein Ja.' : x.waiting > 1 && `Diese Woche: ${x.waiting} Sachen warten auf dein Ja.`]],
      ask: (x) => ['Der Tag deines Ziels ist da: Wie viel hast du auf dem Konto?', [`Du wolltest am ${x.date} ${x.amount} haben. Nenn mir deinen Kontostand, dann sage ich dir, ob du es geschafft hast.`]],
      result: (x) => [x.reached ? `Geschafft: ${x.balance}` : `Am Ende waren es ${x.balance}`, [`Dein Ziel war, am ${x.date} ${x.amount} zu haben.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Ergebnis: ${x.label}` : `Die Ergebnisse von ${x.n} Änderungen sind da`), body: (x) => (x.n === 1 ? `Seit der Änderung, die du notiert hast, sind drei Monate vergangen. ${x.result}` : 'Seit diesen Änderungen, die du notiert hast, sind drei Monate vergangen:'), cta: 'Ergebnis ansehen', off: 'Nokfi schickt dir das, weil du unter Prognose eine Änderung notiert hast.',
      moreExpected: (v) => `Du hast ${v} mehr erwartet.`, lessExpected: (v) => `Du hast ${v} weniger erwartet.`, noneExpected: 'Du hast keine Änderung erwartet.', more: (v) => `Es waren ${v} mehr.`, less: (v) => `Es waren ${v} weniger.`, same: 'Es hat sich nichts geändert.', noInvoices: 'Seitdem gibt es keine Rechnungen, daher ist kein Vergleich möglich.', noExpenses: 'Seitdem sind keine Ausgaben erfasst, daher ist kein Vergleich möglich.' },
    quarter_missing: { subject: (x) => (x.covers ? (x.n === 1 ? `Dir fehlt 1 Rechnung für ${x.q}` : `Dir fehlen ${x.n} Rechnungen für ${x.q}`) : `Lade den Kontoauszug hoch, um ${x.q} abzuschließen`), body: (x) => (x.covers ? `Das sind Bankzahlungen ohne Rechnung in deinem Journal. Die Frist für das Quartal endet am ${x.date}. In Nokfi kannst du sie bei jedem Lieferanten anfordern.` : `Die Frist für das Quartal endet am ${x.date}. Mit dem Kontoauszug sagt dir Nokfi, welche Rechnungen fehlen.`), cta: 'Quartal abschließen' },
    cash_alert: { subject: (x) => `Dein Kontostand könnte unter ${x.threshold} fallen`, body: (x) => `Nach den Ein- und Auszahlungen in Nokfi würde dein Kontostand am ${x.date} unter ${x.threshold} fallen. Der tiefste Stand wäre ${x.min} am ${x.min_date}.`, cta: 'Prognose ansehen' },
    bills_due: { subject: (x) => (x.n === 1 ? '1 Zahlung ist bald fällig' : `${x.n} Zahlungen sind bald fällig`), body: (x) => `Fällig in den nächsten ${x.days} Tagen:`, cta: 'Journal öffnen' },
    balance_old: { subject: () => 'Die Liquiditätswarnung braucht deinen Kontostand', body: (x) => (x.days ? `Dein Kontostand ist ${x.days} Tage alt, daher kann die Warnung falsch liegen. Aktualisiere ihn oder lade den Kontoauszug hoch.` : 'Du hast die Liquiditätswarnung eingeschaltet, aber dein Kontostand fehlt. Trage ihn ein oder lade den Kontoauszug hoch.'), cta: 'Auszug hochladen' },
    off: 'Gesendet von einer Automatisierung, die du eingeschaltet hast. Du kannst sie unter Automatisierungen ausschalten.'
  },
  it: {
    webhook_off: { subject: (x) => `Il tuo webhook è stato disattivato: ${x.host}`, body: (x) => `Nokfi non invia più avvisi a ${x.host}: gli ultimi ${x.n} non sono stati consegnati. Motivo: ${x.reason}. Quando il problema è risolto, premi «Attiva» e poi «Invia prova». Fino ad allora non riceve nulla.`, cta: 'Vedi i miei webhook', off: 'Te lo invia Nokfi perché hai un webhook nel tuo account.',
      reason: { http: (c) => `il tuo server risponde con un errore (HTTP ${c})`, timeout: 'il tuo server impiega più di 10 secondi a rispondere', dns: 'quel dominio non esiste', refused: 'il tuo server rifiuta la connessione', tls: 'il suo certificato https non è valido', blocked: 'l’indirizzo punta a una rete privata', other: 'la connessione non è riuscita' } },
    goal_weekly: { off: 'Te lo invia Nokfi perché hai fissato un obiettivo in Previsione.', cta: 'Vedi il mio obiettivo', ctaAsk: 'Inserisci il mio saldo',
      week: (x) => [`Obiettivo di ${x.month}: arriverai a ${x.projection} su ${x.amount}`, [`Di questo passo avrai ${x.projection} il ${x.date}.`, x.before && `La settimana scorsa: ${x.before}.`, x.waiting === 1 ? 'Questa settimana: 1 cosa aspetta il tuo sì.' : x.waiting > 1 && `Questa settimana: ${x.waiting} cose aspettano il tuo sì.`]],
      ask: (x) => ['È arrivato il giorno del tuo obiettivo: quanto hai in banca?', [`Volevi avere ${x.amount} il ${x.date}. Dimmi il tuo saldo e ti dico se ce l’hai fatta.`]],
      result: (x) => [x.reached ? `Ce l’hai fatta: ${x.balance}` : `Sei arrivato a ${x.balance}`, [`Il tuo obiettivo era avere ${x.amount} il ${x.date}.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Risultato: ${x.label}` : `Ecco i risultati di ${x.n} cambiamenti`), body: (x) => (x.n === 1 ? `Sono passati tre mesi dal cambiamento che hai annotato. ${x.result}` : 'Sono passati tre mesi da questi cambiamenti che hai annotato:'), cta: 'Vedi il risultato', off: 'Te lo invia Nokfi perché hai annotato un cambiamento in Previsione.',
      moreExpected: (v) => `Ti aspettavi ${v} in più.`, lessExpected: (v) => `Ti aspettavi ${v} in meno.`, noneExpected: 'Non ti aspettavi nessun cambiamento.', more: (v) => `Sono stati ${v} in più.`, less: (v) => `Sono stati ${v} in meno.`, same: 'Non è cambiato nulla.', noInvoices: 'Da allora non ci sono fatture, quindi non si può confrontare.', noExpenses: 'Da allora non ci sono spese registrate, quindi non si può confrontare.' },
    quarter_missing: { subject: (x) => (x.covers ? (x.n === 1 ? `Ti manca 1 fattura del ${x.q}` : `Ti mancano ${x.n} fatture del ${x.q}`) : `Carica l’estratto conto per chiudere il ${x.q}`), body: (x) => (x.covers ? `Sono pagamenti bancari senza fattura nel tuo registro. La scadenza del trimestre è il ${x.date}. Da Nokfi puoi chiederle a ogni fornitore.` : `La scadenza del trimestre è il ${x.date}. Con l’estratto conto, Nokfi ti dice quali fatture mancano.`), cta: 'Chiudi il trimestre' },
    cash_alert: { subject: (x) => `La tua cassa può scendere sotto ${x.threshold}`, body: (x) => `Con gli incassi e i pagamenti presenti in Nokfi, il ${x.date} il tuo saldo scenderebbe sotto ${x.threshold}. Il punto più basso sarebbe ${x.min}, il ${x.min_date}.`, cta: 'Vedi la previsione' },
    bills_due: { subject: (x) => (x.n === 1 ? 'Hai 1 pagamento in scadenza' : `Hai ${x.n} pagamenti in scadenza`), body: (x) => `Scadono nei prossimi ${x.days} giorni:`, cta: 'Apri il registro' },
    balance_old: { subject: () => 'L’avviso di cassa ha bisogno del tuo saldo', body: (x) => (x.days ? `Il tuo saldo è di ${x.days} giorni fa, quindi l’avviso di cassa può sbagliare. Aggiornalo o carica l’estratto conto.` : 'Hai attivato l’avviso di cassa, ma manca il tuo saldo. Inseriscilo o carica l’estratto conto.'), cta: 'Carica l’estratto' },
    off: 'Inviato da un’automazione che hai attivato tu. Puoi disattivarla in Automazioni.'
  },
  pl: {
    webhook_off: { subject: (x) => `Twój webhook został wyłączony: ${x.host}`, body: (x) => `Nokfi nie wysyła już powiadomień na ${x.host}: ostatnich ${x.n} nie udało się dostarczyć. Powód: ${x.reason}. Po naprawieniu kliknij „Włącz”, a potem „Wyślij test”. Do tego czasu nic tam nie dociera.`, cta: 'Zobacz moje webhooki', off: 'Nokfi wysyła tę wiadomość, bo na Twoim koncie jest webhook.',
      reason: { http: (c) => `Twój serwer odpowiada błędem (HTTP ${c})`, timeout: 'Twój serwer odpowiada dłużej niż 10 sekund', dns: 'taka domena nie istnieje', refused: 'Twój serwer odrzuca połączenie', tls: 'jego certyfikat https jest nieprawidłowy', blocked: 'adres wskazuje na sieć prywatną', other: 'nie udało się połączyć' } },
    goal_weekly: { off: 'Nokfi wysyła tę wiadomość, bo w Prognozie jest ustawiony cel.', cta: 'Zobacz mój cel', ctaAsk: 'Wpisz moje saldo',
      week: (x) => [`Cel na ${x.month}: prognoza ${x.projection} z ${x.amount}`, [`W tym tempie ${x.date} będziesz mieć ${x.projection}.`, x.before && `Tydzień temu: ${x.before}.`, x.waiting > 0 && `W tym tygodniu na Twoją zgodę czeka: ${x.waiting}.`]],
      ask: (x) => ['Nadszedł dzień Twojego celu: ile masz na koncie?', [`Celem było ${x.amount} na dzień ${x.date}. Podaj saldo, a powiem Ci, czy się udało.`]],
      result: (x) => [x.reached ? `Udało się: ${x.balance}` : `Skończyło się na ${x.balance}`, [`Celem było ${x.amount} na dzień ${x.date}.`]] },
    decision_result: { subject: (x) => (x.n === 1 ? `Wynik: ${x.label}` : `Są już wyniki zapisanych zmian: ${x.n}`), body: (x) => (x.n === 1 ? `Minęły trzy miesiące od zmiany, którą zapisano w Nokfi. ${x.result}` : 'Minęły trzy miesiące od tych zapisanych zmian:'), cta: 'Zobacz wynik', off: 'Nokfi wysyła tę wiadomość, bo w Prognozie jest zapisana zmiana.',
      moreExpected: (v) => `Oczekiwana zmiana: o ${v} więcej.`, lessExpected: (v) => `Oczekiwana zmiana: o ${v} mniej.`, noneExpected: 'Nie oczekiwano żadnej zmiany.', more: (v) => `Wyszło o ${v} więcej.`, less: (v) => `Wyszło o ${v} mniej.`, same: 'Nic się nie zmieniło.', noInvoices: 'Od tego czasu nie ma faktur, więc nie da się porównać.', noExpenses: 'Od tego czasu nie ma zapisanych wydatków, więc nie da się porównać.' },
    quarter_missing: { subject: (x) => (x.covers ? `Brakujące faktury za ${x.q}: ${x.n}` : `Prześlij wyciąg, aby zamknąć ${x.q}`), body: (x) => (x.covers ? `To płatności bankowe bez faktury w Twoim rejestrze. Termin za kwartał upływa ${x.date}. W Nokfi możesz poprosić o nie każdego dostawcę.` : `Termin za kwartał upływa ${x.date}. Na podstawie wyciągu Nokfi powie Ci, których faktur brakuje.`), cta: 'Zamknij kwartał' },
    cash_alert: { subject: (x) => `Twoje saldo może spaść poniżej ${x.threshold}`, body: (x) => `Według wpływów i płatności w Nokfi Twoje saldo spadnie poniżej ${x.threshold} dnia ${x.date}. Najniższy poziom to ${x.min}, dnia ${x.min_date}.`, cta: 'Zobacz prognozę' },
    bills_due: { subject: (x) => `Zbliżające się terminy płatności: ${x.n}`, body: (x) => `Termin w ciągu najbliższych dni (${x.days}):`, cta: 'Otwórz rejestr' },
    balance_old: { subject: () => 'Alert gotówkowy potrzebuje Twojego salda', body: (x) => (x.days ? `Twoje saldo nie było aktualizowane od ${x.days} dni, więc alert może się mylić. Zaktualizuj je lub prześlij wyciąg bankowy.` : 'Włączono alert gotówkowy, ale brakuje Twojego salda. Wpisz je lub prześlij wyciąg bankowy.'), cta: 'Prześlij wyciąg' },
    off: 'Wysłane przez włączoną przez Ciebie automatyzację. Możesz ją wyłączyć w sekcji Automatyzacje.'
  }
};
const NOTICE_URL = { cash_alert: '/app/finanzas/prevision', bills_due: '/app/finanzas/libro', balance_old: '/app/finanzas/banco', quarter_missing: '/app/finanzas/trimestre', decision_result: '/app/finanzas/prevision/decisiones', goal_weekly: '/app/finanzas/prevision/meta', webhook_off: '/app/dev/webhooks' };
/** S22 (¿Acerté?): «Esperabas 900 € más. Han sido 640 € más.» */
function decisionLine(tx, i, eur) {
  if (i.no_data) return i.metric === 'spent' ? tx.noExpenses : tx.noInvoices;
  const v = (n) => eur(Math.abs(n)).replace(/[.,]00(?=\D*$)/, '');
  return `${i.expected ? tx[i.expected > 0 ? 'moreExpected' : 'lessExpected'](v(i.expected)) : tx.noneExpected} ${i.change ? tx[i.change > 0 ? 'more' : 'less'](v(i.change)) : tx.same}`;
}

/** S23: motivo del último fallo de un webhook (last_error de db/webhooks), en palabras. Mismo reparto que deliveryError en DevWebhooks.jsx. */
const DELIVERY = { timeout: 'timeout', blocked_address: 'blocked', enotfound: 'dns', eai_again: 'dns', econnrefused: 'refused', econnreset: 'refused' };
function deliveryReason(tx, error) {
  const http = /^http_(\d{3})$/.exec(error);
  return http ? tx.http(http[1]) : tx[DELIVERY[error] || (/cert|tls|ssl/i.test(error) ? 'tls' : 'other')];
}

/** S22 (ponle una meta): el lunes, «Meta de junio: vas a 5.200 € de 6.000 €»; al llegar el día, la pregunta o el resultado. */
function goalNotice(lang, i) {
  const tx = NOTICE[lang].goal_weekly, eur = (n) => (typeof n === 'number' ? Math.floor(n).toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }) : null);
  const on = (o) => new Date(`${i.date}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { ...o, timeZone: 'UTC' });
  const [subject, body] = tx[i.type]({ amount: eur(i.amount), projection: eur(i.projection), before: eur(i.before), balance: eur(i.balance), waiting: i.waiting, reached: i.status === 'reached', month: on({ month: 'long' }), date: on({ day: 'numeric', month: 'long' }) });
  return { ...tx, subject: () => subject, body: () => body.filter(Boolean).join(' '), cta: i.type === 'ask' ? tx.ctaAsk : tx.cta };
}

function buildNoticeEmail({ lang: l, kind, items = [], days = 0 }) {
  const lang = langOf(l), tx = kind === 'goal_weekly' ? goalNotice(lang, items[0]) : NOTICE[lang][kind], eur = money(lang), date = day(lang), one = items[0] || {};
  const x = { n: items.length, days, ...(kind === 'cash_alert' ? { threshold: eur(one.threshold), min: eur(one.min), date: date(one.date), min_date: date(one.min_date) } : {}), ...(kind === 'quarter_missing' ? { n: one.n, covers: one.covers, q: one.number, date: date(one.deadline) } : {}), ...(kind === 'decision_result' ? { label: one.party, result: decisionLine(tx, one, eur) } : {}), ...(kind === 'webhook_off' ? { host: one.host, n: one.n, reason: deliveryReason(tx.reason, one.error) } : {}) };
  const subject = tx.subject(x);
  const list = kind === 'decision_result' ? (items.length > 1 ? items.map(i => `${i.party}: ${decisionLine(tx, i, eur)}`) : []) : kind === 'bills_due' ? items.slice(0, 20).map(i => [i.party, i.number, eur(i.total), date(i.date)].filter(Boolean).join(' · ')) : kind === 'quarter_missing' ? (one.list || []).map(i => [date(i.date), i.concept, eur(i.amount)].filter(Boolean).join(' · ')) : [];
  const html = baseTemplate({
    lang, title: subject,
    bodyHtml: `
      <h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(subject)}</h2>
      <p style="color:#c9c9c5;line-height:1.6;">${escapeHtml(tx.body(x))}</p>
      ${list.map(t => `<div style="color:#F5F5F5;font-size:14px;line-height:1.8;">${escapeHtml(t)}</div>`).join('')}
      <p style="margin:24px 0;"><a href="${APP_URL}${NOTICE_URL[kind]}" style="background:#1456A2;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;">${escapeHtml(tx.cta)}</a></p>
      <p style="color:#6b6b67;font-size:12px;line-height:1.6;">${escapeHtml(tx.off || NOTICE[lang].off)}</p>
    `
  });
  return { subject, html };
}
const sendNoticeEmail = ({ to, ...o }) => dispatch({ to, ...buildNoticeEmail(o) });

module.exports = { ACTIONS, NOTICE, DEAL, summaryLines, buildApprovalEmail, sendApprovalEmail, buildNoticeEmail, sendNoticeEmail };
