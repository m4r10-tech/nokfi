/**
 * utils/accountEmailMails.js — S24: los dos emails de services/accountEmail.js, en los seis idiomas.
 * El token va en el # del enlace: no llega al servidor web ni a sus registros.
 */

'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');
const { getCompanyProfile } = require('../db/database');

const T = {
  es: {
    confirm: ['Confirma tu nuevo email', 'Se ha pedido usar este email para entrar en una cuenta de Nokfi. Si has sido tú, confírmalo con el botón. Vale durante una hora.', 'Confirmar el email', 'Si no has sido tú, no hagas nada: sin confirmar no cambia nada.'],
    stop: ['Se ha pedido cambiar el email de tu cuenta de Nokfi', 'El {at} se pidió que tu cuenta use {to}. Cambiará cuando lo confirmen desde ese email.', 'Si has sido tú, no tienes que hacer nada.', 'Si no has sido tú, páralo con el botón. Vale durante 7 días, aunque el email ya haya cambiado. Quien lo pidió sabe tu contraseña: después podrás poner otra.', 'No he sido yo: pararlo']
  },
  en: {
    confirm: ['Confirm your new email', 'Someone asked to use this email to sign in to a Nokfi account. If it was you, confirm it with the button. It is valid for one hour.', 'Confirm email', 'If it wasn’t you, do nothing: nothing changes without confirmation.'],
    stop: ['A change of email was requested for your Nokfi account', 'On {at} it was requested that your account use {to}. It will change once confirmed from that email.', 'If it was you, there is nothing you need to do.', 'If it wasn’t you, stop it with the button. It works for 7 days, even if the email has already changed. Whoever asked knows your password: you can set a new one afterwards.', 'It wasn’t me: stop it']
  },
  fr: {
    confirm: ['Confirmez votre nouvel e-mail', 'Quelqu’un a demandé à utiliser cet e-mail pour se connecter à un compte Nokfi. Si c’est vous, confirmez-le avec le bouton. Il est valable une heure.', 'Confirmer l’e-mail', 'Si ce n’est pas vous, ne faites rien : sans confirmation, rien ne change.'],
    stop: ['Un changement d’e-mail a été demandé pour votre compte Nokfi', 'Le {at}, il a été demandé que votre compte utilise {to}. Il changera une fois confirmé depuis cet e-mail.', 'Si c’est vous, vous n’avez rien à faire.', 'Si ce n’est pas vous, arrêtez-le avec le bouton. Il est valable 7 jours, même si l’e-mail a déjà changé. La personne qui l’a demandé connaît votre mot de passe : vous pourrez ensuite en choisir un autre.', 'Ce n’est pas moi : arrêter']
  },
  de: {
    confirm: ['Bestätige deine neue E-Mail-Adresse', 'Jemand möchte diese E-Mail-Adresse für die Anmeldung bei einem Nokfi-Konto verwenden. Wenn du das warst, bestätige es über den Button. Er gilt eine Stunde.', 'E-Mail bestätigen', 'Wenn du das nicht warst, tu nichts: Ohne Bestätigung ändert sich nichts.'],
    stop: ['Für dein Nokfi-Konto wurde eine neue E-Mail-Adresse angefordert', 'Am {at} wurde angefordert, dass dein Konto {to} verwendet. Die Änderung gilt, sobald sie von dieser Adresse bestätigt wird.', 'Wenn du das warst, musst du nichts tun.', 'Wenn du das nicht warst, stoppe es über den Button. Er gilt 7 Tage, auch wenn die Adresse schon geändert wurde. Wer das angefordert hat, kennt dein Passwort: Danach kannst du ein neues festlegen.', 'Das war ich nicht: stoppen']
  },
  it: {
    confirm: ['Conferma la tua nuova email', 'È stato chiesto di usare questa email per accedere a un account Nokfi. Se sei stato tu, confermalo con il pulsante. È valido per un’ora.', 'Conferma email', 'Se non sei stato tu, non fare nulla: senza conferma non cambia nulla.'],
    stop: ['È stato chiesto di cambiare l’email del tuo account Nokfi', 'Il {at} è stato chiesto che il tuo account usi {to}. Cambierà quando verrà confermato da quella email.', 'Se sei stato tu, non devi fare nulla.', 'Se non sei stato tu, fermalo con il pulsante. È valido per 7 giorni, anche se l’email è già cambiata. Chi l’ha chiesto conosce la tua password: dopo potrai sceglierne un’altra.', 'Non sono stato io: ferma']
  },
  pl: {
    confirm: ['Potwierdź nowy adres e-mail', 'Ktoś poprosił o używanie tego adresu do logowania na konto Nokfi. Jeśli to Ty, potwierdź to przyciskiem. Jest ważny przez godzinę.', 'Potwierdź adres e-mail', 'Jeśli to nie Ty, nic nie rób: bez potwierdzenia nic się nie zmieni.'],
    stop: ['Poproszono o zmianę adresu e-mail Twojego konta Nokfi', '{at} poproszono, aby Twoje konto używało adresu {to}. Zmieni się po potwierdzeniu z tego adresu.', 'Jeśli to Ty, nie musisz nic robić.', 'Jeśli to nie Ty, zatrzymaj to przyciskiem. Działa przez 7 dni, nawet jeśli adres został już zmieniony. Osoba, która o to poprosiła, zna Twoje hasło: potem możesz ustawić nowe.', 'To nie ja: zatrzymaj']
  }
};
const WHEN = { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' };

function send(license, kind, to, vars, token) {
  const chosen = getCompanyProfile(license.id)?.lang, lang = Object.hasOwn(T, chosen || '') ? chosen : 'es', [subject, ...rest] = T[lang][kind];
  // El botón va detrás del texto que lo explica: en `confirm`, el primero; en `stop`, el último.
  const cta = kind === 'confirm' ? rest.splice(1, 1)[0] : rest.pop(), at = new Date().toLocaleString(LOCALES[lang], WHEN);
  const p = (s) => `<p style="color:#c9c9c5;line-height:1.6;overflow-wrap:anywhere;">${escapeHtml(s.replace(/\{(\w+)\}/g, (_, k) => ({ at, ...vars })[k]))}</p>`;
  const button = `<div style="text-align:center;margin:24px 0;"><a href="${APP_URL}/app/correo#${token}" style="background:#10B981;color:#0F0F0F;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">${escapeHtml(cta)}</a></div>`;
  const parts = rest.map(p);
  parts.splice(kind === 'confirm' ? 1 : parts.length, 0, button);
  return dispatch({ to, subject: `${subject} · Nokfi`, html: baseTemplate({ title: subject, lang, bodyHtml: `<h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(subject)}</h2>${parts.join('')}` }) });
}

const sendConfirm = (license, to, token) => send(license, 'confirm', to, {}, token);
const sendStop = (license, to, token) => send(license, 'stop', license.email, { to }, token);

module.exports = { sendConfirm, sendStop, LANGS: Object.keys(T) };
