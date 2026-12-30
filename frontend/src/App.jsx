import { Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LangProvider } from './context/LangContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import UpdatePrompt from './components/UpdatePrompt';
import lazyWithReload from './utils/lazyWithReload';
import { SEO_PAGES } from './seo/routes';
import { useLang } from './context/LangContext';

// La home pública y el login van en el bundle inicial (primera visita).
import Landing from './pages/Landing';
import Login from './pages/Login';

// C7 (sesión 4): el resto se carga por partes. La landing ya no arrastra
// xlsx, pdfjs, recharts ni jspdf.
const lazy = lazyWithReload;
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Recuperar = lazy(() => import('./pages/Recuperar'));
const Reveal = lazy(() => import('./pages/Reveal'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Pago = lazy(() => import('./pages/Pago'));
const Privacidad = lazy(() => import('./pages/Privacidad'));
const ApiDocs = lazy(() => import('./pages/ApiDocs'));
const Compartido = lazy(() => import('./pages/Compartido'));
// S20 (fase 9): pantalla de permiso de «Conectar con un clic» (OAuth del MCP).
const Conectar = lazy(() => import('./pages/Conectar'));
const Aprobar = lazy(() => import('./pages/Aprobar'));
const Permiso = lazy(() => import('./pages/Permiso'));
const Presupuesto = lazy(() => import('./pages/Presupuesto'));
const Ausencia = lazy(() => import('./pages/Ausencia'));
const Desistir = lazy(() => import('./pages/Desistir')); // S24
const CorreoCuenta = lazy(() => import('./pages/CorreoCuenta')); // S24
const Verificar = lazy(() => import('./pages/Verificar'));
const Legal = lazy(() => import('./pages/Legal'));
const NotFound = lazy(() => import('./pages/NotFound'));
// Sesión 12 (SEO): páginas públicas de herramientas y guías.
const ToolPage = lazy(() => import('./pages/seo/ToolPage'));
const GuidePage = lazy(() => import('./pages/seo/GuidePage'));
const GuidesIndex = lazy(() => import('./pages/seo/GuidesIndex'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const Home = lazy(() => import('./pages/Home'));
const Cuestionario = lazy(() => import('./pages/Cuestionario'));
const ExcelHub = lazy(() => import('./pages/ExcelHub'));
const ExcelStockAlmacen = lazy(() => import('./pages/excel/ExcelStockAlmacen'));
const ExcelSalidaVentas = lazy(() => import('./pages/excel/ExcelSalidaVentas'));
const ExcelSalidaServicios = lazy(() => import('./pages/excel/ExcelSalidaServicios'));
const ExcelEntradaProductos = lazy(() => import('./pages/excel/ExcelEntradaProductos'));
const ExcelCaja = lazy(() => import('./pages/excel/ExcelCaja'));
const ExcelTotal = lazy(() => import('./pages/excel/ExcelTotal'));
const FolderAnalysis = lazy(() => import('./pages/FolderAnalysis'));
const Historial = lazy(() => import('./pages/Historial'));
const HistorialDetalle = lazy(() => import('./pages/HistorialDetalle'));
const Calculadoras = lazy(() => import('./pages/Calculadoras'));
const Configuracion = lazy(() => import('./pages/Configuracion'));
const DevSummary = lazy(() => import('./pages/dev/DevSummary'));
const DevKeys = lazy(() => import('./pages/dev/DevKeys'));
const DevTemplates = lazy(() => import('./pages/dev/DevTemplates'));
const DevWebhooks = lazy(() => import('./pages/dev/DevWebhooks'));
const DevPlayground = lazy(() => import('./pages/dev/DevPlayground'));
const DevAgents = lazy(() => import('./pages/dev/DevAgents'));
const DevLogs = lazy(() => import('./pages/dev/DevLogs'));
const DevClients = lazy(() => import('./pages/dev/DevClients'));
const Ayuda = lazy(() => import('./pages/Ayuda'));
const FinanceLayout = lazy(() => import('./pages/finance/FinanceLayout'));
const Ledger = lazy(() => import('./pages/finance/Ledger'));
const Invoices = lazy(() => import('./pages/finance/Invoices'));
const Quotes = lazy(() => import('./pages/finance/Quotes')); // S21
const Recurring = lazy(() => import('./pages/finance/Recurring')); // S21
const InvoiceEditor = lazy(() => import('./pages/finance/InvoiceEditor'));
const Taxes = lazy(() => import('./pages/finance/Taxes'));
const Receivables = lazy(() => import('./pages/finance/Receivables'));
const Automatizaciones = lazy(() => import('./pages/Automatizaciones'));
const Vacaciones = lazy(() => import('./pages/Vacaciones'));
const Bank = lazy(() => import('./pages/finance/Bank'));
const Quarter = lazy(() => import('./pages/finance/Quarter')); // S21
const Leaks = lazy(() => import('./pages/finance/Leaks'));
const Forecast = lazy(() => import('./pages/finance/Forecast'));
const Decisions = lazy(() => import('./pages/finance/Decisions')); // S22
const Goal = lazy(() => import('./pages/finance/Goal')); // S22
const FiscalCalendar = lazy(() => import('./pages/finance/FiscalCalendar'));
const Benchmark = lazy(() => import('./pages/finance/Benchmark'));
const Passport = lazy(() => import('./pages/finance/Passport'));

export default function App() {
  return (
    <ThemeProvider>
      <LangProvider>
        <ToastProvider>
        <AuthProvider>
          <ErrorBoundary>
          <UpdatePrompt />
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Sesión 3 (Tanda H): la home pública vive en /home; "/" redirige
                CONSERVANDO query y hash (Stripe vuelve a /?cancelled=true). */}
            <Route path="/" element={<RootRedirect />} />
            {/* Sesión 12: páginas públicas indexables (es en la raíz, en bajo /en), desde seo/routes.js */}
            {SEO_PAGES.flatMap(page => Object.values(page.paths).map(path => (
              <Route key={path} path={path} element={seoElement(page, path)} />
            )))}
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/recuperar" element={<Recuperar />} />
            <Route path="/reveal" element={<Reveal />} />
            {/* S18b: página de pago del alta, es y en como /pricing (no prerenderizada, noindex). */}
            <Route path="/pago/:plan" element={<Pago />} />
            <Route path="/en/pago/:plan" element={<Pago />} />
            <Route path="/pago" element={<Navigate to="/pricing" replace />} />
            <Route path="/en/pago" element={<Navigate to="/en/pricing" replace />} />
            <Route path="/compartido/:token" element={<Compartido />} />
            {/* S20: la abre GET /oauth/authorize (?req=<id>); sin sesión pide entrar y vuelve (no prerenderizada, noindex). */}
            <Route path="/conectar" element={<Conectar />} />
            {/* S20: verificar un pasaporte financiero (público, noindex, sin prerender). */}
            {/* S21: decidir desde el email, sin sesión. Bajo /app para que Nginx y el service worker ya la sirvan. */}
            <Route path="/app/aprobar" element={<Aprobar />} />
            {/* S23: lo que pide una IA desde el chat. Con sesión; la pide ella misma y vuelve aquí. */}
            <Route path="/app/permiso" element={<Permiso />} />
            {/* S22: el cliente ve, negocia y acepta un presupuesto con su enlace, sin cuenta ni menús. */}
            <Route path="/app/presupuesto" element={<Presupuesto />} />
            {/* S22: la persona de confianza acepta (o no) decidir por el dueño mientras está fuera, sin cuenta. */}
            <Route path="/app/ausencia" element={<Ausencia />} />
            {/* S24: desistir del contrato con Nokfi quien contrata como particular, con sesión o sin ella. */}
            <Route path="/app/desistir" element={<Desistir />} />
            {/* S24: el enlace del email para cambiar el de la cuenta, o para pararlo. Sin sesión. */}
            <Route path="/app/correo" element={<CorreoCuenta />} />
            <Route path="/verificar" element={<Verificar />} />
            <Route path="/verificar/:id" element={<Verificar />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="home" element={<Home />} />
              <Route path="cuestionario" element={<Cuestionario />} />
              <Route path="excel" element={<ExcelHub />} />
              <Route path="excel/excel-stock-almacen" element={<ExcelStockAlmacen />} />
              <Route path="excel/excel-salida-ventas" element={<ExcelSalidaVentas />} />
              <Route path="excel/excel-salida-servicios" element={<ExcelSalidaServicios />} />
              <Route path="excel/excel-entrada-productos" element={<ExcelEntradaProductos />} />
              <Route path="excel/excel-caja" element={<ExcelCaja />} />
              <Route path="excel/excel-total" element={<ExcelTotal />} />
              <Route path="excel/carpeta" element={<FolderAnalysis />} />
              <Route path="finanzas" element={<FinanceLayout />}>
                <Route index element={<Navigate to="libro" replace />} />
                <Route path="libro" element={<Ledger />} />
                <Route path="facturas" element={<Invoices />} />
                <Route path="facturas/nueva" element={<InvoiceEditor />} />
                <Route path="facturas/presupuestos" element={<Quotes />} />
                <Route path="facturas/repetir" element={<Recurring />} />
                <Route path="impuestos" element={<Taxes />} />
                <Route path="cobros" element={<Receivables />} />
                <Route path="banco" element={<Bank />} />
                <Route path="trimestre" element={<Quarter />} />
                <Route path="fugas" element={<Leaks />} />
                <Route path="prevision" element={<Forecast />} />
                <Route path="prevision/decisiones" element={<Decisions />} />
                <Route path="prevision/meta" element={<Goal />} />
                <Route path="calendario" element={<FiscalCalendar />} />
                <Route path="sector" element={<Benchmark />} />
                <Route path="pasaporte" element={<Passport />} />
              </Route>
              <Route path="automatizaciones" element={<Automatizaciones />} />
              <Route path="automatizaciones/vacaciones" element={<Vacaciones />} />
              <Route path="historial" element={<Historial />} />
              <Route path="historial/:id" element={<HistorialDetalle />} />
              <Route path="calculadoras" element={<Calculadoras />} />
              {/* Sesión 3: Informes se fusionó con Historial (eran la misma pantalla) */}
              <Route path="informes" element={<Navigate to="/app/historial" replace />} />
              <Route path="configuracion" element={<Configuracion />} />
              <Route path="ayuda" element={<Ayuda />} />
              {/* Sesión 7: espacio Desarrolladores */}
              <Route path="dev" element={<DevSummary />} />
              <Route path="dev/claves" element={<DevKeys />} />
              <Route path="dev/plantillas" element={<DevTemplates />} />
              <Route path="dev/webhooks" element={<DevWebhooks />} />
              <Route path="dev/playground" element={<DevPlayground />} />
              <Route path="dev/agentes" element={<DevAgents />} />
              <Route path="dev/registro" element={<DevLogs />} />
              <Route path="dev/clientes" element={<DevClients />} />
            </Route>

            {/* 404 real (antes redirigía a /login = soft 404 para crawlers) */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </AuthProvider>
        </ToastProvider>
      </LangProvider>
    </ThemeProvider>
  );
}

function RootRedirect() {
  const { search, hash } = useLocation();
  const { userLang } = useLang();
  return <Navigate to={`${userLang === 'en' ? '/en' : '/home'}${search}${hash}`} replace />;
}

/** Componente de cada página pública de seo/routes.js. `key` = ruta: cambiar de herramienta reinicia su estado. */
function seoElement(page, path) {
  if (page.tool || page.toolId) return <ToolPage key={path} id={page.id} />;
  if (page.guide) return <GuidePage key={path} id={page.guide} />;
  switch (page.id) {
    case 'home': return <Landing />;
    case 'pricing': return <Pricing />;
    case 'api-docs': return <ApiDocs />;
    case 'privacy': return <Privacidad />;
    case 'terms': return <Legal kind="terms" />;
    case 'dpa': return <Legal kind="dpa" />;
    case 'guides': return <GuidesIndex key={path} />;
    default: return <NotFound />;
  }
}

function RouteFallback() {
  return (
    <div className="min-h-[50vh] grid place-items-center" aria-busy="true">
      <span className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: 'var(--border-strong)', borderTopColor: 'var(--accent)' }} />
    </div>
  );
}
