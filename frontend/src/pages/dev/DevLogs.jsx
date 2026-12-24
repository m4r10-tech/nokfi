import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, KeyRound, Activity, AlertTriangle, Timer, CalendarDays } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { devApi, keysApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { shortDateTime } from '../../utils/dates';
import PageHeader from '../../components/PageHeader';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Segmented, Badge, Kpi } from '../../components/ui';
import { callLabel } from '../../utils/callLabel';

/**
 * Sesión 9 — Desarrolladores › Registro de llamadas: fecha, clave, llamada,
 * resultado y duración. Sin el contenido de los documentos. 90 días.
 * ?client=… llega desde Clientes.
 * S20: panel de estadísticas arriba (llamadas, errores, tiempo de respuesta, llamadas por día y lo
 * más frecuente). La clave (o el Playground) y el modo filtran el panel y la lista; «resultado»
 * solo la lista. El selector de clave va aparte y en color de acento.
 */
export default function DevLogs() {
  const { t, lang } = useLang();
  const [params] = useSearchParams();
  const client = params.get('client') ?? '';
  const [result, setResult] = useState('');
  const [mode, setMode] = useState('');
  const [keyId, setKeyId] = useState('');
  const [days, setDays] = useState(30);
  const [keys, setKeys] = useState([]);
  const [calls, setCalls] = useState(null);
  const [stats, setStats] = useState(null);
  const [next, setNext] = useState(null);
  const [more, setMore] = useState(false);
  const [failure, setFailure] = useState(null);

  useEffect(() => { keysApi.list().then(r => { if (r.ok) setKeys(r.data.keys); }); }, []);

  const filters = { result, mode, key_id: keyId, client, limit: 50 };
  const load = useCallback(async () => {
    setFailure(null); setCalls(null);
    const r = await devApi.calls({ result, mode, key_id: keyId, client, limit: 50 });
    if (r.ok) { setCalls(r.data.calls); setNext(r.data.next_before); } else setFailure(r);
  }, [result, mode, keyId, client]);
  useEffect(() => { load(); }, [load]);

  const loadStats = useCallback(async () => {
    setStats(null);
    const r = await devApi.callStats({ mode, key_id: keyId, client, days });
    setStats(r.ok ? r.data : { error: true });
  }, [mode, keyId, client, days]);
  useEffect(() => { loadStats(); }, [loadStats]);

  const loadMore = async () => {
    setMore(true);
    const r = await devApi.calls({ ...filters, before: next });
    setMore(false);
    if (r.ok) { setCalls(c => [...c, ...r.data.calls]); setNext(r.data.next_before); }
  };

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t('dev.logsTitle')} description={t('dev.logsDesc')} />

      <div className="flex flex-wrap items-center gap-2">
        <KeyPicker keys={keys} value={keyId} onChange={setKeyId} />
        {client && <Badge tone="accent">{t('dev.logsClient', { name: client === '__none__' ? t('dev.noClient') : client })}</Badge>}
        <div className="sm:ml-auto">
          <Segmented size="sm" value={mode} onChange={setMode} label={t('dev.modeLabel')}
            options={[{ value: '', label: t('dev.logsAllModes') }, { value: 'live', label: t('dev.modeLive') }, { value: 'test', label: t('dev.modeTest') }]} />
        </div>
      </div>

      <StatsPanel stats={stats} days={days} setDays={setDays} onRetry={loadStats} />

      <Section>
        {/* Cabecera propia (no `aside`): en móvil los botones bajan enteros a otra línea. */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="section-title">{t('dev.statsCallsTitle')}</h2>
          <Segmented size="sm" value={result} onChange={setResult} label={t('dev.logsResult')}
            options={[{ value: '', label: t('dev.logsAll') }, { value: 'ok', label: t('dev.logsOk') }, { value: 'error', label: t('dev.logsErrors') }]} />
        </div>
        {!calls ? <Skeleton className="h-40" /> : !calls.length ? (
          <p className="text-sm py-6 text-center" style={{ color: 'var(--text-secondary)' }}>{t('dev.logsEmpty')}</p>
        ) : (
          <>
            <ul className="flex flex-col -mx-2 text-sm">
              {calls.map((c, i) => (
                <li key={c.id} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-0.5 px-2 py-2" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                  <span className="order-2 sm:order-1 w-full sm:w-28 shrink-0 text-xs tabular" style={{ color: 'var(--text-secondary)' }}>{shortDateTime(c.created_at, lang)}</span>
                  <span className="order-1 sm:order-2 shrink-0"><Badge tone={c.status >= 400 ? 'negative' : 'positive'}>{c.status}</Badge></span>
                  <div className="order-1 sm:order-3 flex-1 min-w-0">
                    <p className="truncate" style={{ color: 'var(--text-primary)' }}><code className="text-xs">{callLabel(c)}</code>{c.error_code ? <span className="text-xs" style={{ color: 'var(--negative)' }}> · {c.error_code}</span> : null}</p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {c.key_id ? `${c.key_name || t('config.api.unnamed')} (${c.key_prefix}…)` : 'Playground'}{c.client ? ` · ${c.client}` : ''}{!c.livemode ? ` · ${t('dev.testBadge')}` : ''}
                    </p>
                  </div>
                  <span className="order-1 sm:order-4 shrink-0 w-16 text-xs tabular text-right" style={{ color: 'var(--text-muted)' }}>{c.ms} ms</span>
                </li>
              ))}
            </ul>
            {next && (
              <button onClick={loadMore} disabled={more} className="btn btn-ghost btn-sm mt-2">{more && <Loader2 size={14} className="animate-spin" />} {t('dev.logsMore')}</button>
            )}
          </>
        )}
      </Section>
    </div>
  );
}

/** Clave o Playground: aparte de los demás filtros y en color de acento, a la altura de los Segmented. */
function KeyPicker({ keys, value, onChange }) {
  const { t } = useLang();
  return (
    <label className="inline-flex items-center gap-2 rounded-lg pl-3 pr-1 h-[46px] md:h-[34px] max-w-full"
      style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent)', color: 'var(--accent)' }}>
      <KeyRound size={15} className="shrink-0" aria-hidden="true" />
      <span className="sr-only">{t('dev.logsKey')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="h-full bg-transparent text-sm md:text-xs font-semibold pr-2 min-w-0 max-w-[16rem] truncate cursor-pointer focus-visible:outline-none"
        style={{ color: 'var(--text-primary)' }}>
        <option value="">{t('dev.logsAllKeys')}</option>
        {keys.map(k => <option key={k.id} value={k.id}>{k.name || t('config.api.unnamed')} ({k.prefix}…){k.revoked_at ? ` · ${t('dev.revoked')}` : ''}</option>)}
        <option value="playground">Playground</option>
      </select>
    </label>
  );
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function StatsPanel({ stats, days, setDays, onRetry }) {
  const { t, lang } = useLang();
  const nf = useMemo(() => new Intl.NumberFormat(lang), [lang]);
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }), [lang]);
  const label = (iso) => dayFmt.format(new Date(`${iso}T12:00:00Z`));
  const period = (
    <Segmented size="sm" value={String(days)} onChange={(v) => setDays(Number(v))} label={t('dev.statsPeriod')}
      options={[7, 30, 90].map(n => ({ value: String(n), label: t('dev.statsDays', { n }) }))} />
  );

  if (!stats) return <Section title={t('dev.statsTitle')} aside={period}><Skeleton className="h-72" /></Section>;
  if (stats.error) return (
    <Section title={t('dev.statsTitle')} aside={period}>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('dev.statsError')} <button className="btn btn-ghost btn-sm" onClick={onRetry}>{t('common.retry')}</button></p>
    </Section>
  );

  const { totals, daily, top_paths: paths, top_errors: errors } = stats;
  const empty = totals.calls === 0;
  const chart = daily.map(d => ({ ...d, label: label(d.date) }));
  const maxPath = Math.max(1, ...paths.map(p => p.calls));

  return (
    <Section title={t('dev.statsTitle')} aside={period}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <Kpi icon={Activity} label={t('dev.statsCalls')} value={nf.format(totals.calls)} hint={t('dev.statsPerDay', { n: nf.format(totals.per_day) })} />
        <Kpi icon={AlertTriangle} label={t('dev.statsErrorRate')} value={empty ? '—' : `${nf.format(totals.error_rate)} %`}
          tone={totals.error_rate >= 5 ? 'var(--negative)' : undefined} hint={t('dev.statsErrorsN', { n: nf.format(totals.errors) })} />
        <Kpi icon={Timer} label={t('dev.statsLatency')} value={totals.avg_ms === null ? '—' : `${nf.format(totals.avg_ms)} ms`}
          hint={totals.p95_ms === null ? t('dev.statsLatencyHint') : t('dev.statsP95', { ms: nf.format(totals.p95_ms) })} />
        <Kpi icon={CalendarDays} label={t('dev.statsActiveDays')} value={`${nf.format(daily.filter(d => d.ok + d.errors > 0).length)} / ${nf.format(daily.length)}`}
          hint={t('dev.statsActiveDaysHint')} />
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('dev.statsByDay')}</h3>
          <ul className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }} aria-hidden="true">
            <li className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--chart-ok)' }} />{t('dev.statsOk')}</li>
            <li className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--negative)' }} />{t('dev.statsErrors')}</li>
          </ul>
        </div>
        <div className="relative h-56 sm:h-60" role="img" aria-label={t('dev.statsChartLabel', { n: daily.length })}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 4, right: 4, left: -12, bottom: 0 }} barCategoryGap={days === 7 ? '30%' : '15%'}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" height={22} tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                interval={days === 7 ? 0 : days === 30 ? 4 : 14} minTickGap={8} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={44}
                tickFormatter={(v) => nf.format(v)} domain={[0, empty ? 4 : 'auto']} />
              <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<DayTip nf={nf} />} />
              <Bar dataKey="ok" stackId="d" fill="var(--chart-ok)" stroke="var(--surface-1)" strokeWidth={1} isAnimationActive={!reducedMotion()} />
              <Bar dataKey="errors" stackId="d" fill="var(--negative)" stroke="var(--surface-1)" strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={!reducedMotion()} />
            </BarChart>
          </ResponsiveContainer>
          {empty && (
            <p className="absolute inset-0 flex items-center justify-center text-center text-sm px-6 pointer-events-none" style={{ color: 'var(--text-secondary)' }}>
              <span className="rounded-lg px-3 py-2" style={{ background: 'var(--surface-1)' }}>{t('dev.statsEmpty')}</span>
            </p>
          )}
        </div>
        {/* Los mismos datos en tabla, para lectores de pantalla. */}
        <table className="sr-only">
          <caption>{t('dev.statsByDay')}</caption>
          <thead><tr><th>{t('dev.statsDay')}</th><th>{t('dev.statsOk')}</th><th>{t('dev.statsErrors')}</th></tr></thead>
          <tbody>{chart.filter(d => d.ok + d.errors > 0).map(d => <tr key={d.date}><td>{d.label}</td><td>{d.ok}</td><td>{d.errors}</td></tr>)}</tbody>
        </table>
      </div>

      {!empty && (
        <div className="grid gap-5 lg:grid-cols-2 mt-5">
          <div>
            <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>{t('dev.statsTopPaths')}</h3>
            <ul className="flex flex-col gap-2.5 text-sm">
              {paths.map(p => (
                <li key={`${p.method} ${p.path}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <code className="text-xs truncate" style={{ color: 'var(--text-primary)' }}>{callLabel(p)}</code>
                    <span className="text-xs tabular shrink-0" style={{ color: 'var(--text-secondary)' }}>
                      {nf.format(p.calls)}{p.errors ? <span style={{ color: 'var(--negative)' }}> · {t('dev.statsErrorsN', { n: nf.format(p.errors) })}</span> : null} · {nf.format(p.avg_ms)} ms
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full mt-1" style={{ background: 'var(--surface-2)' }}>
                    <div className="h-full rounded-full" style={{ width: `${Math.max(3, (p.calls / maxPath) * 100)}%`, background: 'var(--chart-ok)' }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>{t('dev.statsTopErrors')}</h3>
            {!errors.length ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('dev.statsNoErrors')}</p>
            ) : (
              <ul className="flex flex-col text-sm">
                {errors.map((e, i) => (
                  <li key={`${e.status} ${e.error_code}`} className="flex items-center gap-3 py-1.5" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <Badge tone="negative">{e.status}</Badge>
                    <code className="text-xs flex-1 truncate" style={{ color: 'var(--text-primary)' }}>{e.error_code}</code>
                    <span className="text-xs tabular" style={{ color: 'var(--text-secondary)' }}>{nf.format(e.calls)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}

function DayTip({ active, payload, nf }) {
  const { t } = useLang();
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const row = (color, text, n) => (
    <p className="flex items-center gap-2"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: color }} />{text}<span className="ml-auto pl-4 tabular font-semibold">{nf.format(n)}</span></p>
  );
  return (
    <div className="rounded-lg px-3 py-2 text-xs flex flex-col gap-1" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-md, 0 4px 14px rgba(0,0,0,.18))' }}>
      <p className="font-semibold">{d.label}</p>
      {row('var(--chart-ok)', t('dev.statsOk'), d.ok)}
      {row('var(--negative)', t('dev.statsErrors'), d.errors)}
    </div>
  );
}
