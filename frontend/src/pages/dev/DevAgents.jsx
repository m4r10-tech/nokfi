import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { Link } from 'react-router-dom';
import { Undo2 } from 'lucide-react';
import { devApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { shortDateTime } from '../../utils/dates';
import { eur, isoDate, num as decimal } from '../../utils/money';
import { summaryLines, entryLine, toolLabel, effectiveLimit } from '../../utils/agentSummary';
import PageHeader from '../../components/PageHeader';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Badge, ErrorBox, Field } from '../../components/ui';
import { ApprovalList } from '../../components/Approvals';
import OAuthConnections from '../../components/dev/OAuthConnections';
import AgentPermit from '../../components/dev/AgentPermit';

const muted = { color: 'var(--text-secondary)' };
const row = (i) => ({ borderTop: i ? '1px solid var(--border)' : 'none' });
const TONE = { done: 'positive', allow: 'positive', warn: 'warning', approval_requested: 'accent', denied: 'negative', block: 'negative' };
/** «1.000,50», «1000.5» o «1000». Lo que no es un número se envía tal cual: el servidor lo rechaza (nunca quita el límite). */
const num = (s) => {
  let v = String(s).trim();
  if (!v) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, '');
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : v;
};
const lines = (s) => s.split('\n').map(x => x.trim()).filter(Boolean);

/**
 * S19 — Desarrolladores › Agentes: permisos pendientes, nivel de cada agente,
 * normas del dueño, lo que han hecho (con comprobante) y deshacer.
 */
export default function DevAgents() {
  const { t, lang } = useLang();
  const toast = useToast();
  const fmt = { t, eur: (n) => eur(n, lang), date: (d) => isoDate(d, lang), num: (n) => decimal(n, lang) };
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name, levels, max, day }
  const [rules, setRules] = useState(null);

  const load = useCallback(async () => {
    setFailure(null);
    const r = await devApi.agents();
    if (!r.ok) { setFailure(r); return; }
    setData(r.data);
    const x = r.data.rules;
    setRules({ max: x.max_amount ?? '', day: x.max_per_day ?? '', cash: x.min_cash ?? '', blocked: x.blocked_parties.join('\n'), notes: x.notes.join('\n') });
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (promise, message) => {
    setBusy(true); setError(null);
    const r = await promise;
    setBusy(false);
    if (!r.ok) { setError(apiErrorMessage(t, r)); return; }
    toast.success(message);
    setEditing(null);
    load();
  };

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;
  if (!data) return <Skeleton className="h-64" />;

  const edit = (k) => { setError(null); setEditing({ id: k.id, name: k.profile?.name || k.name || '', levels: k.profile?.levels || Object.fromEntries(data.areas.map(a => [a, 2])), max: k.profile?.max_amount ?? '', day: k.profile?.max_per_day ?? '' }); };
  /* S24: el máximo al día solo cuenta si hay uno por acción (sin él, siempre pregunta). */
  const limitLine = (k) => { const x = effectiveLimit(k.profile, data.rules); return x === null ? t('dev.ag_limitNone') : [t('dev.ag_limitNow', { x: fmt.eur(x) }), ...(k.today === undefined ? [] : [t('dev.ag_dayLimit', { x: fmt.eur(k.profile.max_per_day) }), t('dev.ag_today', { x: fmt.eur(k.today) })])].join(' · '); };
  const keyName = (id) => { const k = data.keys.find(x => x.id === id); return k ? (k.profile?.name || k.name || k.prefix) : ''; };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t('dev.ag_title')} description={t('dev.ag_desc')} />
      {error && <ErrorBox>{error}</ErrorBox>}

      <Section title={t('dev.ag_pending')}>
        <p className="text-sm mb-2" style={muted}>{t('approvals.inChat')}</p>
        {!data.approvals.length ? <p className="text-sm" style={muted}>{t('dev.ag_pendingEmpty')}</p> : (
          <ApprovalList items={data.approvals.map(a => ({ ...a, kind: 'agent', agent: keyName(a.key_id) }))} onChange={load} />
        )}
        <label className="flex items-start gap-3 cursor-pointer mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
          <input type="checkbox" checked={data.approval_emails} disabled={busy} onChange={(e) => run(devApi.setApprovalEmails(e.target.checked), t('dev.ag_saved'))} className="w-4 h-4 mt-0.5" />
          <span className="text-sm">{t('approvals.emails')}<span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('approvals.emailsHint')}</span></span>
        </label>
      </Section>

      <Section title={t('dev.ag_agents')}>
        <p className="text-sm mb-2" style={muted}>{t('dev.ag_agentsHint')}</p>
        {!data.keys.length && <Link to="/app/dev/claves" className="text-sm underline">{t('dev.ag_noKeys')}</Link>}
        <ul className="flex flex-col text-sm">
          {data.keys.map((k, i) => (
            <li key={k.id} className="py-3" style={row(i)}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-0" style={{ flexBasis: '12rem' }}>
                  <p className="truncate"><strong>{k.profile?.name || k.name || k.prefix}</strong> {k.oauth ? <Badge>{t('dev.ag_oauth')}</Badge> : <code className="text-xs" style={muted}>{k.prefix}…</code>}{k.mode === 'test' && <> <Badge>{t('dev.ag_test')}</Badge></>}</p>
                  {k.profile && <p className="text-xs" style={muted}>{data.areas.map(a => `${t(`dev.ag_a_${a}`)}: ${t(`dev.ag_l${k.profile.levels[a]}`)}`).join(' · ')}</p>}
                  {k.profile && data.areas.some(a => k.profile.levels[a] === 3) && <p className="text-xs" style={muted}>{limitLine(k)}</p>}
                </div>
                {k.profile && !k.oauth && !k.permit?.enabled && <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run(devApi.removeAgent(k.id), t('dev.ag_removed'))}>{t('dev.ag_remove')}</button>}
                <button className="btn btn-ghost btn-sm" onClick={() => edit(k)}>{k.profile ? t('dev.ag_edit') : t('dev.ag_setup')}</button>
              </div>
              {editing?.id === k.id && (
                <form className="grid gap-3 mt-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(devApi.saveAgent(k.id, { name: editing.name, levels: editing.levels, max_amount: num(editing.max), max_per_day: num(editing.day) }), t('dev.ag_saved')); }}>
                  <Field label={t('dev.ag_name')} htmlFor="ag-name" className="sm:col-span-2"><input id="ag-name" className="input" maxLength={60} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
                  <Field label={t('dev.ag_limit')} htmlFor="ag-max" hint={t('dev.ag_limitHint')}><input id="ag-max" className="input" inputMode="decimal" value={editing.max} onChange={e => setEditing({ ...editing, max: e.target.value })} /></Field>
                  <Field label={t('dev.ag_day')} htmlFor="ag-day" hint={t('dev.ag_dayHint')}><input id="ag-day" className="input" inputMode="decimal" value={editing.day} onChange={e => setEditing({ ...editing, day: e.target.value })} /></Field>
                  {data.areas.map(a => (
                    <Field key={a} label={t(`dev.ag_a_${a}`)} htmlFor={`ag-${a}`}>
                      <select id={`ag-${a}`} className="input" value={editing.levels[a]} onChange={e => setEditing({ ...editing, levels: { ...editing.levels, [a]: Number(e.target.value) } })}>
                        {[1, 2, 3].map(n => <option key={n} value={n}>{t(`dev.ag_l${n}`)}</option>)}
                      </select>
                    </Field>
                  ))}
                  <div className="sm:col-span-2 flex gap-2"><button disabled={busy} className="btn btn-primary btn-sm">{t('dev.ag_save')}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>{t('common.cancel')}</button></div>
                </form>
              )}
              <AgentPermit agent={k} rules={data.rules} onChange={load} />
            </li>
          ))}
        </ul>
      </Section>

      {/* S20: apps conectadas con «Conectar con un clic» (OAuth del MCP). */}
      <OAuthConnections areas={data.areas} onChange={load} />

      <Section title={t('dev.ag_rules')}>
        <p className="text-sm mb-3" style={muted}>{t('dev.ag_rulesHint')}</p>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(devApi.saveAgentRules({ max_amount: num(rules.max), max_per_day: num(rules.day), min_cash: num(rules.cash), blocked_parties: lines(rules.blocked), notes: lines(rules.notes) }), t('dev.ag_saved')); }}>
          <Field label={t('dev.ag_rMax')} htmlFor="ag-rmax"><input id="ag-rmax" className="input" inputMode="decimal" value={rules.max} onChange={e => setRules({ ...rules, max: e.target.value })} /></Field>
          <Field label={t('dev.ag_rDay')} htmlFor="ag-rday" hint={[t('dev.ag_rDayHint'), data.today !== undefined && `${t('dev.ag_today', { x: fmt.eur(data.today) })}.`].filter(Boolean).join(' ')}><input id="ag-rday" className="input" inputMode="decimal" value={rules.day} onChange={e => setRules({ ...rules, day: e.target.value })} /></Field>
          <Field label={t('dev.ag_rCash')} htmlFor="ag-rcash"><input id="ag-rcash" className="input" inputMode="decimal" value={rules.cash} onChange={e => setRules({ ...rules, cash: e.target.value })} /></Field>
          <Field label={t('dev.ag_rBlocked')} htmlFor="ag-rblocked" className="sm:col-start-1" hint={t('dev.ag_perLine')}><AutoTextarea id="ag-rblocked" value={rules.blocked} onChange={e => setRules({ ...rules, blocked: e.target.value })} /></Field>
          <Field label={t('dev.ag_rNotes')} htmlFor="ag-rnotes" hint={t('dev.ag_perLine')}><AutoTextarea id="ag-rnotes" value={rules.notes} onChange={e => setRules({ ...rules, notes: e.target.value })} /></Field>
          <div className="sm:col-span-2"><button disabled={busy} className="btn btn-primary btn-sm">{t('dev.ag_save')}</button></div>
        </form>
      </Section>

      {data.entries.length > 0 && (
        <Section title={t('dev.ag_entries')}>
          <p className="text-sm mb-2" style={muted}>{t('dev.ag_entriesHint')}</p>
          <ul className="flex flex-col text-sm">
            {data.entries.map((x, i) => (
              <li key={x.ledger_entry_id} className="flex flex-wrap items-center gap-2 py-2" style={row(i)}>
                <span className="flex-1 min-w-0 break-words" style={{ flexBasis: '12rem' }}>{entryLine(x.summary, fmt)} <span className="text-xs" style={muted}>· {x.agent_name}</span></span>
                {x.undone_at ? <Badge>{t('dev.ag_undone')}</Badge> : !x.present ? <Badge>{t('dev.ag_deleted')}</Badge>
                  : <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run(devApi.undoAgentEntry(x.ledger_entry_id), t('dev.ag_undone'))}><Undo2 size={14} /> {t('dev.ag_undo')}</button>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.ibans.length > 0 && (
        <Section title={t('dev.ag_ibans')}>
          <p className="text-sm mb-2" style={muted}>{t('dev.ag_ibansHint')}</p>
          <ul className="flex flex-col text-sm">
            {data.ibans.map((x, i) => (
              <li key={x.party_key} className="flex items-center gap-2 py-2" style={row(i)}>
                <span className="flex-1 min-w-0 truncate">{x.party_name} <code className="text-xs">···· {x.last4}</code></span>
                <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run(devApi.forgetIban(x.party_key), t('dev.ag_deleted'))}>{t('dev.ag_forget')}</button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t('dev.ag_history')}>
        {!data.actions.length ? <p className="text-sm" style={muted}>{t('dev.ag_historyEmpty')}</p> : (
          <ul className="flex flex-col text-sm">
            {data.actions.map((a, i) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2" style={row(i)}>
                <Badge tone={TONE[a.receipt.verdict] || 'muted'}>{t(`dev.ag_v_${a.receipt.verdict}`)}</Badge>
                <span className="flex-1 min-w-0 break-words" style={{ flexBasis: '12rem' }}><strong>{a.receipt.agent}</strong> · {toolLabel(a.receipt.tool, t)} <span className="text-xs" style={muted}>{[...(a.receipt.summary?.other_iban ? [`IBAN ${a.receipt.summary.other_iban}`] : []), ...summaryLines(a.receipt.summary, fmt).slice(0, 4)].join(' · ')}</span></span>
                <span className="text-xs tabular" style={{ color: 'var(--text-muted)' }}>{shortDateTime(a.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/**
 * Caja de texto de las normas: sin asa para agrandarla ni barra de desplazamiento; crece sola con
 * las líneas que se escriben (mínimo 3) para que no quede nada oculto.
 */
function AutoTextarea(props) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={3} className="input" style={{ resize: 'none', overflow: 'hidden' }} {...props} />;
}
