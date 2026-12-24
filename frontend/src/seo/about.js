/**
 * Qué es Nokfi, en una frase y en una lista corta (es y en) — fuente ÚNICA.
 *
 * Lo usan los datos estructurados (Organization.description, useSeo.js) y
 * /llms.txt (scripts/prerender.mjs), el resumen que leen los asistentes de IA
 * (ChatGPT, Gemini, Perplexity, Claude…). Solo hechos comprobables de lo que
 * hay en producción: nada de «el mejor». Sin precios: salen del catálogo
 * (GET /api/payments/plans). Si cambia una función, se cambia aquí.
 */
export const ABOUT = {
  es: {
    summary: 'Nokfi es una app web de facturas, impuestos y finanzas para autónomos y pequeños negocios en España: lee tus facturas con IA, calcula los modelos 303 y 130, emite facturas preparadas para VERI*FACTU y te avisa de cobros y plazos fiscales.',
    audience: 'Autónomos y pequeños negocios (pymes) de España que quieren llevar sus facturas e impuestos sin hojas de cálculo.',
    features: [
      'Lee facturas con IA (PDF, fotos y facturas electrónicas) y las apunta en el libro de facturas.',
      'Calcula el IVA del trimestre (modelo 303) y el pago fraccionado del IRPF (modelo 130), y dice cuánto apartar. Da las cifras; la presentación ante Hacienda la hace el usuario.',
      'Emite facturas preparadas para VERI*FACTU (registros encadenados y código QR) y factura electrónica (UBL, Facturae, Factur-X). El envío a la AEAT se activará antes de que sea obligatorio, en octubre de 2028.',
      'Controla los cobros pendientes y ayuda a reclamar las facturas impagadas.',
      'Calendario fiscal con avisos por email antes de cada plazo.',
      'Analiza hojas de Excel con IA y genera informes en PDF y Excel.',
      'App en español, inglés, francés, alemán, italiano y polaco.',
      'API pública, servidor MCP y nodo de n8n para automatizaciones. Los asistentes de IA se conectan al MCP con un clic (OAuth): el usuario aprueba en Nokfi qué puede hacer cada uno.',
      'Pasaporte financiero firmado: afirma que el negocio cumple un umbral (por ejemplo, «ingresos de al menos X en los últimos 12 meses»), nunca la cifra exacta. Caduca a los 30 días, se puede revocar y cualquiera lo comprueba en nokfi.app/verificar. Nokfi no audita los datos.'
    ]
  },
  en: {
    summary: 'Nokfi is a web app for invoices, taxes and finances for freelancers and small businesses in Spain: it reads your invoices with AI, works out forms 303 and 130, issues VERI*FACTU-ready invoices and reminds you of payments due and tax deadlines.',
    audience: 'Freelancers (autónomos) and small businesses in Spain who want to keep invoices and taxes under control without spreadsheets.',
    features: [
      'Reads invoices with AI (PDFs, photos and e-invoices) and records them in the invoice book.',
      'Works out quarterly VAT (form 303) and the income tax instalment (form 130), and how much to set aside. It gives the figures; filing with the tax office is done by the user.',
      'Issues VERI*FACTU-ready invoices (chained records and QR code) and e-invoices (UBL, Facturae, Factur-X). Sending to the tax agency (AEAT) will be switched on before it becomes mandatory, in October 2028.',
      'Tracks unpaid invoices and helps to chase them.',
      'Tax calendar with email reminders before each deadline.',
      'Analyses Excel sheets with AI and produces PDF and Excel reports.',
      'App in Spanish, English, French, German, Italian and Polish.',
      'Public API, MCP server and n8n node for automations. AI assistants connect to the MCP server in one click (OAuth): the user approves in Nokfi what each one may do.',
      'Signed financial passport: states that the business meets a threshold (for example, "income of at least X over the last 12 months"), never the exact figure. It expires after 30 days, can be revoked and anyone can check it at nokfi.app/verificar. Nokfi does not audit the data.'
    ]
  }
};
