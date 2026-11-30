import { Link } from 'react-router-dom';
import { Img } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { formatPi, type Product } from '../../lib/shop';

/** Carte d'un service : photo, explication courte, « À partir de » et bouton pour demander un devis. */
export function ProductCard({ p, compact }: { p: Product; compact?: boolean }) {
  const { t } = useT();
  return (
    <article className={`prod-card svc-tile ${compact ? 'prod-card-compact' : ''}`}>
      <Link to={`/boutique/${p.id}`} aria-label={p.title}>
        <Img src={p.image_url} alt={p.title} className="prod-img" />
      </Link>
      <div className="prod-body">
        <strong>{p.title}</strong>
        {!compact && p.description && <p className="svc-desc">{p.description}</p>}
        <span className="svc-price">
          {p.kind === 'service' && <small>{t('À partir de')}</small>}
          <b>{formatPi(p.price_pi)}</b>
        </span>
        {p.kind === 'service' ? (
          <Link to={`/prestations/nouvelle?service=${p.id}`} className="btn btn-primary btn-sm btn-block">
            {t('Demander un devis')}
          </Link>
        ) : (
          <Link to={`/boutique/${p.id}/commande?qty=1`} className="btn btn-primary btn-sm btn-block">
            {t('Acheter')}
          </Link>
        )}
        {!compact && (
          <Link to={`/boutique/${p.id}`} className="svc-more">
            {t('Détails')}
          </Link>
        )}
      </div>
    </article>
  );
}
