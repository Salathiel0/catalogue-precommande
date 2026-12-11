// Espace client : header (logo, nom du client, langue, notifications, panier avec badge, déconnexion) + navigation mobile en bas
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, LayoutGrid, LogOut, Receipt, ShoppingCart, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { displayName } from '../../lib/format';
import BrandMark from '../ui/BrandMark';
import ThemeToggle from '../ui/ThemeToggle';
import LanguageSwitcher from '../LanguageSwitcher';
import NotificationBell from '../NotificationBell';
import PageShell from './PageShell';

const NAV = [
  { to: '/catalog', label: 'nav.catalog', short: 'nav.catalog', icon: LayoutGrid },
  { to: '/my-orders', label: 'nav.myOrders', short: 'nav.ordersShort', icon: Receipt },
  { to: '/about', label: 'nav.about', short: 'nav.about', icon: Info },
  { to: '/profile', label: 'nav.account', short: 'nav.accountShort', icon: UserRound },
];

export default function ClientLayout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success(t('common.seeYou'));
    navigate('/', { replace: true });
  };

  return (
    <div className="client-app">
      <header className="client-header glass">
        <div className="container client-header-inner">
          <BrandMark to="/catalog" />
          <nav className="client-nav" aria-label={t('nav.main')}>
            {NAV.map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {t(label)}
              </NavLink>
            ))}
          </nav>
          <span className="spacer" />
          <Link to="/profile" className="who" title={t('nav.account')}>
            <UserRound size={16} aria-hidden /> <span>{displayName(user)}</span>
          </Link>
          <LanguageSwitcher />
          <ThemeToggle />
          <NotificationBell />
          <Link to="/cart" className="btn btn-ghost btn-icon cart-btn" aria-label={t('cart.openCart', { count })}>
            <ShoppingCart size={20} />
            <AnimatePresence>
              {count > 0 && (
                <motion.span key="badge" className="cart-badge" initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.15 } }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
                  {/* le chiffre « rebondit » à chaque changement, sans créer une deuxième pastille */}
                  <motion.span key={count} style={{ display: 'block' }} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                    {count}
                  </motion.span>
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
          <button className="btn btn-ghost btn-icon logout-btn" onClick={handleLogout} aria-label={t('nav.logout')} title={t('nav.logout')} type="button">
            <LogOut size={19} />
          </button>
        </div>
      </header>

      <main className="client-main container">
        <PageShell />
      </main>

      <nav className="bottom-nav glass" aria-label={t('nav.mobile')}>
        {NAV.map(({ to, short, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}>
            <Icon size={21} aria-hidden />
            <span>{t(short)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
