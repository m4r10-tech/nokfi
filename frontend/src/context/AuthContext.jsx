import { createContext, useContext, useEffect, useState, useCallback, useRef, startTransition } from 'react';
import { authApi, setSessionToken, setSessionExpiredHandler } from '../middleware/api';
import { useToast } from './ToastContext';
import { useLang } from './LangContext';

const AuthContext = createContext(null);

// El token vive en memoria (middleware/api.js) + respaldo en sessionStorage
// (se borra al cerrar la pestaña) para no forzar re-login en cada refresco.
const SESSION_STORAGE_KEY = 'nokfi_session_token';

// S20: la app que conecta por OAuth (Claude…) abre /conectar (y S23: /app/permiso, desde el chat) en una pestaña NUEVA, que no ve la
// sesión de las demás (sessionStorage es por pestaña). Esa pestaña, y solo esa, pregunta por un
// BroadcastChannel (mismo origen) a las pestañas de Nokfi abiertas; si alguna tiene sesión, se la
// pasa. Las pestañas solo contestan a peticiones de esas páginas. Sin ninguna abierta, pide entrar.
// S24: también /app/desistir, que se abre desde el email de la clave.
const SHARE_CHANNEL = 'nokfi_session_share';
const SHARE_PATHS = ['/conectar', '/app/permiso', '/app/desistir'];
const canShare = () => typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function';
function askOtherTabs(ms = 700) {
  return new Promise((resolve) => {
    if (!canShare()) { resolve(null); return; }
    const ch = new window.BroadcastChannel(SHARE_CHANNEL);
    const done = (v) => { clearTimeout(timer); ch.close(); resolve(v); };
    const timer = setTimeout(() => done(null), ms);
    ch.onmessage = (e) => { if (e.data?.type === 'share' && typeof e.data.token === 'string' && e.data.token) done(e.data.token); };
    ch.postMessage({ type: 'request', path: window.location.pathname });
  });
}

export function AuthProvider({ children }) {
  const [license, setLicense] = useState(null);
  const [status, setStatus] = useState('checking'); // checking | authenticated | unauthenticated | unreachable
  const [authError, setAuthError] = useState(null);
  // S15b V4: por qué no se pudo comprobar la sesión ('network' | 'rate_limited'), para
  // enseñar «sin conexión · Reintentar» en vez de un spinner sin fin (ProtectedRoute).
  const [connError, setConnError] = useState(null);
  const retryRef = useRef(() => {});
  const toast = useToast();
  const { t } = useLang();

  const handleLogout = useCallback(() => {
    setSessionToken(null);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setLicense(null);
    setStatus('unauthenticated');
  }, []);

  useEffect(() => {
    setSessionExpiredHandler((errorCode) => {
      setAuthError(errorCode);
      handleLogout();
      // Tanda T: antes la sesión se cerraba en silencio y el usuario aparecía
      // en /login sin saber por qué. Mismo `key` → no se apilan si varias
      // peticiones en vuelo fallan a la vez.
      toast.info(t(errorCode === 'license_inactive' ? 'toast.licenseInactive' : 'toast.sessionExpired'), { key: 'session' });
    });
  }, [handleLogout, toast, t]);

  // S20: contestar a esas páginas de otra pestaña con la sesión de esta (si la hay).
  useEffect(() => {
    if (!canShare()) return undefined;
    const ch = new window.BroadcastChannel(SHARE_CHANNEL);
    ch.onmessage = (e) => {
      if (e.data?.type !== 'request' || !SHARE_PATHS.includes(e.data.path)) return;
      const token = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (token) ch.postMessage({ type: 'share', token });
    };
    return () => ch.close();
  }, []);

  useEffect(() => {
    // #2 (sesión 2): solo un rechazo DEFINITIVO del servidor (401/403) cierra
    // la sesión. Un error de red (status 0) o un 5xx (backend caído, 502 de
    // Cloudflare) NO deben tumbarla: antes cualquier corte de 1s de wifi
    // borraba la sesión local del usuario. Ante fallo transitorio se reintenta
    // una vez a los 2.5s y se vuelve a intentar cuando el navegador recupera
    // conectividad (evento 'online'); el token se conserva mientras tanto
    // (ProtectedRoute muestra el spinner de 'checking').
    // S15b V4: si el reintento también falla (o el servidor responde 429), pasa a
    // 'unreachable' y ProtectedRoute ofrece «Reintentar» (antes: spinner infinito).
    let cancelled = false;
    let retried = false;
    let listening = false;

    const attempt = () => {
      authApi.verify().then(({ ok, status: st, data }) => {
        if (cancelled) return;
        if (ok && data.valid) {
          startTransition(() => {
            setLicense(data.license);
            setConnError(null);
            setStatus('authenticated');
          });
          return;
        }
        if (st === 401 || st === 403) { handleLogout(); return; }
        if (st === 429) { setConnError('rate_limited'); setStatus('unreachable'); return; }
        if (!retried) {
          retried = true;
          setTimeout(() => { if (!cancelled) attempt(); }, 2500);
          return;
        }
        setConnError('network');
        setStatus('unreachable');
      });
    };
    retryRef.current = () => { retried = true; setStatus('checking'); attempt(); };

    const onOnline = () => { retried = false; attempt(); };

    const start = (stored) => {
      if (cancelled) return;
      // startTransition (sesión 12): en una página prerenderizada este cambio
      // llega mientras React aún hidrata; así no obliga a repintarla.
      if (!stored) { startTransition(() => setStatus('unauthenticated')); return; }
      setSessionToken(stored);
      window.addEventListener('online', onOnline);
      listening = true;
      attempt();
    };

    const own = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (own || !SHARE_PATHS.includes(window.location.pathname)) start(own);
    else askOtherTabs().then((token) => {
      if (cancelled) return;
      if (token) sessionStorage.setItem(SESSION_STORAGE_KEY, token);
      start(token);
    });

    return () => {
      cancelled = true;
      if (listening) window.removeEventListener('online', onOnline);
    };
  }, [handleLogout]);

  const applySession = (token, licenseData) => {
    setSessionToken(token);
    sessionStorage.setItem(SESSION_STORAGE_KEY, token);
    setLicense(licenseData);
    setStatus('authenticated');
    setAuthError(null);
  };

  // S15b: tras cambiar o cancelar el plan, recargar los datos de la licencia.
  const refreshLicense = async () => {
    const { ok, data } = await authApi.verify();
    if (ok && data.valid) setLicense(data.license);
  };

  const retryVerify = useCallback(() => retryRef.current(), []);

  const logout = async () => {
    await authApi.logout();
    handleLogout();
  };

  return (
    <AuthContext.Provider value={{ license, status, authError, connError, retryVerify, applySession, logout, endSession: handleLogout, setAuthError, refreshLicense }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
