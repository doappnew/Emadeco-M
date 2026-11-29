import { Link } from 'react-router-dom';
import { Img } from './ui';
import type { Product } from '../lib/shop';
import type { Category } from '../lib/types';
import { useT } from '../lib/i18n';

interface Group {
  slug: string;
  name: string;
  image: string | null;
  items: Product[];
}

/** Regroupe les produits actifs par catégorie ; les catégories sans produit ne s'affichent pas. */
export function groupByCategory(products: Product[], categories: Category[]): Group[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const groups = new Map<string, Group>();
  for (const p of products) {
    const slug = p.category_slug ?? 'autres';
    let g = groups.get(slug);
    if (!g) {
      g = { slug, name: p.category_name ?? 'Autres', image: bySlug.get(slug)?.image_url ?? p.image_url, items: [] };
      groups.set(slug, g);
    }
    g.items.push(p);
  }
  return [...groups.values()];
}

const goTo = (slug: string) => document.getElementById(`cat-${slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Grille de catégories (2 colonnes) : chaque case descend à la section de la catégorie. */
export function CategoryJump({ groups }: { groups: Group[] }) {
  return (
    <div className="cat-grid">
      {groups.map((g) => (
        <button key={g.slug} type="button" className="cat-card cat-jump" onClick={() => goTo(g.slug)}>
          <Img src={g.image} alt="" />
          <span>{g.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Une section par catégorie : titre à barre dorée, puis cartes verticales (photo, nom, description, prix, bouton). */
export function ServiceSections({ groups }: { groups: Group[] }) {
  const { t } = useT();
  return (
    <>
      {groups.map((g) => (
        <section key={g.slug} id={`cat-${g.slug}`} className="svc-section">
          <h2 className="svc-title">{g.name}</h2>
          <div className="stack">
            {g.items.map((p) => (
              <article key={p.id} className="svc-card">
                <Img src={p.image_url} alt={p.title} className="svc-img" />
                <strong>{p.title}</strong>
                {p.description && <p className="svc-desc">{p.description}</p>}
                <div className="svc-foot">
                  <span className="svc-price">
                    <small>{t('À partir de')}</small>
                    <b>π {p.price_pi.toLocaleString('fr-FR', { maximumFractionDigits: 4 })}</b>
                  </span>
                  <div className="svc-actions">
                    <Link to={`/prestations/nouvelle?service=${p.id}`} className="btn btn-sm">
                      {t('Demander un devis')}
                    </Link>
                    <Link to={`/boutique/${p.id}`} className="btn btn-primary btn-sm">
                      {t('Commander')}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
