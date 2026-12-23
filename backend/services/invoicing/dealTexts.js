/**
 * services/invoicing/dealTexts.js — S22: los textos legales de aceptar un presupuesto con un enlace, en 6 idiomas.
 * Fuente única: el servidor los manda a la página del cliente, van en la confirmación y se guardan firmados con
 * lo que aceptó. Al cambiar uno, subir VERSION.
 *
 * Copiados del texto oficial (no se retocan):
 *   es                 anexo I del RDL 1/2007 (vigente a 25-01-2027) y arts. 98 y 106 bis · BOE-A-2007-20555
 *   en, fr, de, it, pl anexo I de la Directiva 2011/83/UE (consolidada 28-05-2022), con la instrucción 3 y los
 *                      nombres de los botones del art. 11 bis que pone la Directiva (UE) 2023/2673
 *   Claves: withdraw, confirm, A (modelo de información) y B (formulario).
 * Redactados por Nokfi: lo demás.
 */
'use strict';

const { LOCALES } = require('../../utils/mailer');
const { labels } = require('./pdf');

const VERSION = '2026-12-23';

const T = {
  es: {
    lang: 'español', accept: 'Aceptar con obligación de pago', withdraw: 'Desistir del contrato aquí', confirm: 'Confirmar desistimiento',
    startEarly: 'Quiero que empiece antes de que acaben los 14 días para desistir. Sé que, si después desisto, pagaré la parte ya hecha, y que cuando el servicio esté hecho del todo ya no podré desistir.',
    auto: (c) => `Las rebajas las contesta Nokfi solo, con las normas de ${c}. Dependen de cuánto pides y de cuánto adelantas, no de quién eres. Lo que ya te ha ofrecido no cambia mientras el presupuesto siga en vigor.`,
    autoTitle: 'Precio automático', who: 'Quién te lo ofrece', claims: 'Para cualquier duda o reclamación, usa ese teléfono o ese email.',
    price: 'Qué es y cuánto cuesta', priceText: 'Los conceptos de este presupuesto. El precio total, con impuestos incluidos, es el de la opción que elijas.',
    terms: 'Pago y plazo', pay: (m) => `Forma de pago: ${m}.`, dep: 'Si la opción que eliges pide una señal, se paga por transferencia. Es un pago a cuenta: se descuenta del total.',
    service: (d) => `El servicio estará hecho, como muy tarde, el ${d}.`, product: (d) => `Se entregará, como muy tarde, el ${d}.`,
    guaranteeTitle: 'Garantía', guarantee: 'Los productos, también las piezas que se pongan en un servicio, tienen la garantía legal de conformidad.',
    how: 'Cómo se acepta', howText: (l) => `Eliges una opción, revisas tus datos y pulsas «Aceptar con obligación de pago». Hasta ese momento puedes corregirlos. El contrato se hace en ${l}. Queda guardado, te llega por email y puedes volver a verlo en este enlace durante 12 meses.`,
    custom: 'No tienes derecho a desistir en 14 días, porque es un producto hecho a tu medida o claramente personalizado (artículo 103.c de la Ley General para la Defensa de los Consumidores y Usuarios).',
    urgent: 'No tienes derecho a desistir en 14 días, porque es una reparación o un mantenimiento urgente para el que pediste la visita (artículo 103.h de la Ley General para la Defensa de los Consumidores y Usuarios). Si en esa visita se hacen otros trabajos que no pediste, o se te venden productos que no sean las piezas necesarias, para ellos sí tienes ese derecho.',
    A: {
      title: 'Derecho de desistimiento',
      intro: 'Tiene usted derecho a desistir del presente contrato en un plazo de catorce días naturales sin necesidad de justificación.',
      service: 'El plazo de desistimiento expirará a los catorce días naturales del día de la celebración del contrato.',
      product: 'El plazo de desistimiento expirará a los catorce días naturales del día que usted o un tercero por usted indicado, distinto del transportista, adquirió la posesión material de los bienes.',
      notify: (w) => `Para ejercer el derecho de desistimiento, deberá usted notificarnos (${w}) su decisión de desistir del contrato a través de una declaración inequívoca (por ejemplo, una carta enviada por correo postal o correo electrónico). Podrá utilizar el modelo de formulario de desistimiento que figura a continuación, aunque su uso no es obligatorio.`,
      online: 'También puede ejercer su derecho de desistimiento en línea en este mismo enlace, con el botón «Desistir del contrato aquí». Si utiliza esta función en línea, le enviaremos sin demora indebida un acuse de recibo del desistimiento en un soporte duradero (por ejemplo, por correo electrónico), que incluirá su contenido y la fecha y hora de presentación.',
      time: 'Para cumplir el plazo de desistimiento, basta con que la comunicación relativa al ejercicio por su parte de este derecho sea enviada antes de que venza el plazo correspondiente.',
      effects: 'Consecuencias del desistimiento',
      refund: 'En caso de desistimiento por su parte, le devolveremos todos los pagos recibidos de usted, incluidos los gastos de entrega (con la excepción de los gastos adicionales resultantes de la elección por su parte de una modalidad de entrega diferente a la modalidad menos costosa de entrega ordinaria que ofrezcamos) sin ninguna demora indebida y, en todo caso, a más tardar catorce días naturales a partir de la fecha en la que se nos informe de su decisión de desistir del presente contrato. Procederemos a efectuar dicho reembolso utilizando el mismo medio de pago empleado por usted para la transacción inicial, a no ser que haya usted dispuesto expresamente lo contrario; en todo caso, no incurrirá en ningún gasto como consecuencia del reembolso.',
      hold: 'Podremos retener el reembolso hasta haber recibido los bienes, o hasta que usted haya presentado una prueba de la devolución de los mismos, según qué condición se cumpla primero.',
      back: 'Deberá usted devolvernos o entregarnos directamente los bienes a nosotros, sin ninguna demora indebida y, en cualquier caso, a más tardar en el plazo de catorce días naturales a partir de la fecha en que nos comunique su decisión de desistimiento del contrato. Se considerará cumplido el plazo si efectúa la devolución de los bienes antes de que haya concluido dicho plazo.',
      seller: 'Nos haremos cargo de los costes de devolución de los bienes.', buyer: 'Deberá usted asumir el coste directo de devolución de los bienes.',
      wear: 'Solo será usted responsable de la disminución de valor de los bienes resultante de una manipulación distinta a la necesaria para establecer la naturaleza, las características y el funcionamiento de los bienes.',
      part: 'Si usted ha solicitado que la prestación de servicios dé comienzo durante el período de desistimiento, nos abonará un importe proporcional a la parte ya prestada del servicio en el momento en que nos haya comunicado su desistimiento, en relación con el objeto total del contrato.'
    },
    B: { title: 'Modelo de formulario de desistimiento', only: '(sólo debe cumplimentar y enviar el presente formulario si desea desistir del contrato)', to: 'A la atención de', product: 'Por la presente le comunico/comunicamos (*) que desisto de mi/desistimos de nuestro (*) contrato de venta del siguiente bien:', service: 'Por la presente le comunico/comunicamos (*) que desisto de mi/desistimos de nuestro (*) contrato de prestación del siguiente servicio:', on: 'Pedido el/recibido el (*)', name: 'Nombre del consumidor y usuario o de los consumidores y usuarios', address: 'Domicilio del consumidor y usuario o de los consumidores y usuarios', sign: 'Firma del consumidor y usuario o de los consumidores y usuarios (solo si el presente formulario se presenta en papel)', date: 'Fecha', strike: '(*) Táchese lo que no proceda.' }
  },
  en: {
    lang: 'English', accept: 'Accept with obligation to pay', withdraw: 'Withdraw from contract here', confirm: 'Confirm withdrawal',
    startEarly: 'I want the work to start before the 14-day withdrawal period ends. I understand that if I withdraw later I will pay for the part already done, and that once the service has been fully carried out I can no longer withdraw.',
    auto: (c) => `Discounts are answered automatically by Nokfi, following the rules set by ${c}. They depend on how much you ask for and how much you pay in advance, not on who you are. What you have already been offered does not change while the quote is valid.`,
    autoTitle: 'Automated price', who: 'Who is making this offer', claims: 'For any question or complaint, use that phone number or email.',
    price: 'What it is and what it costs', priceText: 'The items in this quote. The total price, taxes included, is that of the option you choose.',
    terms: 'Payment and timing', pay: (m) => `Payment method: ${m}.`, dep: 'If the option you choose requires a deposit, it is paid by bank transfer. It is a payment on account: it is deducted from the total.',
    service: (d) => `The service will be completed by ${d} at the latest.`, product: (d) => `Delivery will be by ${d} at the latest.`,
    guaranteeTitle: 'Guarantee', guarantee: 'Goods, including parts fitted as part of a service, are covered by the legal guarantee of conformity.',
    how: 'How to accept', howText: (l) => `You choose an option, check your details and press “Accept with obligation to pay”. Until then you can correct them. The contract is concluded in ${l}. It is stored, sent to you by email, and you can see it again at this link for 12 months.`,
    custom: 'You do not have the right to withdraw within 14 days, because the goods are made to your specifications or clearly personalised (article 103.c of the Spanish Consumer Protection Act).',
    urgent: 'You do not have the right to withdraw within 14 days, because you specifically requested a visit for urgent repairs or maintenance (article 103.h of the Spanish Consumer Protection Act). If during that visit other work is done that you did not request, or you are sold goods other than the necessary parts, you do have that right for those.',
    A: {
      title: 'Right of withdrawal',
      intro: 'You have the right to withdraw from this contract within 14 days without giving any reason.',
      service: 'The withdrawal period will expire after 14 days from the day of the conclusion of the contract.',
      product: 'The withdrawal period will expire after 14 days from the day on which you acquire, or a third party other than the carrier and indicated by you acquires, physical possession of the goods.',
      notify: (w) => `To exercise the right of withdrawal, you must inform us (${w}) of your decision to withdraw from this contract by an unequivocal statement (e.g. a letter sent by post or email). You may use the attached model withdrawal form, but it is not obligatory.`,
      online: 'You can also exercise your right of withdrawal online at this same link, with the button “Withdraw from contract here”. If you use this online feature, we will send you an acknowledgement of receipt of the withdrawal on a durable medium (e.g. by email), including its content and the date and time of its submission, without undue delay.',
      time: 'To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of the right of withdrawal before the withdrawal period has expired.',
      effects: 'Effects of withdrawal',
      refund: 'If you withdraw from this contract, we shall reimburse to you all payments received from you, including the costs of delivery (with the exception of the supplementary costs resulting from your choice of a type of delivery other than the least expensive type of standard delivery offered by us), without undue delay and in any event not later than 14 days from the day on which we are informed about your decision to withdraw from this contract. We will carry out such reimbursement using the same means of payment as you used for the initial transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of such reimbursement.',
      hold: 'We may withhold reimbursement until we have received the goods back or you have supplied evidence of having sent back the goods, whichever is the earliest.',
      back: 'You shall send back the goods or hand them over to us, without undue delay and in any event not later than 14 days from the day on which you communicate your withdrawal from this contract to us. The deadline is met if you send back the goods before the period of 14 days has expired.',
      seller: 'We will bear the cost of returning the goods.', buyer: 'You will have to bear the direct cost of returning the goods.',
      wear: 'You are only liable for any diminished value of the goods resulting from the handling other than what is necessary to establish the nature, characteristics and functioning of the goods.',
      part: 'If you requested to begin the performance of services during the withdrawal period, you shall pay us an amount which is in proportion to what has been provided until you have communicated us your withdrawal from this contract, in comparison with the full coverage of the contract.'
    },
    B: { title: 'Model withdrawal form', only: '(complete and return this form only if you wish to withdraw from the contract)', to: 'To', product: 'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods:', service: 'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract for the provision of the following service:', on: 'Ordered on (*)/received on (*)', name: 'Name of consumer(s)', address: 'Address of consumer(s)', sign: 'Signature of consumer(s) (only if this form is notified on paper)', date: 'Date', strike: '(*) Delete as appropriate.' }
  },
  fr: {
    lang: 'français', accept: 'Accepter avec obligation de paiement', withdraw: 'Renoncer au contrat ici', confirm: 'Confirmer la rétractation',
    startEarly: 'Je veux que la prestation commence avant la fin du délai de rétractation de 14 jours. Je sais que, si je me rétracte ensuite, je paierai la partie déjà réalisée, et qu’une fois la prestation entièrement réalisée je ne pourrai plus me rétracter.',
    auto: (c) => `Les remises sont accordées automatiquement par Nokfi, selon les règles de ${c}. Elles dépendent de ce que vous demandez et de ce que vous versez d’avance, pas de qui vous êtes. Ce qui vous a déjà été proposé ne change pas tant que le devis est valable.`,
    autoTitle: 'Prix automatisé', who: 'Qui vous fait cette offre', claims: 'Pour toute question ou réclamation, utilisez ce téléphone ou cet email.',
    price: 'De quoi il s’agit et combien cela coûte', priceText: 'Les postes de ce devis. Le prix total, taxes comprises, est celui de l’option que vous choisissez.',
    terms: 'Paiement et délai', pay: (m) => `Mode de paiement : ${m}.`, dep: 'Si l’option choisie prévoit un acompte, il se paie par virement. Il est déduit du total.',
    service: (d) => `La prestation sera réalisée au plus tard le ${d}.`, product: (d) => `La livraison aura lieu au plus tard le ${d}.`,
    guaranteeTitle: 'Garantie', guarantee: 'Les biens, y compris les pièces posées lors d’une prestation, bénéficient de la garantie légale de conformité.',
    how: 'Comment accepter', howText: (l) => `Vous choisissez une option, vérifiez vos données et appuyez sur « Accepter avec obligation de paiement ». Jusque-là, vous pouvez les corriger. Le contrat est conclu en ${l}. Il est conservé, vous est envoyé par email et reste consultable sur ce lien pendant 12 mois.`,
    custom: 'Vous n’avez pas de droit de rétractation de 14 jours, car il s’agit d’un bien confectionné selon vos spécifications ou nettement personnalisé (article 103.c de la loi espagnole de protection des consommateurs).',
    urgent: 'Vous n’avez pas de droit de rétractation de 14 jours, car vous avez expressément demandé une visite pour des travaux urgents d’entretien ou de réparation (article 103.h de la loi espagnole de protection des consommateurs). Si, lors de cette visite, d’autres travaux non demandés sont effectués ou si des biens autres que les pièces nécessaires vous sont vendus, vous avez ce droit pour ceux-ci.',
    A: {
      title: 'Droit de rétractation',
      intro: 'Vous avez le droit de vous rétracter du présent contrat sans donner de motif dans un délai de quatorze jours.',
      service: 'Le délai de rétractation expire quatorze jours après le jour de la conclusion du contrat.',
      product: 'Le délai de rétractation expire quatorze jours après le jour où vous-même, ou un tiers autre que le transporteur et désigné par vous, prend physiquement possession du bien.',
      notify: (w) => `Pour exercer le droit de rétractation, vous devez nous notifier (${w}) votre décision de rétractation du présent contrat au moyen d’une déclaration dénuée d’ambiguïté (par exemple, lettre envoyée par la poste ou courrier électronique). Vous pouvez utiliser le modèle de formulaire de rétractation mais ce n’est pas obligatoire.`,
      online: 'Vous pouvez également exercer votre droit de rétractation en ligne sur ce même lien, avec le bouton « Renoncer au contrat ici ». Si vous utilisez cette fonctionnalité en ligne, nous vous enverrons, sans retard excessif, un accusé de réception de la rétractation sur un support durable (par exemple, par courriel), y compris son contenu ainsi que la date et l’heure de sa soumission.',
      time: 'Pour que le délai de rétractation soit respecté, il suffit que vous transmettiez votre communication relative à l’exercice du droit de rétractation avant l’expiration du délai de rétractation.',
      effects: 'Effets de la rétractation',
      refund: 'En cas de rétractation de votre part du présent contrat, nous vous rembourserons tous les paiements reçus de vous, y compris les frais de livraison (à l’exception des frais supplémentaires découlant du fait que vous avez choisi, le cas échéant, un mode de livraison autre que le mode moins coûteux de livraison standard proposé par nous) sans retard excessif et, en tout état de cause, au plus tard quatorze jours à compter du jour où nous sommes informés de votre décision de rétractation du présent contrat. Nous procéderons au remboursement en utilisant le même moyen de paiement que celui que vous aurez utilisé pour la transaction initiale, sauf si vous convenez expressément d’un moyen différent; en tout état de cause, ce remboursement n’occasionnera pas de frais pour vous.',
      hold: 'Nous pouvons différer le remboursement jusqu’à ce que nous ayons reçu le bien ou jusqu’à ce que vous ayez fourni une preuve d’expédition du bien, la date retenue étant celle du premier de ces faits.',
      back: 'Vous devrez renvoyer ou rendre le bien, à nous-mêmes, sans retard excessif et, en tout état de cause, au plus tard quatorze jours après que vous nous aurez communiqué votre décision de rétractation du présent contrat. Ce délai est réputé respecté si vous renvoyez le bien avant l’expiration du délai de quatorze jours.',
      seller: 'Nous prendrons en charge les frais de renvoi du bien.', buyer: 'Vous devrez prendre en charge les frais directs de renvoi du bien.',
      wear: 'Votre responsabilité n’est engagée qu’à l’égard de la dépréciation du bien résultant de manipulations autres que celles nécessaires pour établir la nature, les caractéristiques et le bon fonctionnement de ce bien.',
      part: 'Si vous avez demandé de commencer la prestation de services pendant le délai de rétractation, vous devrez nous payer un montant proportionnel à ce qui vous a été fourni jusqu’au moment où vous nous avez informé de votre rétractation du présent contrat, par rapport à l’ensemble des prestations prévues par le contrat.'
    },
    B: { title: 'Modèle de formulaire de rétractation', only: '(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat)', to: 'À l’attention de', product: 'Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien ci-dessous :', service: 'Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat pour la prestation de service ci-dessous :', on: 'Commandé le (*)/reçu le (*)', name: 'Nom du (des) consommateur(s)', address: 'Adresse du (des) consommateur(s)', sign: 'Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier)', date: 'Date', strike: '(*) Rayez la mention inutile.' }
  },
  de: {
    lang: 'Deutsch', accept: 'Zahlungspflichtig annehmen', withdraw: 'Vertrag widerrufen', confirm: 'Widerruf bestätigen',
    startEarly: 'Ich möchte, dass vor Ablauf der 14-tägigen Widerrufsfrist begonnen wird. Mir ist bekannt, dass ich bei einem späteren Widerruf den bereits erbrachten Teil bezahle und dass ich nicht mehr widerrufen kann, sobald die Dienstleistung vollständig erbracht ist.',
    auto: (c) => `Über Nachlässe entscheidet Nokfi automatisch nach den Regeln von ${c}. Sie hängen davon ab, wie viel verlangt und wie viel angezahlt wird, nicht von der Person. Was bereits angeboten wurde, ändert sich nicht, solange das Angebot gültig ist.`,
    autoTitle: 'Automatisierter Preis', who: 'Wer dieses Angebot macht', claims: 'Fragen und Beschwerden bitte an diese Telefonnummer oder E-Mail-Adresse.',
    price: 'Was es ist und was es kostet', priceText: 'Die Positionen dieses Angebots. Der Gesamtpreis einschließlich Steuern ist der der gewählten Option.',
    terms: 'Zahlung und Termin', pay: (m) => `Zahlungsart: ${m}.`, dep: 'Verlangt die gewählte Option eine Anzahlung, wird sie per Überweisung bezahlt. Sie wird vom Gesamtbetrag abgezogen.',
    service: (d) => `Die Dienstleistung wird spätestens am ${d} erbracht sein.`, product: (d) => `Die Lieferung erfolgt spätestens am ${d}.`,
    guaranteeTitle: 'Gewährleistung', guarantee: 'Für Waren, auch für bei einer Dienstleistung eingebaute Teile, besteht das gesetzliche Gewährleistungsrecht.',
    how: 'So wird angenommen', howText: (l) => `Option wählen, Daten prüfen und auf „Zahlungspflichtig annehmen“ klicken. Bis dahin lassen sich die Daten korrigieren. Der Vertrag wird auf ${l} geschlossen. Er wird gespeichert, per E-Mail zugesandt und bleibt 12 Monate lang unter diesem Link abrufbar.`,
    custom: 'Es besteht kein 14-tägiges Widerrufsrecht, weil die Ware nach Kundenspezifikation angefertigt wird oder eindeutig auf die persönlichen Bedürfnisse zugeschnitten ist (Artikel 103.c des spanischen Verbraucherschutzgesetzes).',
    urgent: 'Es besteht kein 14-tägiges Widerrufsrecht, weil ausdrücklich ein Besuch für dringende Reparatur- oder Instandhaltungsarbeiten verlangt wurde (Artikel 103.h des spanischen Verbraucherschutzgesetzes). Werden bei diesem Besuch weitere, nicht verlangte Arbeiten ausgeführt oder andere Waren als die nötigen Ersatzteile verkauft, besteht das Widerrufsrecht dafür.',
    A: {
      title: 'Widerrufsrecht',
      intro: 'Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen.',
      service: 'Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.',
      product: 'Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag, an dem Sie oder ein von Ihnen benannter Dritter, der nicht der Beförderer ist, die Waren in Besitz genommen haben bzw. hat.',
      notify: (w) => `Um Ihr Widerrufsrecht auszuüben, müssen Sie uns (${w}) mittels einer eindeutigen Erklärung (z. B. mit der Post versandter Brief oder E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.`,
      online: 'Sie können Ihr Widerrufsrecht auch online unter diesem Link mit der Schaltfläche „Vertrag widerrufen“ ausüben. Wenn Sie diese Online-Funktion nutzen, übermitteln wir Ihnen auf einem dauerhaften Datenträger (z. B. durch eine E-Mail) unverzüglich eine Eingangsbestätigung mit Informationen zum Inhalt der Widerrufserklärung sowie dem Datum und der Uhrzeit ihres Eingangs.',
      time: 'Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.',
      effects: 'Folgen des Widerrufs',
      refund: 'Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, einschließlich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.',
      hold: 'Wir können die Rückzahlung verweigern, bis wir die Waren wieder zurückerhalten haben oder bis Sie den Nachweis erbracht haben, dass Sie die Waren zurückgesandt haben, je nachdem, welches der frühere Zeitpunkt ist.',
      back: 'Sie haben die Waren unverzüglich und in jedem Fall spätestens binnen vierzehn Tagen ab dem Tag, an dem Sie uns über den Widerruf dieses Vertrags unterrichten, an uns zurückzusenden oder zu übergeben. Die Frist ist gewahrt, wenn Sie die Waren vor Ablauf der Frist von vierzehn Tagen absenden.',
      seller: 'Wir tragen die Kosten der Rücksendung der Waren.', buyer: 'Sie tragen die unmittelbaren Kosten der Rücksendung der Waren.',
      wear: 'Sie müssen für einen etwaigen Wertverlust der Waren nur aufkommen, wenn dieser Wertverlust auf einen zur Prüfung der Beschaffenheit, Eigenschaften und Funktionsweise der Waren nicht notwendigen Umgang mit ihnen zurückzuführen ist.',
      part: 'Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen soll, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.'
    },
    B: { title: 'Muster-Widerrufsformular', only: '(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück)', to: 'An', product: 'Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren:', service: 'Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung:', on: 'Bestellt am (*)/erhalten am (*)', name: 'Name des/der Verbraucher(s)', address: 'Anschrift des/der Verbraucher(s)', sign: 'Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)', date: 'Datum', strike: '(*) Unzutreffendes streichen.' }
  },
  it: {
    lang: 'italiano', accept: 'Accetta con obbligo di pagare', withdraw: 'Recedere dal contratto qui', confirm: 'Conferma recesso',
    startEarly: 'Voglio che il servizio inizi prima della fine dei 14 giorni per recedere. So che, se poi recedo, pagherò la parte già eseguita e che, una volta eseguito del tutto il servizio, non potrò più recedere.',
    auto: (c) => `Agli sconti risponde Nokfi in automatico, con le regole di ${c}. Dipendono da quanto chiedi e da quanto anticipi, non da chi sei. Ciò che ti è già stato offerto non cambia finché il preventivo è valido.`,
    autoTitle: 'Prezzo automatico', who: 'Chi ti fa l’offerta', claims: 'Per qualsiasi domanda o reclamo, usa quel telefono o quell’email.',
    price: 'Che cos’è e quanto costa', priceText: 'Le voci di questo preventivo. Il prezzo totale, imposte incluse, è quello dell’opzione che scegli.',
    terms: 'Pagamento e tempi', pay: (m) => `Pagamento: ${m}.`, dep: 'Se l’opzione scelta prevede un acconto, si paga con bonifico. Viene detratto dal totale.',
    service: (d) => `Il servizio sarà eseguito al più tardi il ${d}.`, product: (d) => `La consegna avverrà al più tardi il ${d}.`,
    guaranteeTitle: 'Garanzia', guarantee: 'I beni, compresi i pezzi montati durante un servizio, sono coperti dalla garanzia legale di conformità.',
    how: 'Come si accetta', howText: (l) => `Scegli un’opzione, controlli i tuoi dati e premi «Accetta con obbligo di pagare». Fino a quel momento puoi correggerli. Il contratto si conclude in ${l}. Resta salvato, ti arriva per email e puoi rivederlo a questo link per 12 mesi.`,
    custom: 'Non hai il diritto di recedere entro 14 giorni, perché si tratta di un bene confezionato su misura o chiaramente personalizzato (articolo 103.c della legge spagnola sulla tutela dei consumatori).',
    urgent: 'Non hai il diritto di recedere entro 14 giorni, perché hai richiesto specificamente una visita per lavori urgenti di riparazione o manutenzione (articolo 103.h della legge spagnola sulla tutela dei consumatori). Se durante la visita si eseguono altri lavori non richiesti o ti vengono venduti beni diversi dai pezzi necessari, per questi hai tale diritto.',
    A: {
      title: 'Diritto di recesso',
      intro: 'Lei ha il diritto di recedere dal contratto, senza indicarne le ragioni, entro 14 giorni.',
      service: 'Il periodo di recesso scade dopo 14 giorni dal giorno della conclusione del contratto.',
      product: 'Il periodo di recesso scade dopo 14 giorni dal giorno in cui Lei o un terzo, diverso dal vettore e da Lei designato, acquisisce il possesso fisico dei beni.',
      notify: (w) => `Per esercitare il diritto di recesso, Lei è tenuto a informarci (${w}) della Sua decisione di recedere dal presente contratto tramite una dichiarazione esplicita (per esempio una lettera inviata per posta o posta elettronica). A tal fine può utilizzare il modulo tipo di recesso allegato, ma non è obbligatorio.`,
      online: 'È inoltre possibile esercitare il diritto di recesso online su questo stesso link, con il pulsante «Recedere dal contratto qui». Se si utilizza questa funzionalità online, trasmetteremo senza indebito ritardo un avviso di ricevimento del recesso su un supporto durevole (ad esempio tramite posta elettronica), compresi il suo contenuto e la data e l’ora della sua trasmissione.',
      time: 'Per rispettare il termine di recesso, è sufficiente che Lei invii la comunicazione relativa all’esercizio del diritto di recesso prima della scadenza del periodo di recesso.',
      effects: 'Effetti del recesso',
      refund: 'Se Lei recede dal presente contratto, Le saranno rimborsati tutti i pagamenti che ha effettuato a nostro favore, compresi i costi di consegna (ad eccezione dei costi supplementari derivanti dalla Sua eventuale scelta di un tipo di consegna diverso dal tipo meno costoso di consegna standard da noi offerto), senza indebito ritardo e in ogni caso non oltre 14 giorni dal giorno in cui siamo informati della Sua decisione di recedere dal presente contratto. Detti rimborsi saranno effettuati utilizzando lo stesso mezzo di pagamento da Lei usato per la transazione iniziale, salvo che Lei non abbia espressamente convenuto altrimenti; in ogni caso, non dovrà sostenere alcun costo quale conseguenza di tale rimborso.',
      hold: 'Il rimborso può essere sospeso fino al ricevimento dei beni oppure fino all’avvenuta dimostrazione da parte del consumatore di aver rispedito i beni, se precedente.',
      back: 'È pregato di rispedire i beni o di consegnarli a noi, senza indebiti ritardi e in ogni caso entro 14 giorni dal giorno in cui ci ha comunicato il suo recesso dal presente contratto. Il termine è rispettato se Lei rispedisce i beni prima della scadenza del periodo di 14 giorni.',
      seller: 'I costi della restituzione dei beni saranno a nostro carico.', buyer: 'I costi diretti della restituzione dei beni saranno a Suo carico.',
      wear: 'Lei è responsabile solo della diminuzione del valore dei beni risultante da una manipolazione del bene diversa da quella necessaria per stabilire la natura, le caratteristiche e il funzionamento dei beni.',
      part: 'Se Lei ha chiesto di iniziare la prestazione di servizi durante il periodo di recesso, è tenuto a pagarci un importo proporzionale a quanto fornito fino al momento in cui Lei ci ha comunicato il Suo recesso dal presente contratto, rispetto a tutte le prestazioni previste dal contratto.'
    },
    B: { title: 'Modulo di recesso tipo', only: '(compilare e restituire il presente modulo solo se si desidera recedere dal contratto)', to: 'Destinatario', product: 'Con la presente io/noi (*) notifichiamo il recesso dal mio/nostro (*) contratto di vendita dei seguenti beni:', service: 'Con la presente io/noi (*) notifichiamo il recesso dal mio/nostro (*) contratto di vendita dei seguenti servizi:', on: 'Ordinato il (*)/ricevuto il (*)', name: 'Nome del/dei consumatore(i)', address: 'Indirizzo del/dei consumatore(i)', sign: 'Firma del/dei consumatore(i) (solo se il presente modulo è notificato in versione cartacea)', date: 'Data', strike: '(*) Cancellare la dicitura inutile.' }
  },
  pl: {
    lang: 'polskim', accept: 'Akceptuję z obowiązkiem zapłaty', withdraw: 'Odstąp od umowy tutaj', confirm: 'Potwierdź odstąpienie od umowy',
    startEarly: 'Chcę, aby usługa rozpoczęła się przed upływem 14 dni na odstąpienie od umowy. Wiem, że jeśli później odstąpię, zapłacę za część już wykonaną, a po pełnym wykonaniu usługi nie będę już mieć prawa do odstąpienia.',
    auto: (c) => `Na prośby o rabat Nokfi odpowiada automatycznie według zasad firmy ${c}. Rabat zależy od tego, o jaką cenę prosisz i ile płacisz z góry, a nie od tego, kim jesteś. To, co już zaproponowano, nie zmieni się, dopóki oferta jest ważna.`,
    autoTitle: 'Cena automatyczna', who: 'Kto składa ofertę', claims: 'W razie pytań lub reklamacji skorzystaj z tego telefonu lub adresu e-mail.',
    price: 'Co to jest i ile kosztuje', priceText: 'Pozycje tej oferty. Cena całkowita, z podatkami, to cena wybranej opcji.',
    terms: 'Płatność i termin', pay: (m) => `Forma płatności: ${m}.`, dep: 'Jeśli wybrana opcja wymaga zaliczki, płaci się ją przelewem. Zaliczka jest odliczana od całości.',
    service: (d) => `Usługa zostanie wykonana najpóźniej ${d}.`, product: (d) => `Dostawa nastąpi najpóźniej ${d}.`,
    guaranteeTitle: 'Gwarancja', guarantee: 'Towary, także części zamontowane w ramach usługi, są objęte ustawową odpowiedzialnością za zgodność z umową.',
    how: 'Jak zaakceptować', howText: (l) => `Wybierasz opcję, sprawdzasz swoje dane i klikasz „Akceptuję z obowiązkiem zapłaty”. Do tego momentu możesz je poprawić. Umowa jest zawierana w języku ${l}. Zostaje zapisana, przychodzi e-mailem i przez 12 miesięcy można ją zobaczyć pod tym linkiem.`,
    custom: 'Nie przysługuje Ci prawo do odstąpienia w ciągu 14 dni, ponieważ towar jest wyprodukowany według Twojej specyfikacji lub wyraźnie zindywidualizowany (art. 103 lit. c hiszpańskiej ustawy o ochronie konsumentów).',
    urgent: 'Nie przysługuje Ci prawo do odstąpienia w ciągu 14 dni, ponieważ wyraźnie zażądano wizyty w celu pilnej naprawy lub konserwacji (art. 103 lit. h hiszpańskiej ustawy o ochronie konsumentów). Jeśli podczas tej wizyty zostaną wykonane inne, niezamówione prace lub sprzedane towary inne niż niezbędne części, w odniesieniu do nich masz to prawo.',
    A: {
      title: 'Prawo do odstąpienia od umowy',
      intro: 'Mają Państwo prawo odstąpić od niniejszej umowy w terminie 14 dni bez podania jakiejkolwiek przyczyny.',
      service: 'Okres na odstąpienie od umowy wygasa po upływie 14 dni od dnia zawarcia umowy.',
      product: 'Okres na odstąpienie od umowy wygasa po upływie 14 dni od dnia, w którym weszli Państwo w fizyczne posiadanie towarów lub w którym osoba trzecia inna niż przewoźnik i wskazana przez Państwa weszła w fizyczne posiadanie towarów.',
      notify: (w) => `Aby skorzystać z prawa do odstąpienia od umowy, muszą Państwo poinformować nas (${w}) o swojej decyzji o odstąpieniu od niniejszej umowy w drodze jednoznacznego oświadczenia (na przykład pismo wysłane pocztą lub pocztą elektroniczną). Mogą Państwo skorzystać z wzoru formularza odstąpienia od umowy, jednak nie jest to obowiązkowe.`,
      online: 'Mogą Państwo również wykonać prawo do odstąpienia od umowy przez internet na stronie, do której prowadzi ten link, przyciskiem „Odstąp od umowy tutaj”. Jeżeli korzystają Państwo z tej funkcji internetowej, bez zbędnej zwłoki prześlemy Państwu potwierdzenie otrzymania informacji o odstąpieniu od umowy na trwałym nośniku (na przykład pocztą elektroniczną), w tym jego treść oraz datę i godzinę złożenia.',
      time: 'Aby zachować termin odstąpienia od umowy, wystarczy, aby wysłali Państwo informację dotyczącą wykonania przysługującego Państwu prawa do odstąpienia od umowy przed upływem terminu do odstąpienia od umowy.',
      effects: 'Skutki odstąpienia od umowy',
      refund: 'W przypadku odstąpienia od niniejszej umowy zwracamy Państwu wszystkie otrzymane od Państwa płatności, w tym koszty dostarczenia (z wyjątkiem dodatkowych kosztów wynikających z wybranego przez Państwa sposobu dostarczenia innego niż najtańszy standardowy sposób dostarczenia oferowany przez nas), bez zbędnej zwłoki, a w każdym przypadku nie później niż 14 dni od dnia, w którym zostaliśmy poinformowani o Państwa decyzji o wykonaniu prawa do odstąpienia od niniejszej umowy. Zwrotu płatności dokonamy przy użyciu takich samych sposobów płatności, jakie zostały przez Państwa użyte w początkowej transakcji, chyba że wyraźnie zgodziliście się Państwo na inne rozwiązanie; w każdym przypadku nie poniosą Państwo żadnych opłat w związku z tym zwrotem.',
      hold: 'Możemy wstrzymać się ze zwrotem płatności do czasu otrzymania towarów lub do czasu dostarczenia nam dowodu ich odesłania, w zależności od tego, które zdarzenie nastąpi najwcześniej.',
      back: 'Proszę odesłać lub przekazać nam towary, bez zbędnej zwłoki, a w każdym razie nie później niż 14 dni od dnia, w którym poinformowali nas Państwo o swoim odstąpieniu od niniejszej umowy. Termin jest zachowany, jeżeli odeślą Państwo towary przed upływem terminu 14 dni.',
      seller: 'Ponosimy koszty zwrotu towarów.', buyer: 'Będą Państwo musieli ponieść bezpośrednie koszty zwrotu towarów.',
      wear: 'Odpowiadają Państwo tylko za jakiekolwiek zmniejszenie wartości towarów wynikające z obchodzenia się z nimi w sposób inny niż było to konieczne do stwierdzenia charakteru, cech i sposobu działania towarów.',
      part: 'Jeżeli zażądali Państwo rozpoczęcia świadczenia usług w okresie na odstąpienie od umowy, zapłacą nam Państwo kwotę proporcjonalną do zakresu świadczeń spełnionych do chwili, w której poinformowali nas Państwo o swoim odstąpieniu od niniejszej umowy, w porównaniu z całym zakresem umowy.'
    },
    B: { title: 'Wzór formularza odstąpienia od umowy', only: '(formularz ten należy wypełnić i odesłać tylko w przypadku chęci odstąpienia od umowy)', to: 'Adresat', product: 'Ja/My (*) niniejszym informuję/informujemy (*) o moim/naszym (*) odstąpieniu od umowy sprzedaży następujących towarów:', service: 'Ja/My (*) niniejszym informuję/informujemy (*) o moim/naszym (*) odstąpieniu od umowy o świadczenie następującej usługi:', on: 'Data zamówienia (*)/odbioru (*)', name: 'Imię i nazwisko konsumenta(-ów)', address: 'Adres konsumenta(-ów)', sign: 'Podpis konsumenta(-ów) (tylko jeżeli formularz jest przesyłany w wersji papierowej)', date: 'Data', strike: '(*) Niepotrzebne skreślić.' }
  }
};

/** Conceptos de la señal en la factura. */
const DEPOSIT = {
  es: { dep: (p, n) => `Señal del ${p} % del presupuesto ${n}`, off: (n) => `Señal ya facturada, ${n}` },
  en: { dep: (p, n) => `${p}% deposit on quote ${n}`, off: (n) => `Deposit already invoiced, ${n}` },
  fr: { dep: (p, n) => `Acompte de ${p} % sur le devis ${n}`, off: (n) => `Acompte déjà facturé, ${n}` },
  de: { dep: (p, n) => `Anzahlung von ${p} % auf Angebot ${n}`, off: (n) => `Bereits berechnete Anzahlung, ${n}` },
  it: { dep: (p, n) => `Acconto del ${p} % sul preventivo ${n}`, off: (n) => `Acconto già fatturato, ${n}` },
  pl: { dep: (p, n) => `Zaliczka ${p}% do oferty ${n}`, off: (n) => `Zaliczka już zafakturowana, ${n}` }
};

const langOf = (l) => (Object.hasOwn(T, l) ? l : 'es');
const day = (iso, lang) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const contact = (c) => [c.name, c.tax_id, c.address, `${c.postal_code} ${c.city}`.trim(), c.phone, c.email].filter(Boolean).join(', ');
const depositLabel = (lang, pct, number) => DEPOSIT[langOf(lang)].dep(pct, number);
const deductLabel = (lang, number) => DEPOSIT[langOf(lang)].off(number);

/** Botones y casillas: valen para cualquier cliente. */
const actions = (l) => { const { accept, withdraw, confirm, startEarly } = T[langOf(l)]; return { accept, withdraw, confirm, start_early: startEarly }; };

/**
 * La información del art. 97.1 que toca, en un idioma: [{ title, text: [párrafos], form? }].
 * o = { company, consumer: { kind, by_date, right, return_cost }, negotiate, deposit, payment_method, contract_lang, lines }
 */
function info(l, o) {
  const lang = langOf(l), t = T[lang], c = o.consumer, A = t.A, B = t.B, who = contact(o.company), product = c.kind === 'product';
  const out = [
    { title: t.who, text: [who, t.claims] },
    { title: t.price, text: [t.priceText] },
    { title: t.terms, text: [t.pay(lang === 'de' ? labels(lang).methods[o.payment_method] : labels(lang).methods[o.payment_method].toLowerCase()), ...(o.deposit ? [t.dep] : []), (product ? t.product : t.service)(day(c.by_date, lang))] },
    ...(o.negotiate ? [{ title: t.autoTitle, text: [t.auto(o.company.name)] }] : [])
  ];
  if (c.right !== 'yes') out.push({ title: A.title, text: [t[c.right]] });
  else {
    out.push({ title: A.title, text: [A.intro, product ? A.product : A.service, A.notify(who), A.online, A.time] });
    out.push({ title: A.effects, text: product ? [A.refund, A.hold, A.back, c.return_cost === 'seller' ? A.seller : A.buyer, A.wear] : [A.refund, A.part] });
    out.push({ title: B.title, form: true, text: [B.only, `${B.to}: ${contact({ ...o.company, tax_id: '', phone: '' })}`, `${product ? B.product : B.service} ${o.lines.map(x => x.description).join('; ')}`, ...[B.on, B.name, B.address, B.sign, B.date].map(x => `${x}:`), B.strike] });
  }
  // En su idioma, cómo se llama a sí mismo el idioma del contrato (y «español» si se lo enseñamos también en español).
  out.push({ title: t.guaranteeTitle, text: [t.guarantee] }, { title: t.how, text: [t.howText(langName(o.contract_lang, lang))] });
  return out;
}
const langName = (code, inLang) => { try { const n = new Intl.DisplayNames([inLang], { type: 'language' }).of(langOf(code)); return inLang === 'pl' ? n.replace(/ski$/, 'skim').replace(/cki$/, 'ckim') : n; } catch { return T[langOf(code)].lang; } };

module.exports = { VERSION, LANGS: Object.keys(T), T, actions, info, depositLabel, deductLabel, langOf, day, contact };
