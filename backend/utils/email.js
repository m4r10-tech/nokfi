/**
 * utils/email.js — ¿tiene forma de correo?
 * El tope va ANTES de la expresión: con un texto larguísimo, el tiempo que tarda crece con el cuadrado de su tamaño
 * y una sola petición, sin cuenta, dejaba el servidor sin contestar a nadie. 254 es el máximo de una dirección (RFC 5321).
 */
'use strict';

const MAX_EMAIL = 254;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isEmail = (v) => typeof v === 'string' && v.length <= MAX_EMAIL && EMAIL_REGEX.test(v);

module.exports = { isEmail, MAX_EMAIL };
