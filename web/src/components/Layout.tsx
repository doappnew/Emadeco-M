import { Bell, Compass, Home, Package, Store, User } from 'lucide-react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useT } from '../lib/i18n';

const TABS = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/boutique', label: 'Services', icon: Store },
  { to: '/explorer', label: 'Prestataires', icon: Compass },
  { to: '/commandes', label: 'Commandes', icon: Package },
  { to: '/profil', label: 'Profil', icon: User },
];

export function Logo({ small }: { small?: boolean }) {
  return <img src="/img/logo.webp" alt="EMADECO Événements" className={`logo-img ${small ? 'logo-img-sm' : ''}`} width={small ? 100 : 220} height={small ? 62 : 137} />;
}

/** Coque de l'application : en-tête, contenu, navigation mobile à cinq onglets. */
export default function Layout() {
  const { t } = useT();
  const { ready, user, unread, config } = useAuth();
  const { pathname } = useLocation();
  // Pas de navigation tant que le pionnier n'est pas connecté : la connexion vient d'abord.
  const hideNav = !ready || !user || pathname.startsWith('/demande/nouvelle') || pathname.startsWith('/admin') || pathname.endsWith('/commande');

  return (
    <div className={`shell ${hideNav ? 'shell-nonav' : ''}`}>
      {config?.demo_mode && (
        <div className="demo-banner" role="note">
          MODE DÉMONSTRATION — données fictives, aucune connexion Pi réelle
        </div>
      )}
      <header className="topbar">
        <Link to="/" aria-label={t('Accueil EMADECO')}>
          <Logo small />
        </Link>
        {user && (
          <Link to="/profil" className="user-pill" aria-label={t('Profil')}>
            <span aria-hidden>π</span> {user.pi_username}
          </Link>
        )}
        {user && (
          <Link to="/notifications" className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} non lues` : ''}`}>
            <Bell size={22} />
            {unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
          </Link>
        )}
      </header>
      <main className="page">
        <Outlet />
      </main>
      {!hideNav && (
        <nav className="tabbar" aria-label={t('Navigation principale')}>
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab ${isActive ? 'tab-active' : ''}`}>
              <Icon size={22} aria-hidden />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
