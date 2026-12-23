import { Link } from 'react-router-dom';
import { Palmtree, ArrowRight } from 'lucide-react';
import { useLang } from '../context/LangContext';

/** S22 — tarjeta de Automatizaciones que lleva al modo vacaciones (pages/Vacaciones.jsx). */
export default function AwayCard() {
  const { t } = useLang();
  return (
    <section className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3" aria-label={t('away.title')}>
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="rounded-xl p-2.5 shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}><Palmtree size={18} /></div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('away.cardTitle')}</h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('away.cardText')}</p>
        </div>
      </div>
      <Link to="/app/automatizaciones/vacaciones" className="btn btn-secondary btn-sm self-start sm:self-auto">{t('away.title')} <ArrowRight size={14} /></Link>
    </section>
  );
}
