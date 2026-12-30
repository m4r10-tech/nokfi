/** utils/iban.js — un IBAN dentro de un texto se queda en sus 4 últimos caracteres. */
'use strict';
const maskIban = (s) => s.replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, (m) => `····${m.replace(/ /g, '').slice(-4)}`);
module.exports = { maskIban };
