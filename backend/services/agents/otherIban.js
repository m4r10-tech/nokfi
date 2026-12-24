/**
 * services/agents/otherIban.js — S23: cuentas que saldrían en una factura y no son la del dueño.
 *
 * El cliente paga a la cuenta que lee en la factura, y a una IA la puede engañar un texto («hemos cambiado de
 * banco»). Por eso otro IBAN, en su campo o escrito en las notas, en un concepto o en el texto de un email, lo decide el dueño viéndolo entero.
 */

'use strict';

const M = require('../invoicing/model');
const DI = require('../../db/invoicing');

// Cuánto mide el IBAN de cada país: sin esto, una referencia cualquiera («AB12…») podría parecer una cuenta.
const LENGTH = Object.fromEntries(('AD24 AE23 AL28 AT20 AZ28 BA20 BE16 BG22 BH22 BR29 BY28 CH21 CR22 CY28 CZ24 DE22 DK18 DO28 EE20 EG29 ES24 FI18 FO18 FR27 GB22 GE22 GI23 GL18 GR27 GT28 '
  + 'HR21 HU28 IE22 IL23 IQ23 IS26 IT27 JO30 KW30 KZ20 LB28 LC32 LI21 LT20 LU20 LV21 LY25 MC27 MD24 ME22 MK19 MR27 MT31 MU30 NL18 NO15 PK24 PL28 PS29 PT25 QA29 RO24 RS22 SA24 SC31 SE24 '
  + 'SI19 SK24 SM27 ST25 SV28 TL23 TN24 TR26 UA29 VA22 VG24 XK20').split(' ').map(x => [x.slice(0, 2), Number(x.slice(2))]));

/** IBAN escritos en un texto: con o sin espacios, guiones, puntos o minúsculas. */
function ibansIn(text) {
  const s = String(text).normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''), out = [];
  for (let i = 0; i < s.length; i++) {
    const n = LENGTH[s.slice(i, i + 2)], iban = s.slice(i, i + (n || 0));
    if (n && iban.length === n && M.validIban(iban)) { out.push(iban); i += n - 1; }
  }
  return out;
}

// Lo del cliente que sale en la factura. Sus fechas no: «ES» + created_at + updated_at puede parecer un IBAN válido.
const PARTY = ['name', 'tax_id', 'email', 'address', 'postal_code', 'city', 'province', 'country'];

/** Cuentas ajenas de una factura que pide un agente, en grupos de 4 → ['ES76 2077 …'], o []. */
function otherIbans(license_id, b, customer) {
  const field = ['card', 'cash', 'other'].includes(b?.payment_method) ? '' : String(b?.iban ?? '').toUpperCase().replace(/\s+/g, ''); // solo sale en la factura si se paga por banco
  const party = customer && typeof customer === 'object' ? PARTY.map(k => customer[k]) : [], lines = Array.isArray(b?.lines) ? b.lines : [];
  // Todo junto: así también se ve una cuenta partida en dos conceptos. Más allá de 2000 letras no se imprime nada.
  const texts = [b?.notes, b?.message, b?.rectification_reason, ...party, ...lines.flatMap(l => [l?.description, l?.unit])].filter(x => typeof x === 'string').map(x => x.slice(0, 2000));
  const own = DI.getBillingProfile(license_id).iban, found = [...(M.validIban(field) ? [field] : []), ...ibansIn(texts.join(' '))];
  return [...new Set(found)].filter(x => x !== own).map(x => x.replace(/(.{4})(?=.)/g, '$1 '));
}

module.exports = { ibansIn, otherIbans };
