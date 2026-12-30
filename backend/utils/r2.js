/**
 * utils/r2.js — Cloudflare R2 por su API S3, con peticiones firmadas (AWS Signature V4) y sin dependencias.
 * Variables: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET y R2_JURISDICTION=eu.
 * R2_ENDPOINT solo lo usan las pruebas, para hablar con un almacén de mentira.
 */
'use strict';

const crypto = require('crypto');

const sha256 = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
const enc = (v) => encodeURIComponent(v).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

async function request(method, objectKey, { body = Buffer.alloc(0), query = {} } = {}) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) throw new Error('Faltan variables R2_* en .env');
  const base = process.env.R2_ENDPOINT || `https://${R2_ACCOUNT_ID}${process.env.R2_JURISDICTION === 'eu' ? '.eu' : ''}.r2.cloudflarestorage.com`;
  const host = new URL(base).host;
  const uri = `/${R2_BUCKET}${objectKey ? '/' + objectKey.split('/').map(encodeURIComponent).join('/') : ''}`;
  const qs = Object.keys(query).sort().map(k => `${enc(k)}=${enc(query[k])}`).join('&');
  const amzDate = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(body);
  const headers = { host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const signed = Object.keys(headers).sort().join(';');
  const canonical = [method, uri, qs, Object.keys(headers).sort().map(h => `${h}:${headers[h]}\n`).join(''), signed, payloadHash].join('\n');
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSig = ['auto', 's3', 'aws4_request'].reduce((k, part) => hmac(k, part), hmac(`AWS4${R2_SECRET_ACCESS_KEY}`, day));
  const signature = crypto.createHmac('sha256', kSig).update(toSign).digest('hex');
  const res = await fetch(`${base}${uri}${qs ? '?' + qs : ''}`, {
    method,
    headers: {
      'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate,
      ...(method === 'PUT' ? { 'content-type': 'application/octet-stream' } : {}),
      Authorization: `AWS4-HMAC-SHA256 Credential=${R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${signed}, Signature=${signature}`
    },
    signal: AbortSignal.timeout(120000),
    ...(method === 'PUT' ? { body } : {})
  });
  if (!res.ok) throw Object.assign(new Error(`R2 respondió ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
  return res;
}

const put = (key, body) => request('PUT', key, { body });
const get = async (key) => Buffer.from(await (await request('GET', key)).arrayBuffer());
const del = (key) => request('DELETE', key);

/** Todo lo que hay bajo un prefijo, por nombre (la copia más reciente, al final). R2 da 1.000 por página: se piden todas. */
async function list(prefix) {
  const out = [];
  let token = null;
  do {
    const xml = await (await request('GET', '', { query: { 'list-type': '2', prefix, ...(token ? { 'continuation-token': token } : {}) } })).text();
    for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)) out.push({ key: m[1], size: Number(m[2]) });
    const next = /<IsTruncated>true<\/IsTruncated>/.test(xml) && /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(xml);
    token = next ? next[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : null;
  } while (token);
  return out.sort((a, b) => (a.key < b.key ? -1 : 1));
}

module.exports = { put, get, del, list };
