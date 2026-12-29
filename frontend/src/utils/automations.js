/** S21 — qué le pasa a una automatización, en una frase. Lo usan Automatizaciones e Inicio. */
export const ISSUE_LINK = { no_balance: '/app/finanzas/banco', balance_old: '/app/finanzas/banco', no_advisor: '/app/finanzas/trimestre' };
const KEY = { no_balance: 'iNoBalance', balance_old: 'iBalanceOld', email_failed: 'iEmail', email_limit: 'iLimit', interrupted: 'iInterrupted', not_running: 'iNotRunning', not_sent: 'iNotSent', no_advisor: 'iNoAdvisor' };
export const issueText = (t, issue) => t(`auto.${KEY[issue.code] || 'iEmail'}`, { n: issue.n ?? 0, number: issue.number ?? '' });
