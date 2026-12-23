import { Link } from 'react-router-dom';
import { Target, ArrowRight } from 'lucide-react';
import { useLang } from '../../context/LangContext';

/** S22 — tarjeta de Previsión que lleva a «¿Acerté?» (pages/finance/Decisions.jsx). */
export default function DecisionsCard() {
  const { t } = useLang();
  return (
    <section className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3" aria-label={t('decisions.title')}>
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="rounded-xl p-2.5 shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}><Target size={18} /></div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('decisions.cardTitle')}</h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('decisions.cardText')}</p>
        </div>
      </div>
      <Link to="/app/finanzas/prevision/decisiones" className="btn btn-secondary btn-sm self-start sm:self-auto">{t('decisions.title')} <ArrowRight size={14} /></Link>
    </section>
  );
}
