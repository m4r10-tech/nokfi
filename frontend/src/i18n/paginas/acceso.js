/** S24: textos de la pantalla de volver con el plan acabado (AccountBlocked.jsx). Aparte, para que las páginas públicas no los descarguen. Los vigila `npm run check:i18n`. */
import { pageTexts } from '../pagina.js';

const texts = {
  es: {
    endedTitle: 'Tu plan se acabó',
    endedBody: 'Cancelaste la suscripción y ya ha terminado. Tus datos siguen guardados: elige un plan y sigues donde lo dejaste.',
    endedPay: 'Pagar y volver'
  },
  en: {
    endedTitle: 'Your plan has ended',
    endedBody: 'You cancelled the subscription and it has now ended. Your data is still saved: choose a plan and carry on where you left off.',
    endedPay: 'Pay and come back'
  },
  fr: {
    endedTitle: 'Votre offre est terminée',
    endedBody: 'Vous avez résilié l’abonnement et il est maintenant terminé. Vos données restent enregistrées : choisissez une offre et reprenez là où vous en étiez.',
    endedPay: 'Payer et revenir'
  },
  de: {
    endedTitle: 'Dein Tarif ist abgelaufen',
    endedBody: 'Du hast das Abo gekündigt und es ist jetzt beendet. Deine Daten bleiben gespeichert: Wähle einen Tarif und mach dort weiter, wo du aufgehört hast.',
    endedPay: 'Zahlen und zurückkehren'
  },
  it: {
    endedTitle: 'Il tuo piano è terminato',
    endedBody: 'Hai annullato l’abbonamento e ora è terminato. I tuoi dati restano salvati: scegli un piano e riprendi da dove avevi lasciato.',
    endedPay: 'Paga e torna'
  },
  pl: {
    endedTitle: 'Twój plan się skończył',
    endedBody: 'Anulowano subskrypcję i właśnie dobiegła końca. Twoje dane są nadal zapisane: wybierz plan i wróć do pracy tam, gdzie była przerwa.',
    endedPay: 'Zapłać i wróć'
  }
};
export default texts;
export const accessTexts = pageTexts(texts);
