import { useState } from 'react';
import { Chip, EmptyState, ErrorState, Field, Spinner, useToast } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useAsync } from '../../lib/hooks';
import { QUOTE_TONE, type QuoteLine, type QuoteReq } from '../../lib/quotes';
import { formatPi } from '../../lib/shop';

export const QUOTES_TAB_LABEL = 'Devis';
const FILTERS: [string, string][] = [['', 'Toutes'], ['new', 'À traiter'], ['quote_sent', 'Devis envoyés'], ['accepted', 'Acceptées'], ['scheduled', 'Planifiées']];

export default function AdminQuotes() {
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const { data, loading, error, reload } = useAsync(() => api.get<{ requests: QuoteReq[] }>(`/admin/quotes${status ? `?status=${status}` : ''}`), [status]);
  if (open) return <Detail id={open} onBack={() => { setOpen(null); reload(); }} />;
  return (
    <>
      <div className="chips-row">
        {FILTERS.map(([v, l]) => <Chip key={v} active={status === v} onClick={() => setStatus(v)}>{l}</Chip>)}
      </div>
      {loading && !data && <Spinner />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && data.requests.length === 0 && <EmptyState title="Aucune demande" />}
      <ul className="list">
        {data?.requests.map((r) => (
          <li key={r.id}>
            <button className="req-card" onClick={() => setOpen(r.id)} style={{ width: '100%', textAlign: 'left' }}>
              <div>
                <strong>{r.service_title}</strong>
                <p className="muted">{r.contact_name} · {formatDate(r.created_at)}{r.quote ? ` · ${formatPi(r.quote.total_pi)}` : ''}</p>
                <span className={`badge badge-${QUOTE_TONE[r.status] ?? 'muted'}`}>{r.status_label}</span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Detail({ id, onBack }: { id: string; onBack: () => void }) {
  const { toast } = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get<{ request: QuoteReq }>(`/admin/quotes/${id}`), [id]);
  const [lines, setLines] = useState<{ label: string; qty: string; unit: string }[] | null>(null);
  const [extra, setExtra] = useState('0');
  const [deposit, setDeposit] = useState('0');
  const [valid, setValid] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erreur'} onRetry={reload} />;
  const r = data.request;
  const q = r.quote;
  const L = lines ?? (q ? q.lines.map((l) => ({ label: l.label, qty: String(l.qty), unit: String(l.unit_pi) })) : [{ label: '', qty: '1', unit: '' }]);
  const editable = r.status === 'new' || r.status === 'quote_sent';
  const parsed: QuoteLine[] = L.map((l) => ({ label: l.label, qty: Number(l.qty), unit_pi: Number(l.unit) }));
  const preview = parsed.reduce((s, l) => s + (l.qty * l.unit_pi || 0), 0) + Number(lines ? extra : q?.extra_pi ?? 0);
  const upd = (i: number, k: 'label' | 'qty' | 'unit', v: string) => setLines(L.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  async function call(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast(ok); reload(); } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  const save = (send: boolean) =>
    call(() => api.put(`/admin/quotes/${id}/quote`, {
      lines: parsed, extra_pi: Number(lines ? extra : q?.extra_pi ?? 0), deposit_pi: Number(lines ? deposit : q?.deposit_pi ?? 0),
      valid_until: (lines ? valid : q?.valid_until ?? '') || null, description: (lines ? desc : q?.description ?? '') || null, send,
    }), send ? 'Devis envoyé.' : 'Brouillon enregistré.');

  return (
    <>
      <button className="btn btn-sm" onClick={onBack}>← Retour</button>
      <h2>{r.service_title}</h2>
      <span className={`badge badge-${QUOTE_TONE[r.status] ?? 'muted'}`}>{r.status_label}</span>
      <section className="card">
        <p><strong>{r.contact_name}</strong> · {r.phone} {r.client && `(π ${r.client.pi_username})`}</p>
        <p className="muted">{r.guests ? `${r.guests} invités · ` : ''}{r.event_date ? `${formatDate(r.event_date)} · ` : ''}{r.event_place ?? ''}</p>
        <p>{r.details}</p>
        {r.paid_pi > 0 && <p><strong>Payé : {formatPi(r.paid_pi)}</strong> ({r.payments.map((p) => `${p.kind_label} ${formatPi(p.amount_pi)}`).join(', ')})</p>}
      </section>

      {editable && (
        <section className="card form">
          <h3>Devis</h3>
          {L.map((l, i) => (
            <div key={i} className="stack">
              <input className="input" placeholder="Prestation" value={l.label} onChange={(e) => upd(i, 'label', e.target.value)} />
              <input className="input" type="number" step="any" placeholder="Quantité" value={l.qty} onChange={(e) => upd(i, 'qty', e.target.value)} />
              <input className="input" type="number" step="any" placeholder="Prix unitaire (π)" value={l.unit} onChange={(e) => upd(i, 'unit', e.target.value)} />
            </div>
          ))}
          <button className="btn btn-sm" onClick={() => setLines([...L, { label: '', qty: '1', unit: '' }])}>+ Ajouter une ligne</button>
          <Field label="Frais supplémentaires (π)"><input className="input" type="number" step="any" min={0} value={lines ? extra : String(q?.extra_pi ?? 0)} onChange={(e) => { if (!lines) setLines(L); setExtra(e.target.value); }} /></Field>
          <Field label="Acompte (π, 0 = aucun)"><input className="input" type="number" step="any" min={0} value={lines ? deposit : String(q?.deposit_pi ?? 0)} onChange={(e) => { if (!lines) setLines(L); setDeposit(e.target.value); }} /></Field>
          <Field label="Valable jusqu’au"><input className="input" type="date" value={lines ? valid : q?.valid_until ?? ''} onChange={(e) => { if (!lines) setLines(L); setValid(e.target.value); }} /></Field>
          <Field label="Message au client"><textarea className="input" rows={3} value={lines ? desc : q?.description ?? ''} onChange={(e) => { if (!lines) setLines(L); setDesc(e.target.value); }} /></Field>
          <p><strong>Total (aperçu) : {formatPi(preview)}</strong></p>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={() => save(true)}>Envoyer le devis</button>
          <button className="btn btn-block" disabled={busy} onClick={() => save(false)}>Enregistrer le brouillon</button>
        </section>
      )}
      {!editable && q && <section className="card"><strong>Total : {formatPi(q.total_pi)}</strong>{q.deposit_pi > 0 && ` · acompte ${formatPi(q.deposit_pi)}`}</section>}

      {(r.status === 'accepted' || r.status === 'scheduled') && (
        <section className="card form">
          <Field label="Jour de la prestation"><input className="input" type="date" value={date || r.scheduled_for || ''} onChange={(e) => setDate(e.target.value)} /></Field>
          <button className="btn btn-primary btn-block" disabled={busy || !(date || r.scheduled_for)} onClick={() => call(() => api.post(`/admin/quotes/${id}/schedule`, { date: date || r.scheduled_for }), 'Prestation planifiée.')}>Programmer</button>
        </section>
      )}
      <div className="stack">
        {r.status === 'scheduled' && <button className="btn btn-block" disabled={busy} onClick={() => call(() => api.post(`/admin/quotes/${id}/status`, { status: 'in_progress' }), 'Mise à jour.')}>Démarrer</button>}
        {r.status === 'in_progress' && <button className="btn btn-block" disabled={busy} onClick={() => call(() => api.post(`/admin/quotes/${id}/status`, { status: 'completed' }), 'Terminée.')}>Marquer terminée</button>}
        {(r.status === 'new' || r.status === 'quote_sent') && <button className="btn btn-block" disabled={busy} onClick={() => call(() => api.post(`/admin/quotes/${id}/status`, { status: 'cancelled' }), 'Annulée.')}>Annuler la demande</button>}
      </div>
    </>
  );
}
