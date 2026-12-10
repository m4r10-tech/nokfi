import { CheckCircle2, Clock, Ban, HelpCircle, ShieldAlert, PauseCircle } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { Badge } from './ui';
import { eur, num, isoDate } from '../utils/money';
import { localeOf } from '../utils/dates';

/**
 * Piezas del pasaporte financiero (S20, fase 10) que comparten la pantalla de la
 * app (Finanzas → Pasaporte) y la página pública /verificar/:id: las afirmaciones
 * como frases («facturó al menos 50.000 € en los últimos 12 meses»), el estado y
 * el aviso legal. Nunca hay cifra exacta: el pasaporte solo lleva el umbral.
 */

/** «2025-03» → «marzo de 2025» en el idioma de la app. */
export function monthLabel(ym, lang) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return '—';
  return new Date(`${ym}-01T00:00:00`).toLocaleDateString(localeOf(lang), { month: 'long', year: 'numeric' });
}

/** Fecha ISO con hora (2026-12-10T10:00:00Z) → «10 dic 2026». */
export function passportDate(iso, lang) {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Frase de una afirmación firmada (o null si el tipo no se conoce). */
export function claimSentence(t, lang, c) {
  if (!c || typeof c !== 'object') return null;
  if (c.type === 'revenue_12m') return t('passport.claim_revenue_12m', { amount: eur(c.threshold, lang, { decimals: 0 }) });
  if (c.type === 'on_time_payments') return t('passport.claim_on_time_payments', { pct: num(c.threshold_pct, lang, 0) });
  if (c.type === 'history') return t('passport.claim_history', { n: c.min_months_with_data, since: monthLabel(c.data_since, lang) });
  return null;
}

/** Lista de afirmaciones firmadas, con el periodo cuando lo hay. */
export function ClaimList({ claims, compact = false }) {
  const { t, lang } = useLang();
  const list = (Array.isArray(claims) ? claims : []).filter(c => claimSentence(t, lang, c));
  if (!list.length) return null;
  return (
    <ul className={`flex flex-col ${compact ? 'gap-1' : 'gap-2'}`}>
      {list.map((c, i) => (
        <li key={`${c.type}-${i}`} className="flex items-start gap-2">
          <CheckCircle2 size={compact ? 14 : 16} className="mt-0.5 shrink-0" style={{ color: 'var(--positive)' }} aria-hidden="true" />
          <span className="min-w-0">
            <span className={`block ${compact ? 'text-sm' : 'text-sm sm:text-base font-medium'}`} style={{ color: 'var(--text-primary)' }}>{claimSentence(t, lang, c)}</span>
            {!compact && c.period?.from && c.period?.to && (
              <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t('passport.period', { from: isoDate(c.period.from, lang), to: isoDate(c.period.to, lang) })}
                {c.type === 'on_time_payments' && ` · ${t('passport.onTimeRule', { days: c.grace_days ?? 7, min: c.min_invoices ?? 10 })}`}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

const STATUS = {
  valid: { tone: 'positive', icon: CheckCircle2 },
  expired: { tone: 'warning', icon: Clock },
  revoked: { tone: 'negative', icon: Ban },
  inactive: { tone: 'warning', icon: PauseCircle },
  not_found: { tone: 'muted', icon: HelpCircle },
  invalid_signature: { tone: 'negative', icon: ShieldAlert }
};

export function statusMeta(status) { return STATUS[status] || STATUS.not_found; }

export function StatusBadge({ status }) {
  const { t } = useLang();
  const m = statusMeta(status);
  const Icon = m.icon;
  return <Badge tone={m.tone}><Icon size={11} aria-hidden="true" /> {t(`passport.status_${STATUS[status] ? status : 'not_found'}`)}</Badge>;
}

/** Aviso legal (aprobado): bien visible, en el idioma de la página. */
export function PassportNotice({ className = '' }) {
  const { t } = useLang();
  return (
    <aside className={`rounded-xl px-4 py-3 flex items-start gap-2.5 ${className}`} aria-labelledby="passport-notice-title"
      style={{ background: 'var(--warning-soft)', border: '1px solid var(--border-strong)' }}>
      <ShieldAlert size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--warning)' }} aria-hidden="true" />
      <div className="min-w-0">
        <p id="passport-notice-title" className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('passport.noticeTitle')}</p>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-primary)' }}>{t('passport.notice')}</p>
      </div>
    </aside>
  );
}
