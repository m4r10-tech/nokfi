/**
 * utils/securityEmails.js — S24: avisos al dueño cuando cambia algo de la seguridad de su cuenta, en sus seis idiomas.
 *
 * Sin botones ni enlaces para entrar: un correo así es justo lo que imitan los que quieren robar una cuenta.
 * No retrasan la respuesta y, si el correo falla, lo que se avisa ya está hecho y no se deshace.
 */

'use strict';

const { dispatch, baseTemplate, escapeHtml, LOCALES, APP_URL } = require('./mailer');
const { getCompanyProfile } = require('../db/database');

const SUPPORT = 'soporte@nokfi.app';
const RECOVER = `${APP_URL.replace(/^https?:\/\//, '')}/recuperar`;

/* Cada aviso: asunto y párrafos. `access` se añade a «contraseña cambiada» si hay claves de API o apps conectadas. `notYou` cierra todos
   menos `webhook`: eso no se arregla cambiando la contraseña. */
const T = {
  es: {
    password: ['Tu contraseña de Nokfi ha cambiado', 'La contraseña de tu cuenta se cambió el {at} y las demás sesiones se han cerrado.'],
    access: 'Lo que entra sin contraseña sigue igual. Claves de API: {keys}. Apps conectadas: {apps}. Si no reconoces alguna, córtalas en Configuración › Seguridad.',
    key: ['Nueva clave de API en tu cuenta de Nokfi', 'El {at} se creó la clave de API «{name}». Con ella, otro programa puede usar tu cuenta sin contraseña.'],
    app: ['Nueva app conectada a tu cuenta de Nokfi', 'El {at} se conectó «{name}». Puede usar tu cuenta con los permisos que se le dieron al conectarla.'],
    on: ['Verificación en dos pasos activada', 'Desde el {at}, para entrar en tu cuenta de Nokfi hace falta también el código de tu app.', 'Guarda bien los códigos de recuperación: con ellos entras si pierdes el móvil.'],
    off: ['Verificación en dos pasos quitada', 'El {at} se quitó la verificación en dos pasos de tu cuenta de Nokfi. Para entrar ya no se pide el código.'],
    support_off: ['Verificación en dos pasos quitada', 'El {at}, soporte quitó la verificación en dos pasos de tu cuenta de Nokfi porque se nos pidió. Puedes volver a activarla en Configuración › Seguridad.'],
    codes: ['Códigos de recuperación nuevos', 'El {at} se crearon códigos de recuperación nuevos para tu cuenta de Nokfi. Los de antes ya no valen.'],
    code_used: ['Se ha usado un código de recuperación', 'El {at} se usó un código de recuperación en tu cuenta de Nokfi. Códigos que te quedan: {left}. Puedes crear otros en Configuración › Seguridad.'],
    code_failed: ['Alguien falla el código de tu cuenta de Nokfi', 'El {at} se falló por quinta vez seguida el código de la verificación en dos pasos. Para llegar hasta ahí hay que saber tu contraseña o poder leer tu correo.'],
    webhook: [
      'Una clave de API manda datos de tu cuenta a una dirección nueva',
      'El {at}, la clave de API «{name}» puso un webhook: cuando pase algo en tu cuenta de Nokfi (una factura, un cobro, un cliente…), los datos se mandarán solos a {host}.',
      'Si lo has puesto tú, por ejemplo con n8n, no tienes que hacer nada.',
      'Si no lo reconoces, entra en Desarrolladores › Claves y revoca esa clave, apagando también sus webhooks. Y escríbenos a {support}.'
    ],
    notYou: 'Si no has sido tú, cambia tu contraseña en Configuración › Seguridad o, si no puedes entrar, recupera tu cuenta en {recover}. Y escríbenos a {support}.'
  },
  en: {
    password: ['Your Nokfi password has changed', 'Your account password was changed on {at} and all other sessions have been closed.'],
    access: 'Anything that signs in without a password still works. API keys: {keys}. Connected apps: {apps}. If you don’t recognise one, cut them off in Settings › Security.',
    key: ['New API key in your Nokfi account', 'On {at} the API key “{name}” was created. With it, another program can use your account without a password.'],
    app: ['New app connected to your Nokfi account', 'On {at} “{name}” was connected. It can use your account with the permissions it was given when connecting.'],
    on: ['Two-step verification turned on', 'Since {at}, signing in to your Nokfi account also requires the code from your app.', 'Keep your recovery codes safe: they let you in if you lose your phone.'],
    off: ['Two-step verification turned off', 'On {at} two-step verification was turned off for your Nokfi account. The code is no longer needed to sign in.'],
    support_off: ['Two-step verification turned off', 'On {at} our support team turned off two-step verification for your Nokfi account because we were asked to. You can turn it back on in Settings › Security.'],
    codes: ['New recovery codes', 'On {at} new recovery codes were created for your Nokfi account. The previous ones no longer work.'],
    code_used: ['A recovery code has been used', 'On {at} a recovery code was used in your Nokfi account. Codes you have left: {left}. You can create new ones in Settings › Security.'],
    code_failed: ['Someone is failing your Nokfi account code', 'On {at} the two-step verification code was entered wrong for the fifth time in a row. To get that far, someone must know your password or be able to read your email.'],
    webhook: [
      'An API key is sending your account data to a new address',
      'On {at} the API key “{name}” set up a webhook: when something happens in your Nokfi account (an invoice, a payment, a customer…), the data will be sent automatically to {host}.',
      'If you set it up yourself, for example with n8n, there is nothing you need to do.',
      'If you don’t recognise it, go to Developers › Keys and revoke that key, turning off its webhooks too. And write to us at {support}.'
    ],
    notYou: 'If this wasn’t you, change your password in Settings › Security or, if you can’t sign in, recover your account at {recover}. And write to us at {support}.'
  },
  fr: {
    password: ['Votre mot de passe Nokfi a changé', 'Le mot de passe de votre compte a été modifié le {at} et les autres sessions ont été fermées.'],
    access: 'Ce qui se connecte sans mot de passe fonctionne toujours. Clés API : {keys}. Applications connectées : {apps}. Si vous n’en reconnaissez pas une, coupez-les dans Paramètres › Sécurité.',
    key: ['Nouvelle clé API dans votre compte Nokfi', 'Le {at}, la clé API « {name} » a été créée. Avec elle, un autre programme peut utiliser votre compte sans mot de passe.'],
    app: ['Nouvelle application connectée à votre compte Nokfi', 'Le {at}, « {name} » a été connectée. Elle peut utiliser votre compte avec les autorisations accordées lors de la connexion.'],
    on: ['Validation en deux étapes activée', 'Depuis le {at}, il faut aussi le code de votre application pour vous connecter à votre compte Nokfi.', 'Gardez bien vos codes de secours : ils vous permettent d’entrer si vous perdez votre téléphone.'],
    off: ['Validation en deux étapes désactivée', 'Le {at}, la validation en deux étapes de votre compte Nokfi a été désactivée. Le code n’est plus demandé pour se connecter.'],
    support_off: ['Validation en deux étapes désactivée', 'Le {at}, notre assistance a désactivé la validation en deux étapes de votre compte Nokfi, à la demande qui nous a été faite. Vous pouvez la réactiver dans Paramètres › Sécurité.'],
    codes: ['Nouveaux codes de secours', 'Le {at}, de nouveaux codes de secours ont été créés pour votre compte Nokfi. Les anciens ne fonctionnent plus.'],
    code_used: ['Un code de secours a été utilisé', 'Le {at}, un code de secours a été utilisé dans votre compte Nokfi. Codes restants : {left}. Vous pouvez en créer d’autres dans Paramètres › Sécurité.'],
    code_failed: ['Quelqu’un se trompe de code sur votre compte Nokfi', 'Le {at}, le code de la validation en deux étapes a été erroné pour la cinquième fois d’affilée. Pour arriver jusque-là, il faut connaître votre mot de passe ou pouvoir lire vos emails.'],
    webhook: [
      'Une clé API envoie les données de votre compte à une nouvelle adresse',
      'Le {at}, la clé API « {name} » a créé un webhook : quand il se passe quelque chose dans votre compte Nokfi (une facture, un encaissement, un client…), les données seront envoyées automatiquement à {host}.',
      'Si c’est vous qui l’avez créé, par exemple avec n8n, vous n’avez rien à faire.',
      'Si vous ne le reconnaissez pas, allez dans Développeurs › Clés et révoquez cette clé, en désactivant aussi ses webhooks. Et écrivez-nous à {support}.'
    ],
    notYou: 'Si ce n’était pas vous, changez votre mot de passe dans Paramètres › Sécurité ou, si vous ne pouvez pas vous connecter, récupérez votre compte sur {recover}. Et écrivez-nous à {support}.'
  },
  de: {
    password: ['Dein Nokfi-Passwort wurde geändert', 'Das Passwort deines Kontos wurde am {at} geändert und alle anderen Sitzungen wurden beendet.'],
    access: 'Was sich ohne Passwort anmeldet, funktioniert weiter. API-Schlüssel: {keys}. Verbundene Apps: {apps}. Wenn du etwas nicht kennst, trenne sie unter Einstellungen › Sicherheit.',
    key: ['Neuer API-Schlüssel in deinem Nokfi-Konto', 'Am {at} wurde der API-Schlüssel „{name}“ erstellt. Damit kann ein anderes Programm dein Konto ohne Passwort nutzen.'],
    app: ['Neue App mit deinem Nokfi-Konto verbunden', 'Am {at} wurde „{name}“ verbunden. Sie kann dein Konto mit den Berechtigungen nutzen, die beim Verbinden erteilt wurden.'],
    on: ['Bestätigung in zwei Schritten aktiviert', 'Seit {at} brauchst du zum Anmelden in deinem Nokfi-Konto auch den Code aus deiner App.', 'Bewahre deine Wiederherstellungscodes gut auf: Damit kommst du hinein, wenn du dein Handy verlierst.'],
    off: ['Bestätigung in zwei Schritten deaktiviert', 'Am {at} wurde die Bestätigung in zwei Schritten für dein Nokfi-Konto deaktiviert. Beim Anmelden wird kein Code mehr verlangt.'],
    support_off: ['Bestätigung in zwei Schritten deaktiviert', 'Am {at} hat unser Support die Bestätigung in zwei Schritten für dein Nokfi-Konto deaktiviert, weil wir darum gebeten wurden. Du kannst sie unter Einstellungen › Sicherheit wieder aktivieren.'],
    codes: ['Neue Wiederherstellungscodes', 'Am {at} wurden neue Wiederherstellungscodes für dein Nokfi-Konto erstellt. Die bisherigen gelten nicht mehr.'],
    code_used: ['Ein Wiederherstellungscode wurde verwendet', 'Am {at} wurde in deinem Nokfi-Konto ein Wiederherstellungscode verwendet. Verbleibende Codes: {left}. Neue kannst du unter Einstellungen › Sicherheit erstellen.'],
    code_failed: ['Jemand gibt bei deinem Nokfi-Konto falsche Codes ein', 'Am {at} wurde der Code der Bestätigung in zwei Schritten zum fünften Mal in Folge falsch eingegeben. Wer so weit kommt, kennt dein Passwort oder kann deine E-Mails lesen.'],
    webhook: [
      'Ein API-Schlüssel sendet Daten deines Kontos an eine neue Adresse',
      'Am {at} hat der API-Schlüssel „{name}“ einen Webhook eingerichtet: Wenn in deinem Nokfi-Konto etwas passiert (eine Rechnung, eine Zahlung, ein Kunde …), werden die Daten automatisch an {host} gesendet.',
      'Wenn du ihn selbst eingerichtet hast, zum Beispiel mit n8n, musst du nichts tun.',
      'Wenn du ihn nicht kennst, gehe zu Entwickler › Schlüssel, widerrufe diesen Schlüssel und deaktiviere dabei auch seine Webhooks. Und schreib uns an {support}.'
    ],
    notYou: 'Wenn du das nicht warst, ändere dein Passwort unter Einstellungen › Sicherheit. Wenn du dich nicht anmelden kannst, stelle dein Konto unter {recover} wieder her. Und schreib uns an {support}.'
  },
  it: {
    password: ['La tua password di Nokfi è cambiata', 'La password del tuo account è stata cambiata il {at} e le altre sessioni sono state chiuse.'],
    access: 'Ciò che entra senza password continua a funzionare. Chiavi API: {keys}. App collegate: {apps}. Se non ne riconosci una, scollegale in Impostazioni › Sicurezza.',
    key: ['Nuova chiave API nel tuo account Nokfi', 'Il {at} è stata creata la chiave API «{name}». Con questa, un altro programma può usare il tuo account senza password.'],
    app: ['Nuova app collegata al tuo account Nokfi', 'Il {at} è stata collegata «{name}». Può usare il tuo account con i permessi concessi al momento del collegamento.'],
    on: ['Verifica in due passaggi attivata', 'Dal {at}, per accedere al tuo account Nokfi serve anche il codice della tua app.', 'Conserva bene i codici di recupero: ti fanno entrare se perdi il telefono.'],
    off: ['Verifica in due passaggi disattivata', 'Il {at} è stata disattivata la verifica in due passaggi del tuo account Nokfi. Per accedere non viene più chiesto il codice.'],
    support_off: ['Verifica in due passaggi disattivata', 'Il {at} la nostra assistenza ha disattivato la verifica in due passaggi del tuo account Nokfi perché ci è stato chiesto. Puoi riattivarla in Impostazioni › Sicurezza.'],
    codes: ['Nuovi codici di recupero', 'Il {at} sono stati creati nuovi codici di recupero per il tuo account Nokfi. Quelli precedenti non valgono più.'],
    code_used: ['È stato usato un codice di recupero', 'Il {at} è stato usato un codice di recupero nel tuo account Nokfi. Codici rimasti: {left}. Puoi crearne altri in Impostazioni › Sicurezza.'],
    code_failed: ['Qualcuno sbaglia il codice del tuo account Nokfi', 'Il {at} il codice della verifica in due passaggi è stato sbagliato per la quinta volta di fila. Per arrivare fin lì bisogna conoscere la tua password o poter leggere le tue email.'],
    webhook: [
      'Una chiave API invia i dati del tuo account a un nuovo indirizzo',
      'Il {at} la chiave API «{name}» ha creato un webhook: quando succede qualcosa nel tuo account Nokfi (una fattura, un incasso, un cliente…), i dati verranno inviati automaticamente a {host}.',
      'Se l’hai creato tu, per esempio con n8n, non devi fare nulla.',
      'Se non lo riconosci, vai in Sviluppatori › Chiavi e revoca quella chiave, disattivando anche i suoi webhook. E scrivici a {support}.'
    ],
    notYou: 'Se non l’hai fatto tu, cambia la password in Impostazioni › Sicurezza oppure, se non riesci ad accedere, recupera il tuo account su {recover}. E scrivici a {support}.'
  },
  pl: {
    password: ['Twoje hasło do Nokfi zostało zmienione', 'Hasło do Twojego konta zmieniono {at}, a pozostałe sesje zostały zamknięte.'],
    access: 'To, co loguje się bez hasła, nadal działa. Klucze API: {keys}. Połączone aplikacje: {apps}. Jeśli czegoś nie rozpoznajesz, odłącz je w Ustawieniach › Bezpieczeństwo.',
    key: ['Nowy klucz API na Twoim koncie Nokfi', '{at} utworzono klucz API „{name}”. Dzięki niemu inny program może korzystać z Twojego konta bez hasła.'],
    app: ['Nowa aplikacja połączona z Twoim kontem Nokfi', '{at} połączono „{name}”. Może korzystać z Twojego konta z uprawnieniami nadanymi przy łączeniu.'],
    on: ['Weryfikacja dwuetapowa włączona', 'Od {at} do zalogowania się na konto Nokfi potrzebny jest też kod z Twojej aplikacji.', 'Przechowuj kody odzyskiwania w bezpiecznym miejscu: pozwolą Ci wejść, jeśli stracisz telefon.'],
    off: ['Weryfikacja dwuetapowa wyłączona', '{at} wyłączono weryfikację dwuetapową na Twoim koncie Nokfi. Przy logowaniu kod nie jest już wymagany.'],
    support_off: ['Weryfikacja dwuetapowa wyłączona', '{at} nasz zespół wsparcia wyłączył weryfikację dwuetapową na Twoim koncie Nokfi, ponieważ nas o to poproszono. Możesz ją ponownie włączyć w Ustawieniach › Bezpieczeństwo.'],
    codes: ['Nowe kody odzyskiwania', '{at} utworzono nowe kody odzyskiwania dla Twojego konta Nokfi. Poprzednie już nie działają.'],
    code_used: ['Użyto kodu odzyskiwania', '{at} na Twoim koncie Nokfi użyto kodu odzyskiwania. Pozostałe kody: {left}. Nowe możesz utworzyć w Ustawieniach › Bezpieczeństwo.'],
    code_failed: ['Ktoś podaje błędny kod do Twojego konta Nokfi', '{at} po raz piąty z rzędu podano błędny kod weryfikacji dwuetapowej. Aby dojść do tego miejsca, trzeba znać Twoje hasło albo móc czytać Twoją pocztę.'],
    webhook: [
      'Klucz API wysyła dane z Twojego konta na nowy adres',
      '{at} klucz API „{name}” utworzył webhook: gdy coś wydarzy się na Twoim koncie Nokfi (faktura, płatność, klient…), dane będą automatycznie wysyłane do {host}.',
      'Jeśli to Twój webhook, na przykład z n8n, nie musisz nic robić.',
      'Jeśli go nie rozpoznajesz, wejdź w Deweloperzy › Klucze i unieważnij ten klucz, wyłączając też jego webhooki. I napisz do nas: {support}.'
    ],
    notYou: 'Jeśli to nie Ty, zmień hasło w Ustawieniach › Bezpieczeństwo, a jeśli nie możesz się zalogować, odzyskaj konto na {recover}. I napisz do nas: {support}.'
  }
};

const LONG = { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid', timeZoneName: 'short' };

/** `kind`: password | key | app | on | off | support_off | codes | code_used | code_failed | webhook. `data`: lo que va en su texto. */
function securityNotice(license, kind, data = {}) {
  if (/\.local$/i.test(license.email)) return; // cuentas de pruebas: ese buzón no existe
  const chosen = getCompanyProfile(license.id)?.lang, lang = Object.hasOwn(T, chosen || '') ? chosen : 'es', t = T[lang];
  const vars = { at: new Date().toLocaleString(LOCALES[lang], LONG), recover: RECOVER, support: SUPPORT, ...data };
  const [subject, ...text] = t[kind];
  if (data.keys || data.apps) text.push(t.access);
  if (kind !== 'webhook') text.push(t.notYou);
  const p = (s) => `<p style="color:#c9c9c5;line-height:1.6;">${escapeHtml(s.replace(/\{(\w+)\}/g, (_, k) => vars[k]))}</p>`;
  const html = baseTemplate({ title: subject, lang, bodyHtml: `<h2 style="margin-top:0;color:#F5F5F5;">${escapeHtml(subject)}</h2>${text.map(p).join('')}` });
  dispatch({ to: license.email, subject: `${subject} · Nokfi`, html }).catch((e) => console.error('[EMAIL ERROR]', e.message));
}

module.exports = { securityNotice, LANGS: Object.keys(T) };
