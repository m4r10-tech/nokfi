import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiggyBank, ArrowRight, ChevronRight } from 'lucide-react';
import { goalsApi } from '../../middleware/api';
import { useLang } from '../../context/LangContext';
import { eur, isoDate } from '../../utils/money';

/** S22 — «Ponle una meta» fuera de su página (pages/finance/Goal.jsx): la tarjeta de Previsión y la línea de Inicio. */
export const GOAL_PATH = '/app/finanzas/prevision/meta';
/** «900 €», y con céntimos solo si los hay. */
export const money = (v, lang) => eur(v, lang, { decimals: Number.isInteger(v) ? 0 : 2 });
export const dayMonth = (iso, lang) => isoDate(iso, lang, { day: 'numeric', month: 'long' });

export default function GoalCard() {
  const { t } = useLang();
  return (
    <section className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3" aria-label={t('goals.title')}>
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="rounded-xl p-2.5 shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}><PiggyBank size={18} /></div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('goals.cardTitle')}</h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('goals.cardText')}</p>
        </div>
      </div>
      <Link to={GOAL_PATH} className="btn btn-secondary btn-sm self-start sm:self-auto">{t('goals.title')} <ArrowRight size={14} /></Link>
    </section>
  );
}

/** Cuánto de la meta se alcanza por este camino. */
export function GoalBar({ projection, amount, reached }) {
  const { t, lang } = useLang();
  const pct = Math.max(0, Math.min(100, Math.floor(projection / amount * 100)));
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t('goals.progress', { a: money(projection, lang), b: money(amount, lang) })}
      className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: reached ? 'var(--positive)' : 'var(--accent)' }} />
    </div>
  );
}

/** Inicio: una línea, solo con una meta en marcha. Si su petición falla no se enseña nada. */
export function GoalLine() {
  const { t, lang } = useLang();
  const [data, setData] = useState(null);
  useEffect(() => { let alive = true; goalsApi.get().then(r => { if (alive && r.ok) setData(r.data); }); return () => { alive = false; }; }, []);
  const g = data?.goal, p = data?.plan;
  if (!g) return null;
  return (
    <Link to={GOAL_PATH} className="card card-interactive px-4 py-3 flex items-center gap-3 text-sm">
      <PiggyBank size={17} className="shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
      <span className="flex-1 min-w-0 flex flex-col gap-1.5">
        <span className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{g.ended ? t('goals.homeEnd') : t('goals.homeGoal', { v: money(g.amount, lang), date: dayMonth(g.on_date, lang) })}</span>
          {p && <span className="tabular" style={{ color: 'var(--text-secondary)' }}>{t('goals.homeNow', { v: money(p.projection, lang) })}</span>}
        </span>
        {p && <GoalBar projection={p.projection} amount={g.amount} reached={p.status === 'on_track'} />}
      </span>
      <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
    </Link>
  );
}
