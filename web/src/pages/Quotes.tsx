import { useState } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import { Link, Route, useParams } from 'react-router-dom';
import { RequireAuth } from '../components/guards';
import { EmptyState, ErrorState, Spinner, useToast } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { useAsync } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { KIND_LABEL, payQuote, QUOTE_TONE, type PayKind, type QuoteReq } from '../lib/quotes';
import { formatPi } from '../lib/shop';
import QuoteRequest from './QuoteRequest';

export function QuoteMenuItem() {
  const { t } = useT();
  return (
    <li>
      <Link to="/prestations">
        <FileText size={20} aria-hidden /> {t('Mes devis')}
      </Link>
    </li>
  );
}

function QuoteList() {
  const { t } = useT();
  const { data, loading, error, reload } = useAsync(() => api.get<{ requests: QuoteReq[] }>('/quotes/requests'), []);
  return (
    <>
      <h1 className="page-title">{t('Mes devis')}</h1>
      {loading && !data && <Spinner />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && data.requests.length === 0 && (
        <EmptyState title={t('Aucune demande')} text={t('Choisissez un service à l’accueil et demandez un devis.')} action={<Link to="/" className="btn btn-primary">{t('Voir les services')}</Link>} />
      )}
      {data && data.requests.length > 0 && (
        <ul className="list">
          {data.requests.map((r) => (
            <li key={r.id}>
              <Link to={`/prestations/${r.id}`} className="req-card">
                <div>
                  <div className="req-top"><strong>{r.service_title}</strong></div>
                  <p className="muted">{formatDate(r.created_at)}{r.quote ? ` · ${formatPi(r.quote.total_pi)}` : ''}</p>
                  <span className={`badge badge-${QUOTE_TONE[r.status] ?? 'muted'}`}>{t(r.status_label)}</span>
                </div>
                <ChevronRight className="req-chev" size={20} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function QuoteDetail() {
  const { t } = useT();
  const { id } = useParams();
  const { config } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get<{ request: QuoteReq }>(`/quotes/requests/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erreur'} onRetry={reload} />;
  const r = data.request;
  const q = r.quote;

  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(t(ok));
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
      reload();
    }
  }
  const pay = (kind: PayKind) =>
    run(async () => {
      const res = await payQuote(r.id, kind, config?.pi_sandbox ?? false);
      if (res === 'cancelled') throw new Error(t('Paiement annulé.'));
    }, 'Paiement reçu.');

  return (
    <>
      <h1 className="page-title">{r.service_title}</h1>
      <span className={`badge badge-${QUOTE_TONE[r.status] ?? 'muted'}`}>{t(r.status_label)}</span>
      <section className="card">
        <p>{r.details}</p>
        <p className="muted">
          {r.guests ? `${r.guests} · ` : ''}{r.event_date ? `${formatDate(r.event_date)} · ` : ''}{r.event_place ?? ''}
        </p>
        {r.scheduled_for && <p><strong>{t('Prestation prévue le')} {formatDate(r.scheduled_for)}</strong></p>}
      </section>

      {q && (
        <section className="card">
          <h2>{t('Devis')}</h2>
          <ul className="list">
            {q.lines.map((l, i) => (
              <li key={i}>{l.label} — {l.qty} × {formatPi(l.unit_pi)} = {formatPi(l.subtotal_pi ?? l.qty * l.unit_pi)}</li>
            ))}
            {q.extra_pi > 0 && <li>{t('Frais supplémentaires')} : {formatPi(q.extra_pi)}</li>}
          </ul>
          <p><strong>{t('Total')} : {formatPi(q.total_pi)}</strong></p>
          {q.deposit_pi > 0 && <p className="muted">{t('Acompte')} : {formatPi(q.deposit_pi)}</p>}
          {q.valid_until && <p className="muted">{t('Valable jusqu’au')} {formatDate(q.valid_until)}</p>}
          {q.description && <p>{q.description}</p>}
          {r.paid_pi > 0 && <p className="muted">{t('Déjà payé')} : {formatPi(r.paid_pi)}</p>}
        </section>
      )}

      <div className="stack">
        {(r.pay_options ?? []).map((o) => (
          <button key={o.kind} className="btn btn-primary btn-block" disabled={busy} onClick={() => pay(o.kind)}>
            {t(KIND_LABEL[o.kind])} · {formatPi(o.amount_pi)}
          </button>
        ))}
        {r.status === 'quote_sent' && r.paid_pi === 0 && (
          <button className="btn btn-block" disabled={busy} onClick={() => run(() => api.post(`/quotes/requests/${r.id}/decline`), 'Devis refusé.')}>
            {t('Refuser le devis')}
          </button>
        )}
        {r.status === 'awaiting_fee' && (
          <button className="btn btn-block" disabled={busy} onClick={() => run(() => api.post(`/quotes/requests/${r.id}/cancel`), 'Demande annulée.')}>
            {t('Annuler la demande')}
          </button>
        )}
      </div>
    </>
  );
}

/** Routes du client pour les devis (fragment à placer dans <Routes>). */
export const quoteRoutes = (
  <>
    <Route path="prestations" element={<RequireAuth><QuoteList /></RequireAuth>} />
    <Route path="prestations/nouvelle" element={<RequireAuth><QuoteRequest /></RequireAuth>} />
    <Route path="prestations/:id" element={<RequireAuth><QuoteDetail /></RequireAuth>} />
  </>
);
