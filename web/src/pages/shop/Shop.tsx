import { useMemo } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Chip, EmptyState, ErrorState, SectionTitle, Spinner } from '../../components/ui';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/hooks';
import { groupByCategory, type Product, type ShopCategory } from '../../lib/shop';
import { norm } from '../../lib/format';
import { ProductCard } from './ProductCard';
import { useT } from '../../lib/i18n';

/** Services : classés catégorie par catégorie, chacun avec son bouton « Demander un devis ». */
export default function Shop({ kind }: { kind: 'service' | 'product' }) {
  const isService = kind === 'service';
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const cat = params.get('category') ?? '';
  const q = params.get('q') ?? '';
  const { data, loading, error, reload } = useAsync(() => api.get<{ categories: ShopCategory[]; products: Product[] }>(`/shop/products?kind=${kind}`), [kind]);

  const groups = useMemo(() => {
    if (!data) return [];
    const nq = norm(q);
    const list = data.products.filter((p) => !nq || norm(`${p.title} ${p.description ?? ''} ${p.category_name ?? ''}`).includes(nq));
    const cats = data.categories.filter((c) => !cat || c.slug === cat);
    if (!isService) return list.length ? [{ category: { id: 'all', slug: 'all', name: '', count: list.length }, products: list }] : [];
    return groupByCategory(cats, list);
  }, [data, cat, q, isService]);

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    setParams(n, { replace: true });
  };

  return (
    <>
      <h1 className="page-title">{isService ? t('Nos services') : t('Boutique')}</h1>
      <p className="muted">{isService ? t('Choisissez un service et demandez votre devis.') : t('Achetez directement, nous livrons chez vous.')}</p>
      <label className="search search-light">
        <Search size={18} aria-hidden />
        <input value={q} onChange={(e) => set('q', e.target.value)} placeholder={isService ? t('Rechercher un service') : t('Rechercher un produit')} aria-label={isService ? t('Rechercher un service') : t('Rechercher un produit')} maxLength={80} />
      </label>

      {loading && !data && <Spinner />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          {isService && <div className="chips-row" role="group" aria-label={t('Catégories')}>
            <Chip active={!cat} onClick={() => set('category', '')}>
              {t('Tout')}
            </Chip>
            {data.categories.map((c) => (
              <Chip key={c.id} active={cat === c.slug} onClick={() => set('category', c.slug)}>
                {c.name} ({c.count})
              </Chip>
            ))}
          </div>}

          {groups.length === 0 && <EmptyState title={isService ? t('Aucun service trouvé') : t('Aucun produit trouvé')} text={t('Essayez une autre catégorie ou un autre mot.')} />}

          {groups.map(({ category, products }) => (
            <section key={category.id} aria-label={category.name}>
              {category.name && <SectionTitle>{category.name}</SectionTitle>}
              <div className="prod-grid">
                {products.map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
