import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useSeo } from '../seo/useSeo';
import Logo from '../components/Logo';
import { usePublicPath } from '../components/PublicChrome';
import { updateIfStale } from '../utils/appUpdate';

/**
 * Página 404 — antes cualquier ruta desconocida redirigía a /login (Navigate),
 * lo que confundía tanto a usuarios (¿por qué estoy en login?) como a crawlers
 * (soft 404: todas las URLs inexistentes devuelven "login" con 200). Ahora la
 * ruta comodín muestra una página de error real, con el diseño de la app y
 * salida clara a la home pública.
 */
export default function NotFound() {
  const { t } = useLang();
  const pub = usePublicPath();
  // Sesión 12: noindex para que Google no la tome por una página normal (soft 404).
  useSeo({ title: t('meta.notFoundTitle'), noindex: true });
  useEffect(() => { let here = true; updateIfStale(() => here); return () => { here = false; }; }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'var(--bg-base)' }}>
      <div className="mb-8"><Logo size="lg" /></div>
      <div className="rounded-2xl p-8 max-w-sm w-full text-center flex flex-col items-center gap-3"
           style={{ background: 'var(--surface-1)', border: '0.5px solid var(--border)' }}>
        <Compass size={36} style={{ color: 'var(--accent-text)' }} />
        <h1 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>{t('notFound.title')}</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('notFound.desc')}</p>
        <Link to={pub('home')} className="btn btn-primary mt-2">
          {t('notFound.cta')}
        </Link>
      </div>
    </div>
  );
}
