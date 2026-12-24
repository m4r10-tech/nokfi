/** S23 — Cómo se nombra una llamada del registro: «GET /invoices/12», «MCP · issue_invoice» o «MCP» (conectar, listar…). */
export function callLabel({ method, path }) {
  const p = String(path || '');
  if (!p.startsWith('/api/mcp')) return `${method} ${p.replace('/api/v1', '') || '/'}`;
  const tool = p.slice('/api/mcp'.length).replace(/^\/+/, '');
  return tool ? `MCP · ${tool}` : 'MCP';
}
