import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState, Field, Spinner, useToast } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useT } from '../lib/i18n';
import type { Product } from '../lib/shop';
import type { QuoteReq } from '../lib/quotes';

export default function QuoteRequest() {
  const { t } = useT();
  const nav = useNavigate();
  const { toast } = useToast();
  const [sp] = useSearchParams();
  const pid = sp.get('service');
  const prod = useAsync(() => (pid ? api.get<{ product: Product }>(`/shop/products/${pid}`) : Promise.resolve(null)), [pid]);
  const [f, setF] = useState({ contact_name: '', phone: '', guests: '', event_date: '', event_place: '', details: '', title: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (prod.loading && pid) return <Spinner />;
  if (prod.error) return <ErrorState message={prod.error} onRetry={prod.reload} />;
  const product = prod.data?.product ?? null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await api.post<{ request: QuoteReq }>('/quotes/requests', {
        product_id: product?.id ?? null,
        service_title: product ? undefined : f.title || undefined,
        contact_name: f.contact_name,
        phone: f.phone,
        guests: f.guests ? Number(f.guests) : null,
        event_date: f.event_date || null,
        event_place: f.event_place || null,
        details: f.details,
      });
      toast(t('Demande enregistrée.'));
      nav(`/prestations/${r.request.id}`, { replace: true });
    } catch (x) {
      setErr(errorMessage(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="page-title">{t('Demander un devis')}</h1>
      <p className="muted">{product ? product.title : t('Décrivez votre événement : nous vous envoyons un devis.')}</p>
      <form onSubmit={submit} className="form">
        {!product && (
          <Field label={t('Service souhaité')}>
            <input className="input" value={f.title} onChange={set('title')} maxLength={160} required />
          </Field>
        )}
        <Field label={t('Votre nom')}>
          <input className="input" value={f.contact_name} onChange={set('contact_name')} required minLength={2} maxLength={80} />
        </Field>
        <Field label={t('Téléphone')}>
          <input className="input" type="tel" value={f.phone} onChange={set('phone')} required />
        </Field>
        <Field label={t('Nombre de places / invités')}>
          <input className="input" type="number" min={1} max={5000} value={f.guests} onChange={set('guests')} />
        </Field>
        <Field label={t('Date de l’événement')}>
          <input className="input" type="date" value={f.event_date} onChange={set('event_date')} />
        </Field>
        <Field label={t('Lieu')}>
          <input className="input" value={f.event_place} onChange={set('event_place')} maxLength={200} />
        </Field>
        <Field label={t('Vos besoins et l’organisation souhaitée')}>
          <textarea className="input" rows={5} value={f.details} onChange={set('details')} required minLength={10} maxLength={2000} />
        </Field>
        <p className="muted">{t('Des frais de demande s’appliquent : vous les réglez après l’envoi, avant que nous étudiions votre demande.')}</p>
        {err && <p className="field-error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? t('Envoi…') : t('Envoyer la demande')}
        </button>
      </form>
    </>
  );
}
