/**
 * Términos de uso de Nokfi. Castellano = versión que prevalece; inglés =
 * traducción (se muestra también en fr/it/de/pl con un aviso). Describe solo
 * lo que la aplicación hace de verdad (planes, prueba, cancelación en Stripe,
 * cuota de IA, reclamación de cobros, enlace de gestoría). Si cambia el
 * producto o la facturación, actualizar aquí y la fecha.
 */
export const TERMS = {
  es: {
    title: 'Términos de uso',
    updated: 'Última actualización: 29 de diciembre de 2026',
    intro: 'Estos términos regulan el uso de Nokfi (nokfi.app), una aplicación web de análisis financiero y facturación para autónomos y pymes. Al activar una licencia o usar la aplicación los aceptas. Están escritos para entenderse; si algo no queda claro, escríbenos.',
    sections: [
      { h: 'Quién presta el servicio', ps: ['{OWNER}. Soporte: soporte@nokfi.app.'] },
      { h: 'Qué es Nokfi y qué no es', ps: [
        'Nokfi te ayuda a entender tus números: emite tus facturas, lleva un libro de facturas, estima tus impuestos trimestrales (modelos 303 y 130), sigue tus cobros, prevé tu caja y genera informes con inteligencia artificial.',
        'Nokfi NO es una asesoría fiscal, contable ni jurídica. Las cifras de impuestos, previsiones y comparativas son estimaciones orientativas calculadas con los datos que tú introduces. No presentan ningún modelo ante Hacienda ni sustituyen a tu gestoría. Revisa siempre los resultados antes de tomar decisiones o presentar declaraciones.',
        'Los informes y textos generados por inteligencia artificial pueden contener errores. Nokfi calcula por sí mismo las cifras que puede calcular (notas de salud, totales, impuestos) y la IA las interpreta, pero debes contrastar cualquier recomendación antes de aplicarla.'
      ] },
      { h: 'Tu cuenta', list: [
        'La licencia es personal para tu negocio. Eres responsable de guardar tu clave de licencia y tu contraseña y de lo que se haga con ellas.',
        'Debes ser mayor de edad. Nokfi es un servicio para profesionales y empresas: al contratarlo declaras que es para tu actividad profesional o empresarial, salvo que en la página de pago indiques que contratas como particular.',
        'Los datos que introduces deben ser tuyos o de tu negocio, o tener derecho a tratarlos.'
      ] },
      { h: 'Planes, prueba y pagos', list: [
        'Los planes (Mini, Pro y Max) y sus precios se muestran en nokfi.app/pricing. Se pagan por adelantado cada mes con tarjeta a través de Stripe; Nokfi no ve ni guarda los datos de tu tarjeta.',
        'El plan Mini incluye 14 días de prueba. Si cancelas antes de que termine no se te cobra nada; si no, el día 14 se cobra el primer mes.',
        'Cada plan incluye unos créditos de IA al día (1 crédito = 1 análisis o lectura de facturas con IA), que se renuevan cada día. El asistente de chat tiene sus propios límites de uso razonable.',
        'Con un plan activo puedes comprar paquetes de créditos (pago único, por el precio que se muestra en nokfi.app/pricing). Los créditos de los paquetes no caducan, se gastan cuando se acaban los créditos del día y sirven igual en la web y en la API. Los paquetes no son reembolsables, salvo que contrates como particular y desistas en plazo. Si se abre una disputa o contracargo de un paquete, se retiran los créditos de ese paquete (los que queden); tu cuenta y tu plan siguen igual.',
        'Puedes cambiar de plan desde Configuración → Plan («Cambiar de plan»). Cualquier cambio, a un plan mayor o menor, se cobra ese mismo día por el precio completo del plan nuevo y empieza un periodo nuevo de un mes desde ese día, sin prorrateos, descuentos ni devolución de lo que quedaba del plan anterior. Si el cobro falla, el plan no cambia. Si cambias durante la prueba, la prueba termina y se cobra ese día.',
        'Si no se puede cobrar una renovación mensual, la suscripción se detiene y la cuenta queda bloqueada hasta que pagues un plan nuevo; tus datos se conservan.',
        'Podemos cambiar los precios avisándote con al menos 30 días de antelación; el nuevo precio se aplicará a partir de la siguiente renovación y podrás cancelar antes.'
      ] },
      { h: 'Cancelación y reembolsos', ps: [
        'Puedes cancelar cuando quieras desde Configuración → Plan («Cancelar plan»). Mantienes el acceso hasta el final del periodo pagado y no se renueva. No se reembolsan periodos ya iniciados, salvo que la ley lo exija o que el servicio no haya funcionado por causa nuestra.',
        'Si contratas como particular, además puedes desistir en los primeros 14 días, como se explica a continuación.'
      ] },
      { h: 'Si contratas como particular: derecho a desistir', list: [
        'Tienes 14 días naturales para desistir sin dar motivos, desde que contratas un plan, cambias de plan o compras un paquete de créditos.',
        'Se hace en nokfi.app/app/desistir, con el botón «Desistir del contrato aquí» que verás en Configuración → Plan y al pie de la web, o escribiendo a soporte@nokfi.app. En esa página están la información completa sobre este derecho y el modelo de formulario. Te enviamos un acuse de recibo por email.',
        'Al contratar pides empezar a usar Nokfi desde el primer día. Por eso, si desistes, pagas la parte que ya hayas usado: los días de plan empezados y los créditos de paquetes gastados. El resto te lo devolvemos con el mismo medio de pago, como muy tarde 14 días después de que desistas. Por ejemplo, de un plan de 20 € del que has usado 4 de 30 días, te devolvemos 17,34 €.',
        'Si desistes de tu plan, termina en el momento, no se te cobra nada más y ya no puedes entrar en tu cuenta. Si quieres tus datos, descárgalos antes desde Configuración → Mis datos.',
        'Este derecho es solo para quien contrata al margen de una actividad profesional o empresarial. Si usas Nokfi para tu negocio (por ejemplo, si has emitido facturas con él) no se aplica, aunque al contratar hayas indicado lo contrario; puedes cancelar tu plan cuando quieras.'
      ] },
      { h: 'Emails a tus clientes (reclamación automática de cobros)', list: [
        'Si activas la reclamación automática, Nokfi envía recordatorios de pago a las direcciones de email que tú indicas en tus facturas, en nombre de tu empresa y con respuesta directa a tu email. Tú decides activarlo y a quién se envía.',
        'Eres responsable de que esos emails sean legítimos: que la deuda exista y sea exigible, que el email pertenezca a tu cliente y que el contenido sea correcto. Si el cliente ya ha pagado, marca la factura como cobrada para que no reciba más avisos.',
        'Para estos datos de tus clientes tú eres el responsable del tratamiento y Nokfi el encargado, según el contrato de encargo de tratamiento (nokfi.app/encargo-tratamiento), que forma parte de estos términos.'
      ] },
      { h: 'Emisión de facturas y VERI*FACTU', list: [
        'Puedes emitir facturas en nombre de tu negocio. Nokfi las numera de forma correlativa, calcula los importes con los datos que introduces y genera el PDF, la factura electrónica (UBL, Facturae, Factur-X) y el registro de facturación de cada una.',
        'Tú eres quien expide la factura y respondes de su contenido: tus datos y los de tu cliente, los conceptos, los tipos de IVA, la retención, el recargo de equivalencia, las exenciones y que la factura proceda. Revísala antes de emitirla.',
        'Una factura emitida no se puede modificar ni borrar: si hay un error, se corrige con una factura rectificativa o, si se emitió por error, se anula (queda guardada como anulada).',
        'Cada factura emitida y cada anulación genera un registro con una huella encadenada a la anterior, como exige el reglamento de sistemas de facturación (Real Decreto 1007/2023, VERI*FACTU). Esos registros no se pueden alterar.',
        'El envío de los registros a la Agencia Tributaria está desactivado por ahora: se guardan en Nokfi y no se remiten. Antes de activarlo te avisaremos y te explicaremos qué autorización hace falta. Las facturas con clave de API de prueba (numeración TEST-) no tienen validez y nunca se envían.',
        'Debes conservar tus facturas durante el plazo legal (en general, cuatro años). Nokfi las guarda mientras tengas la cuenta; si la borras, se borran también tus facturas y sus registros, así que descárgalas antes desde Configuración → Mis datos.'
      ] },
      { h: 'Enlaces para tu gestoría y API', ps: [
        'Los enlaces de solo lectura que creas dan acceso, sin contraseña, a tu libro de facturas y a las estimaciones de impuestos a quien tenga el enlace. Compártelos solo con quien deba verlos; caducan y puedes revocarlos en cualquier momento.',
        'Las claves de API son secretas: dan acceso a tus análisis y facturas y permiten emitir facturas en tu nombre. Si una clave se filtra, revócala en Configuración.',
        'También puedes conectar apps (por ejemplo, Claude) por OAuth, sin copiar ninguna clave. Tú decides qué permisos les das al conectarlas y puedes cortar la conexión en cualquier momento desde Desarrolladores → Agentes.'
      ] },
      { h: 'Pasaporte financiero', list: [
        'Con el plan Pro o Max puedes generar un pasaporte financiero: un documento firmado por Nokfi que dice si tu negocio alcanza los umbrales que eliges (facturación de los últimos 12 meses, cobros a tiempo, meses con datos), sin dar la cifra exacta. Caduca a los 30 días y puedes revocarlo en cualquier momento; mientras sea válido, cualquiera que tenga el enlace puede verlo.',
        'Las afirmaciones las calcula Nokfi automáticamente con los datos que tú registras en tu libro de ingresos y gastos. Nokfi no las audita ni las contrasta con Hacienda ni con bancos. No es un certificado oficial ni un informe de solvencia.',
        'Tú respondes de que los datos que registras en Nokfi, y sobre los que se calcula el pasaporte, sean veraces.',
        'Quien recibe un pasaporte debe comprobar la firma, la caducidad y si está revocado en Nokfi antes de fiarse de él.'
      ] },
      { h: 'Uso aceptable', list: [
        'No uses Nokfi para actividades ilegales, para enviar comunicaciones no deseadas ni para tratar datos que no tengas derecho a tratar.',
        'No intentes saltarte los límites de uso, acceder a datos de otros usuarios, compartir tu licencia fuera de tu negocio ni sobrecargar el servicio (por ejemplo, con automatizaciones abusivas).',
        'Podemos suspender una licencia que incumpla estas reglas, avisándote antes salvo en casos graves o urgentes.'
      ] },
      { h: 'Tus datos y tu contenido', ps: [
        'Tus datos son tuyos. Los tratamos solo para prestarte el servicio, como se explica en la política de privacidad (nokfi.app/privacidad). Puedes descargarlos o borrar tu cuenta en cualquier momento desde Configuración → Mis datos.',
        'Los proveedores de inteligencia artificial que usamos no entrenan sus modelos con tus datos.'
      ] },
      { h: 'Disponibilidad y cambios del servicio', ps: [
        'Trabajamos para que Nokfi esté disponible siempre, pero puede haber interrupciones por mantenimiento, fallos o causas ajenas (proveedores de IA, red, pagos). Las funciones de IA dependen de servicios de terceros y pueden no estar disponibles temporalmente.',
        'Podemos mejorar, cambiar o retirar funciones. Si un cambio te perjudica de forma importante, te avisaremos con antelación y podrás cancelar.'
      ] },
      { h: 'Responsabilidad', ps: [
        'Nokfi se presta «tal cual», con la diligencia razonable. No respondemos de decisiones tomadas a partir de las estimaciones, informes o textos de la aplicación, ni de sanciones, recargos o pérdidas derivadas de declaraciones presentadas sin revisar.',
        'En todo caso, nuestra responsabilidad total frente a ti se limita a lo que hayas pagado por Nokfi en los 12 meses anteriores al hecho que la origine, salvo dolo o negligencia grave, o cuando la ley no permita esta limitación.'
      ] },
      { h: 'Cambios en estos términos', ps: ['Si cambiamos estos términos de forma relevante, te avisaremos por email o en la aplicación con al menos 15 días de antelación. Si no estás de acuerdo, puedes cancelar antes de que entren en vigor.'] },
      { h: 'Ley aplicable', ps: ['Estos términos se rigen por la ley española. Para cualquier conflicto, los juzgados del domicilio del titular de Nokfi, salvo que seas consumidor, en cuyo caso los de tu domicilio.'] }
    ]
  },
  en: {
    title: 'Terms of use',
    updated: 'Last updated: 29 December 2026',
    intro: 'These terms govern the use of Nokfi (nokfi.app), a financial analysis and invoicing web app for freelancers and small businesses. By activating a licence or using the app you accept them. The Spanish version prevails in case of discrepancy.',
    sections: [
      { h: 'Who provides the service', ps: ['{OWNER}. Support: soporte@nokfi.app.'] },
      { h: 'What Nokfi is and is not', ps: [
        'Nokfi helps you understand your numbers: it issues your invoices, keeps an invoice ledger, estimates your quarterly Spanish taxes (forms 303 and 130), tracks what you are owed, forecasts your cash and generates AI reports.',
        'Nokfi is NOT a tax, accounting or legal adviser. Tax figures, forecasts and comparisons are approximate estimates based on the data you enter. Nokfi does not file any tax return and does not replace your accountant. Always review the results before making decisions or filing returns.',
        'AI-generated reports and texts may contain mistakes. Nokfi computes the figures it can (health scores, totals, taxes) and the AI interprets them, but you must check any recommendation before acting on it.'
      ] },
      { h: 'Your account', list: [
        'The licence is for your business. You are responsible for keeping your licence key and password safe and for anything done with them.',
        'You must be of legal age. Nokfi is a service for professionals and businesses: by signing up you state that it is for your professional or business activity, unless you indicate on the payment page that you are signing up as a private individual.',
        'The data you enter must belong to you or your business, or you must have the right to process it.'
      ] },
      { h: 'Plans, trial and payments', list: [
        'Plans (Mini, Pro and Max) and their prices are shown at nokfi.app/pricing. They are paid monthly in advance by card through Stripe; Nokfi never sees or stores your card details.',
        'The Mini plan includes a 14-day trial. If you cancel before it ends you are not charged; otherwise the first month is charged on day 14.',
        'Each plan includes a number of AI credits per day (1 credit = 1 AI analysis or invoice reading), renewed every day. The chat assistant has its own fair-use limits.',
        'With an active plan you can buy credit packs (one-off payment, at the price shown at nokfi.app/pricing). Pack credits never expire, are used once the daily credits run out and work the same on the web and in the API. Credit packs are non-refundable, unless you sign up as a private individual and withdraw in time. If a dispute or chargeback is opened for a pack, that pack’s remaining credits are removed; your account and plan stay as they are.',
        'You can change plan from Settings → Plan (“Change plan”). Any change, up or down, is charged that same day at the full price of the new plan and starts a new one-month period from that day, with no proration, discounts or refund of what was left of the previous plan. If the charge fails, the plan does not change. If you change during the trial, the trial ends and you are charged that day.',
        'If a monthly renewal cannot be charged, the subscription stops and the account is blocked until you pay for a new plan; your data is kept.',
        'We may change prices with at least 30 days’ notice; the new price applies from the next renewal and you may cancel before then.'
      ] },
      { h: 'Cancellation and refunds', ps: [
        'You can cancel at any time from Settings → Plan (“Cancel plan”). You keep access until the end of the paid period and it will not renew. Periods already started are not refunded, unless required by law or the service failed through our fault.',
        'If you sign up as a private individual, you can also withdraw within the first 14 days, as explained below.'
      ] },
      { h: 'If you sign up as a private individual: right of withdrawal', list: [
        'You have 14 calendar days to withdraw without giving a reason, from when you take out a plan, change plan or buy a credit pack.',
        'You do it at nokfi.app/app/desistir, with the “Withdraw from contract here” button that you will find in Settings → Plan and at the bottom of the website, or by writing to soporte@nokfi.app. That page has the full information about this right and the model form. We send you an acknowledgement of receipt by email.',
        'When you sign up you ask to start using Nokfi from the first day. So, if you withdraw, you pay for the part you have already used: the plan days started and the pack credits spent. We refund the rest to the same payment method, no later than 14 days after you withdraw. For example, for a €20 plan of which you have used 4 out of 30 days, we refund €17.34.',
        'If you withdraw from your plan, it ends right away, you are not charged anything else and you can no longer sign in to your account. If you want your data, download it first from Settings → My data.',
        'This right is only for people who sign up outside any professional or business activity. If you use Nokfi for your business (for example, if you have issued invoices with it) it does not apply, even if you indicated otherwise when signing up; you can cancel your plan at any time.'
      ] },
      { h: 'Emails to your clients (automatic payment reminders)', list: [
        'If you enable automatic reminders, Nokfi sends payment reminders to the email addresses you enter on your invoices, on behalf of your business and with replies going straight to you. You decide to enable it and who receives them.',
        'You are responsible for those emails being legitimate: the debt exists and is due, the address belongs to your client and the content is accurate. If the client has paid, mark the invoice as collected so no more reminders are sent.',
        'For this client data you are the controller and Nokfi the processor, under the data processing agreement (nokfi.app/encargo-tratamiento), which forms part of these terms.'
      ] },
      { h: 'Issuing invoices and VERI*FACTU', list: [
        'You can issue invoices in your business’s name. Nokfi numbers them sequentially, computes the amounts from the data you enter and generates the PDF, the e-invoice (UBL, Facturae, Factur-X) and the billing record of each one.',
        'You are the one issuing the invoice and you are responsible for its content: your and your customer’s details, the items, VAT rates, withholding, equivalence surcharge, exemptions and whether the invoice is due. Check it before issuing it.',
        'An issued invoice cannot be changed or deleted: mistakes are fixed with a corrective invoice or, if it was issued by mistake, it is cancelled (it stays stored as cancelled).',
        'Every issued invoice and every cancellation creates a record with a fingerprint chained to the previous one, as required by the Spanish invoicing systems regulation (Royal Decree 1007/2023, VERI*FACTU). Those records cannot be altered.',
        'Sending the records to the Spanish Tax Agency is turned off for now: they are stored in Nokfi and not sent. Before turning it on we will notify you and explain which authorisation is needed. Invoices created with a test API key (TEST- numbering) have no validity and are never sent.',
        'You must keep your invoices for the legal period (generally four years). Nokfi stores them while you have an account; if you delete it, your invoices and their records are deleted too, so download them first from Settings → My data.'
      ] },
      { h: 'Accountant links and API', ps: [
        'Read-only links you create give anyone who has the link access, without a password, to your invoice ledger and tax estimates. Share them only with whoever needs them; they expire and you can revoke them at any time.',
        'API keys are secret: they give access to your analyses and invoices and can issue invoices in your name. If a key leaks, revoke it in Settings.',
        'You can also connect apps (for example, Claude) via OAuth, without copying any key. You decide which permissions they get when you connect them and you can disconnect them at any time from Developers → Agents.'
      ] },
      { h: 'Financial passport', list: [
        'With the Pro or Max plan you can create a financial passport: a document signed by Nokfi stating whether your business meets the thresholds you choose (revenue over the last 12 months, on-time payments, months with data), without giving the exact figure. It expires after 30 days and you can revoke it at any time; while it is valid, anyone with the link can see it.',
        'The statements are computed automatically by Nokfi from the data you record in your income and expense books. Nokfi does not audit them or check them against the tax agency or banks. It is not an official certificate or a credit report.',
        'You are responsible for the data you record in Nokfi, on which the passport is based, being truthful.',
        'Anyone who receives a passport must check the signature, the expiry date and whether it has been revoked in Nokfi before relying on it.'
      ] },
      { h: 'Acceptable use', list: [
        'Do not use Nokfi for illegal activities, to send unsolicited communications or to process data you have no right to process.',
        'Do not try to bypass usage limits, access other users’ data, share your licence outside your business or overload the service (for example with abusive automations).',
        'We may suspend a licence that breaches these rules, notifying you first except in serious or urgent cases.'
      ] },
      { h: 'Your data and content', ps: [
        'Your data is yours. We process it only to provide the service, as explained in the privacy policy (nokfi.app/privacidad). You can download it or delete your account at any time from Settings → My data.',
        'The AI providers we use do not train their models with your data.'
      ] },
      { h: 'Availability and changes', ps: [
        'We work to keep Nokfi available, but there may be interruptions for maintenance, failures or external causes (AI providers, network, payments). AI features depend on third-party services and may be temporarily unavailable.',
        'We may improve, change or remove features. If a change significantly harms you, we will notify you in advance and you may cancel.'
      ] },
      { h: 'Liability', ps: [
        'Nokfi is provided “as is”, with reasonable care. We are not liable for decisions based on the app’s estimates, reports or texts, nor for penalties, surcharges or losses from returns filed without review.',
        'In any case, our total liability to you is limited to what you paid for Nokfi in the 12 months before the event giving rise to it, except for wilful misconduct or gross negligence, or where the law does not allow this limitation.'
      ] },
      { h: 'Changes to these terms', ps: ['If we materially change these terms we will notify you by email or in the app at least 15 days in advance. If you disagree, you can cancel before they take effect.'] },
      { h: 'Governing law', ps: ['These terms are governed by Spanish law. Disputes go to the courts of the Nokfi owner’s domicile, unless you are a consumer, in which case those of your domicile.'] }
    ]
  }
};
