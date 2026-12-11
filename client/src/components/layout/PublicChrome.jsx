// En-tête et pied de page des pages publiques (accueil, à propos), et mise en page des visiteurs non connectés
import { Link, NavLink } from 'react-router-dom';
import { t } from '../../texts';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShop } from '../../context/ShopContext';
import { homeFor } from './RouteGuards';
import { LinkButton } from '../ui/Button';
import BrandMark from '../ui/BrandMark';
import ThemeToggle from '../ui/ThemeToggle';
import LanguageSwitcher from '../LanguageSwitcher';
import PageShell from './PageShell';

export function PublicHeader({ landing = false }) {
  const { user } = useAuth();
  return (
    <header className="public-header glass">
      <div className="container public-header-inner">
        <BrandMark />
        <nav className="public-nav" aria-label={t('nav.sections')}>
          {landing ? (
            <>
              <a href="#how">{t('landing.navHow')}</a>
              <a href="#featured">{t('landing.navArticles')}</a>
              <a href="#boutique">{t('landing.navContact')}</a>
            </>
          ) : (
            <Link to="/">{t('nav.home')}</Link>
          )}
          <NavLink to="/about" className={({ isActive }) => (isActive ? 'active' : '')}>{t('nav.about')}</NavLink>
        </nav>
        <span className="spacer" />
        <LanguageSwitcher />
        <ThemeToggle />
        {user ? (
          <LinkButton to={homeFor(user)} variant="primary" size="sm" icon={ArrowRight}>{t('nav.access')}</LinkButton>
        ) : (
          <>
            <LinkButton to="/login" variant="ghost" size="sm" className="hide-sm">{t('auth.loginCta')}</LinkButton>
            <LinkButton to="/register" variant="primary" size="sm">{t('auth.registerCta')}</LinkButton>
          </>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { shop } = useShop();
  return (
    <footer className="public-footer">
      <div className="container footer-inner">
        <BrandMark />
        <p className="muted">{[shop?.address, shop?.city].filter(Boolean).join(', ')}</p>
        <p className="muted">
          <Link to="/about">{t('nav.about')}</Link> · © {new Date().getFullYear()} {shop?.name || t('common.defaultShopName')}
        </p>
      </div>
    </footer>
  );
}

// Visiteur non connecté : en-tête public + page + pied de page
export default function PublicLayout() {
  return (
    <div className="landing">
      <PublicHeader />
      <PageShell className="public-page" />
      <PublicFooter />
    </div>
  );
}
