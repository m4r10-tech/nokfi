/**
 * Sesión 7 — plantillas de n8n listas para importar (public/templates/n8n).
 * Usan el nodo HTTP Request con una credencial Bearer: funcionan sin instalar
 * nada. S23: tres más, las primeras de la lista.
 */
export const N8N_TEMPLATES = [
  {
    id: 'suppliers', file: '/templates/n8n/facturas-proveedores-libro.json',
    credentials: ['Gmail OAuth2', 'Bearer Auth (Nokfi)']
  },
  {
    id: 'sale', file: '/templates/n8n/venta-online-factura.json',
    credentials: ['WooCommerce API', 'Bearer Auth (Nokfi)']
  },
  {
    id: 'events', file: '/templates/n8n/avisos-telegram.json',
    credentials: ['Telegram API', 'Bearer Auth (Nokfi)']
  },
  {
    id: 'gmail', file: '/templates/n8n/facturas-gmail-sheets.json',
    credentials: ['Gmail OAuth2', 'Google Sheets OAuth2', 'Bearer Auth (Nokfi)']
  },
  {
    id: 'drive', file: '/templates/n8n/carpeta-drive-resumen-mensual.json',
    credentials: ['Google Drive OAuth2', 'Gmail OAuth2', 'Bearer Auth (Nokfi)']
  },
  {
    id: 'weekly', file: '/templates/n8n/informe-semanal-caja-telegram.json',
    credentials: ['Google Sheets OAuth2', 'Telegram API', 'Bearer Auth (Nokfi)']
  }
];

/** S15b: copia con los nombres de los nodos traducidos (public/templates/n8n/<idioma>/); el castellano es la original. */
export function templateFile(tpl, lang) {
  return lang && lang !== 'es' ? tpl.file.replace('/templates/n8n/', `/templates/n8n/${lang}/`) : tpl.file;
}

/**
 * Los pasos del flujo: `main`, desde el nodo que nadie alimenta y por la primera salida de cada uno; `other`, lo que cuelga de las demás
 * salidas ({ from, to }), una vez por destino y desde el último paso que lleva a él.
 */
export function flowOf(wf) {
  const outs = (name) => (wf.connections[name]?.main || []).map(o => (o || []).map(x => x.node));
  const targets = new Set(Object.keys(wf.connections).flatMap(n => outs(n).flat()));
  const main = [];
  for (let name = wf.nodes.find(n => !targets.has(n.name))?.name; name && !main.includes(name); name = outs(name)[0]?.[0]) main.push(name);
  const last = new Map();
  for (const from of main) for (const to of outs(from).flat()) if (!main.includes(to)) last.set(to, from);
  const other = [];
  for (const from of main) { const to = [...last].filter(([, f]) => f === from).map(([t]) => t); if (to.length) other.push({ from, to }); }
  return { main, other };
}
