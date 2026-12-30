/** S24: textos nuevos de Finanzas (Cobros, Libro, Banco y Cerrar trimestre). Aparte, para que las páginas públicas no los descarguen. Los vigila `npm run check:i18n`. */
import { pageTexts } from '../pagina.js';

const texts = {
  es: {
    claimAsk: "¿Lo has enviado?",
    claimAskHint: "Si dices que sí, Nokfi no volverá a escribir a este cliente en los próximos 14 días.",
    claimYes: "Sí, enviado",
    claimNo: "Todavía no",
    claimNoted: "Apuntado: ya está reclamada",
    lastClaim: "Reclamada el {date}",
    ledgerTruncated: 'Aquí caben {n} apuntes y en este periodo hay más. Elige un trimestre para verlos todos: los totales y la exportación solo cuentan los que ves.',
    combo: "Suma lo mismo que estas {n} facturas de {name}:",
    comboYes: "Son estas {n}",
    looseTitle: "Archivos sin apunte",
    looseRemoveText: "Se borra {name}. No se puede deshacer."
  },
  en: {
    claimAsk: "Have you sent it?",
    claimAskHint: "If you say yes, Nokfi won’t write to this client again for the next 14 days.",
    claimYes: "Yes, sent",
    claimNo: "Not yet",
    claimNoted: "Noted: it has been chased",
    lastClaim: "Chased on {date}",
    ledgerTruncated: 'This screen holds {n} entries and this period has more. Pick a quarter to see them all: totals and export only count the ones you see.',
    combo: "It adds up to these {n} invoices from {name}:",
    comboYes: "It’s these {n}",
    looseTitle: "Files without an entry",
    looseRemoveText: "{name} will be deleted. This cannot be undone."
  },
  fr: {
    claimAsk: "L’avez-vous envoyé ?",
    claimAskHint: "Si oui, Nokfi n’écrira plus à ce client pendant les 14 prochains jours.",
    claimYes: "Oui, envoyé",
    claimNo: "Pas encore",
    claimNoted: "C’est noté : la relance est faite",
    lastClaim: "Relancée le {date}",
    ledgerTruncated: 'Cet écran affiche {n} écritures et cette période en contient davantage. Choisissez un trimestre pour toutes les voir : les totaux et l’export ne comptent que celles affichées.',
    combo: "Le total correspond à ces {n} factures de {name} :",
    comboYes: "Ce sont ces {n}",
    looseTitle: "Fichiers sans écriture",
    looseRemoveText: "{name} sera supprimé. Cette action est irréversible."
  },
  de: {
    claimAsk: "Hast du sie gesendet?",
    claimAskHint: "Wenn ja, schreibt Nokfi diesem Kunden in den nächsten 14 Tagen nicht noch einmal.",
    claimYes: "Ja, gesendet",
    claimNo: "Noch nicht",
    claimNoted: "Vermerkt: bereits gemahnt",
    lastClaim: "Gemahnt am {date}",
    ledgerTruncated: 'Hier passen {n} Buchungen hinein, und in diesem Zeitraum gibt es mehr. Wähle ein Quartal, um alle zu sehen: Summen und Export zählen nur die angezeigten.',
    combo: "Der Betrag entspricht diesen {n} Rechnungen von {name}:",
    comboYes: "Es sind diese {n}",
    looseTitle: "Dateien ohne Buchung",
    looseRemoveText: "{name} wird gelöscht. Das lässt sich nicht rückgängig machen."
  },
  it: {
    claimAsk: "L’hai inviata?",
    claimAskHint: "Se dici di sì, Nokfi non scriverà più a questo cliente nei prossimi 14 giorni.",
    claimYes: "Sì, inviata",
    claimNo: "Non ancora",
    claimNoted: "Annotato: già sollecitata",
    lastClaim: "Sollecitata il {date}",
    ledgerTruncated: 'Questa schermata contiene {n} registrazioni e in questo periodo ce ne sono altre. Scegli un trimestre per vederle tutte: totali ed esportazione contano solo quelle visibili.',
    combo: "La somma corrisponde a queste {n} fatture di {name}:",
    comboYes: "Sono queste {n}",
    looseTitle: "File senza registrazione",
    looseRemoveText: "{name} verrà eliminato. Non si può annullare."
  },
  pl: {
    claimAsk: "Czy wiadomość została wysłana?",
    claimAskHint: "Jeśli tak, Nokfi nie napisze do tego klienta przez najbliższe 14 dni.",
    claimYes: "Tak, wysłana",
    claimNo: "Jeszcze nie",
    claimNoted: "Zapisano: klient dostał przypomnienie",
    lastClaim: "Przypomnienie wysłano {date}",
    ledgerTruncated: 'Ten ekran mieści {n} wpisów, a w tym okresie jest ich więcej. Wybierz kwartał, aby zobaczyć wszystkie: sumy i eksport liczą tylko widoczne wpisy.',
    combo: "Suma zgadza się z tymi fakturami ({n}) firmy {name}:",
    comboYes: "To te faktury ({n})",
    looseTitle: "Pliki bez wpisu",
    looseRemoveText: "Plik {name} zostanie usunięty. Tego nie można cofnąć."
  }
};
export default texts;
export const financeTexts = pageTexts(texts);
