#!/usr/bin/env node
/**
 * Publica server.json en el registro oficial de MCP, sin instalar nada: firma la hora con la clave privada del
 * dominio, la cambia por un permiso que caduca a los pocos minutos y envía la ficha. No imprime ni la clave ni el permiso.
 *
 *   node publicar.mjs --validar                                              solo comprueba la ficha
 *   MCP_REGISTRY_KEY=/ruta/privada/mcp-registry-key.pem node publicar.mjs    la publica
 */
import { readFileSync } from 'node:fs';
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';

const REGISTRY = 'https://registry.modelcontextprotocol.io/v0';
const DOMAIN = 'nokfi.app';
const server = JSON.parse(readFileSync(new URL('./server.json', import.meta.url), 'utf8'));

async function post(path, body, token) {
  const r = await fetch(`${REGISTRY}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${text.slice(0, 600)}`);
  return JSON.parse(text);
}

const check = await post('validate', server);
if (!check.valid) throw new Error(`server.json no vale: ${JSON.stringify(check.issues)}`);
console.log(`Ficha válida: ${server.name} ${server.version}`);

if (!process.argv.includes('--validar')) {
  const file = process.env.MCP_REGISTRY_KEY;
  if (!file) throw new Error('Falta MCP_REGISTRY_KEY: la ruta de la clave privada del registro');
  const key = createPrivateKey(readFileSync(file));
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('La clave tiene que ser Ed25519');
  // Lo que tiene que decir el TXT de la raíz del dominio: es la mitad pública.
  const proof = createPublicKey(key).export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
  console.log(`TXT de ${DOMAIN}: v=MCPv1; k=ed25519; p=${proof}`);

  const timestamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z'); // vale 15 segundos
  const { registry_token: token } = await post('auth/dns', { domain: DOMAIN, timestamp, signed_timestamp: sign(null, Buffer.from(timestamp), key).toString('hex') });
  const done = await post('publish', server, token);
  console.log(`Publicada: ${done.server.name} ${done.server.version}`);
}
