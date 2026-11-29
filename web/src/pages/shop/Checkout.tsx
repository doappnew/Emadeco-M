import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, Field, Img, Spinner, useToast } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useAsync } from '../../lib/hooks';
import { formatPi, payOrder, PROVINCES, type Delivery, type Order, type Product } from '../../lib/shop';
import { useT } from '../../lib/i18n';

const EMPTY: Delivery = { recipient_name: '', phone: '', apartment: '', street_number: '', street_name: '', city: '', province: 'QC', postal_code: '', notes: '' };

/** Commande : informations de livraison d'abord, paiement Pi ensuite. */
export default function Checkout() {
  const { t } = useT();
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { user, config } = useAuth();
  const qty = Math.min(50, Math.max(1, Number(params.get('qty')) || 1));
  const { data, loading, error, reload } = useAsync(() => api.get<{ product: Product }>(`/shop/products/${id}`), [id]);
  const [f, setF] = useState<Delivery>({ ...EMPTY, recipient_name: user?.display_name ?? '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Produit introuvable.'} onRetry={reload} />;
  const p = data.product;
  const total = Math.round(p.price_pi * qty * 10000) / 10000;
  const on = (k: keyof Delivery) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    let order: Order | null = null;
    try {
      const body = {
        product_id: p.id,
        quantity: qty,
        delivery: { ...f, apartment: f.apartment || undefined, notes: f.notes || undefined },
      };
      order = (await api.post<{ order: Order }>('/shop/orders', body)).order;
      const result = await payOrder(order, config?.pi_sandbox ?? false);
      if (result === 'paid') toast(t('Paiement reçu. Merci !'));
      else toast(t('Paiement annulé. Vous pouvez le reprendre depuis votre commande.'), 'error');
      nav(`/commandes/${order.id}`, { replace: true });
    } catch (ex) {
      const msg = ex instanceof Error && !('status' in ex) ? ex.message : errorMessage(ex);
      if (order) {
        toast(t('Paiement non terminé : {msg}', { msg }), 'error');
        nav(`/commandes/${order.id}`, { replace: true });
      } else setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="form-head">
        <Link to={`/boutique/${p.id}`} className="icon-btn dark" aria-label={t('Retour au produit')}>
          <ArrowLeft size={22} />
        </Link>
        <h1 className="page-title tight">{t('Ma commande')}</h1>
      </div>

      <div className="order-line">
        <Img src={p.image_url} alt="" className="order-thumb" />
        <div>
          <strong>{p.title}</strong>
          <p className="muted">
            {qty} × {formatPi(p.price_pi)}
          </p>
          <p className="price-big sm">{formatPi(total)}</p>
        </div>
      </div>

      <form className="form" onSubmit={submit}>
        <h2>{t('Informations de livraison')}</h2>
        <Field label={t('Nom et prénom du destinataire *')}>
          <input value={f.recipient_name} onChange={on('recipient_name')} required minLength={2} maxLength={80} autoComplete="name" />
        </Field>
        <Field label={t('Téléphone *')} hint={t('Pour vous joindre à la livraison.')}>
          <input value={f.phone} onChange={on('phone')} required inputMode="tel" pattern="[+0-9 ()\-]{6,30}" maxLength={30} autoComplete="tel" />
        </Field>
        <Field label={t('Appartement / bureau')} hint={t('Facultatif (exemple : 204).')}>
          <input value={f.apartment} onChange={on('apartment')} maxLength={20} autoComplete="address-line2" />
        </Field>
        <Field label={t('Numéro civique *')}>
          <input value={f.street_number} onChange={on('street_number')} required maxLength={12} autoComplete="address-line1" />
        </Field>
        <Field label={t('Rue *')} hint={t('Exemple : rue Sainte-Catherine Est')}>
          <input value={f.street_name} onChange={on('street_name')} required minLength={2} maxLength={120} />
        </Field>
        <Field label={t('Ville *')}>
          <input value={f.city} onChange={on('city')} required minLength={2} maxLength={80} autoComplete="address-level2" />
        </Field>
        <Field label={t('Province ou territoire *')}>
          <select value={f.province} onChange={on('province')} required autoComplete="address-level1">
            {PROVINCES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Code postal *')} hint={t('Exemple : H2X 1Y4')}>
          <input value={f.postal_code} onChange={on('postal_code')} required maxLength={7} pattern="[A-Za-z][0-9][A-Za-z] ?[0-9][A-Za-z][0-9]" autoComplete="postal-code" />
        </Field>
        <Field label={t('Précisions pour l’administrateur')}>
          <textarea value={f.notes} onChange={on('notes')} maxLength={500} rows={2} />
        </Field>

        {err && (
          <p className="notice notice-error" role="alert">
            {err}
          </p>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? t('Paiement en cours…') : t('Payer {total} avec Pi', { total: formatPi(total) })}
        </button>
        <p className="muted small">{t('Paiement en Pi, à effectuer dans Pi Browser. Le montant est vérifié par le serveur.')}</p>
      </form>
    </>
  );
}
