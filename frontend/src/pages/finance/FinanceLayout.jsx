import { useRef, useEffect } from 'react';
import { NavLink, Outlet, useOutletContext, useLocation } from 'react-router-dom';
import { BookOpen, FileText, Landmark, HandCoins, Droplets, LineChart, CalendarDays, BarChart3, BadgeCheck, Building, FolderCheck } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import PageHeader from '../../components/PageHeader';

/**
 * Finanzas (sesión 4) — el núcleo de valor del "director financiero de
 * bolsillo": libro de facturas (V1), impuestos (V2), cobros (V4), fugas (V5),
 * previsión de caja (V3) y calendario fiscal (C4). Cada pestaña es una ruta
 * propia (/app/finanzas/<tab>) para que "atrás" y los enlaces funcionen.
 */
export const FINANCE_TABS = [
  { to: 'libro', icon: BookOpen, key: 'finance.tabLedger' },
  { to: 'facturas', icon: FileText, key: 'finance.tabInvoices' },
  { to: 'impuestos', icon: Landmark, key: 'finance.tabTaxes' },
  { to: 'cobros', icon: HandCoins, key: 'finance.tabReceivables' },
  { to: 'banco', icon: Building, key: 'bank.tab' },
  { to: 'trimestre', icon: FolderCheck, key: 'quarterClose.tab' },
  { to: 'fugas', icon: Droplets, key: 'finance.tabLeaks' },
  { to: 'prevision', icon: LineChart, key: 'finance.tabForecast' },
  { to: 'calendario', icon: CalendarDays, key: 'finance.tabCalendar' },
  { to: 'sector', icon: BarChart3, key: 'finance.tabBenchmark' },
  { to: 'pasaporte', icon: BadgeCheck, key: 'passport.tab' }
];

export default function FinanceLayout() {
  const { t } = useLang();
  const ctx = useOutletContext();
  const { pathname } = useLocation();
  const nav = useRef(null);
  // Tanda 3: si la barra no cabe (móvil, o fr/de en pantallas medianas), la pestaña activa se
  // desplaza hasta verse al entrar (p. ej. un enlace directo a /app/finanzas/pasaporte). Sin animación.
  useEffect(() => {
    const n = nav.current, a = n?.querySelector('.tab-active');
    if (!n || !a) return;
    const left = a.getBoundingClientRect().left - n.getBoundingClientRect().left + n.scrollLeft, right = left + a.offsetWidth;
    if (left < n.scrollLeft || right > n.scrollLeft + n.clientWidth) n.scrollLeft = Math.max(0, left - (n.clientWidth - a.offsetWidth) / 2);
  }, [pathname]);
  return (
    <div className="max-w-5xl">
      <PageHeader title={t('finance.title')} description={t('finance.subtitle')} />
      <nav ref={nav} aria-label={t('finance.title')} className="-mx-4 px-4 md:mx-0 md:px-0 mb-5 overflow-x-auto">
        <div className="inline-flex md:flex-wrap gap-1 rounded-xl p-1" style={{ background: 'var(--surface-1)', border: '1px solid var(--border)' }}>
          {FINANCE_TABS.map(({ to, icon: Icon, key }) => (
            <NavLink key={to} to={`/app/finanzas/${to}`}
              className={({ isActive }) => `inline-flex items-center gap-1.5 rounded-lg px-3 h-10 md:h-9 text-sm font-medium whitespace-nowrap ${isActive ? 'tab-active' : ''}`}
              style={({ isActive }) => (isActive
                ? { background: 'var(--surface-2)', color: 'var(--text-primary)', boxShadow: '0 0 0 1px var(--border-strong)' }
                : { color: 'var(--text-secondary)' })}>
              <Icon size={15} /> {t(key)}
            </NavLink>
          ))}
        </div>
      </nav>
      <div key={pathname} className="anim-fade">
        <Outlet context={ctx} />
      </div>
      <p className="text-xs mt-8" style={{ color: 'var(--text-muted)' }}>{t('finance.disclaimer')}</p>
    </div>
  );
}
