import { useState } from 'react';
import { Award, Handshake, KeyRound, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CategoryCard, ProviderCard } from '../components/cards';
import { PortfolioGrid } from '../components/cards';
import HeroCarousel from '../components/HeroCarousel';
import { ErrorState, SectionTitle, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/hooks';
import { type Product } from '../lib/shop';
import type { Category, PortfolioItem, ProviderCardData } from '../lib/types';
import { CategoryJump, groupByCategory, ServiceSections } from '../components/ServiceSections';
import { useT } from '../lib/i18n';

interface HomeData {
  categories: Category[];
  featured: PortfolioItem[];
  providers: ProviderCardData[];
}

const VALUES = [
  { icon: Award, title: 'Excellence', text: 'Des réalisations soignées.' },
  { icon: Handshake, title: 'Professionnalisme', text: 'Des échanges sérieux et fiables.' },
  { icon: Sparkles, title: 'Innovation', text: 'Des idées créatives.' },
  { icon: ShieldCheck, title: 'Respect', text: 'Des délais et des engagements tenus.' },
];

export default function Home() {
  const { t } = useT();
  const { ready, user, config, loginWithPi } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async () => {
    setBusy(true);
    setError(null);
    try {
      await loginWithPi();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <HeroCarousel>
        <h1>{t('Vos événements, notre passion')}</h1>
        <p>{t('Des ambiances qui marquent les esprits et subliment vos moments.')}</p>
        {!ready ? null : user ? (
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              nav(`/services${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
            }}
          >
            <Search size={18} aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Quel service ?')} aria-label={t('Rechercher un service')} maxLength={80} />
            <button className="btn btn-gold btn-sm" type="submit">
              {t('Chercher')}
            </button>
          </form>
        ) : (
          <div className="hero-login">
            <button className="btn btn-gold btn-block btn-lg" disabled={busy} onClick={login}>
              <KeyRound size={20} aria-hidden /> {busy ? t('Connexion en cours…') : t('Se connecter avec Pi')}
            </button>
            <p className="hero-hint">{t('Connexion obligatoire pour accéder à la boutique et à toutes les sections.')}</p>
            {error && (
              <p className="notice notice-error" role="alert">
                {error}
              </p>
            )}
            {config?.demo_mode && (
              <Link to="/connexion" className="link-btn hero-demo">
                Mode démonstration
              </Link>
            )}
          </div>
        )}
      </HeroCarousel>

      {!ready && <Spinner />}
      {ready && user && <HomeContent />}

      <SectionTitle>{t('Nos engagements')}</SectionTitle>
      <ul className="values">
        {VALUES.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon size={22} aria-hidden />
            <strong>{t(title)}</strong>
            <span>{t(text)}</span>
          </li>
        ))}
      </ul>
      <p className="legal-link">
        <Link to="/confidentialite">{t('Politique de confidentialité')}</Link> · <Link to="/conditions">{t('Conditions d’utilisation')}</Link>
      </p>
    </>
  );
}

/** Contenu réservé aux pionniers connectés. */
function HomeContent() {
  const { t } = useT();
  const home = useAsync(() => api.get<HomeData>('/home'), []);
  const shop = useAsync(() => api.get<{ products: Product[] }>('/shop/products?kind=service'), []);
  const { data, loading, error, reload } = home;

  return (
    <>
      {(loading || shop.loading) && !data && <Spinner />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && shop.data && shop.data.products.length > 0 && (
        <>
          <SectionTitle action={<Link to="/services">{t('Tous les services')}</Link>}>{t('Nos catégories')}</SectionTitle>
          <CategoryJump groups={groupByCategory(shop.data.products, data.categories)} />
          <ServiceSections groups={groupByCategory(shop.data.products, data.categories)} />
        </>
      )}

      {data && (
        <>
          {data.featured.length > 0 && (
            <>
              <SectionTitle action={<Link to="/explorer?tab=works">{t('Tout voir')}</Link>}>{t('Réalisations à la une')}</SectionTitle>
              <PortfolioGrid items={data.featured.slice(0, 6)} showProvider />
            </>
          )}

          {data.providers.length > 0 && (
            <>
              <SectionTitle action={<Link to="/explorer">{t('Tous les prestataires')}</Link>}>{t('Prestataires recommandés')}</SectionTitle>
              <div className="stack">
                {data.providers.slice(0, 4).map((p) => (
                  <ProviderCard key={p.id} p={p} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
