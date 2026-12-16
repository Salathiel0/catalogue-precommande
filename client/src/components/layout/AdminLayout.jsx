// Espace admin : sidebar animée (réduite sur tablette, tiroir sur mobile), barre du haut (langue, thème, notifications)
// et pastille des commandes en attente
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, ChevronsLeft, ClipboardList, ExternalLink, LayoutDashboard, LogOut, Menu, Package, Store, Tags, Users, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import useMediaQuery from '../../hooks/useMediaQuery';
import BrandMark from '../ui/BrandMark';
import ThemeToggle from '../ui/ThemeToggle';
import LanguageSwitcher from '../LanguageSwitcher';
import NotificationBell from '../NotificationBell';
import PageShell from './PageShell';

const NAV = [
  { to: '/admin/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/admin/articles', label: 'nav.articles', icon: Package },
  { to: '/admin/categories', label: 'nav.categories', icon: Tags },
  { to: '/admin/orders', label: 'nav.orders', icon: ClipboardList, badge: true },
  { to: '/admin/clients', label: 'nav.clients', icon: Users },
  { to: '/admin/notifications', label: 'nav.notifications', icon: Bell },
  { to: '/admin/shop', label: 'nav.shop', icon: Store },
];

export default function AdminLayout() {
  const { logout } = useAuth();
  const { tick } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  // Mêmes paliers que styles/responsive.css : téléphone ≤ 767 px (tiroir), tablette 768 – 1099 px (icônes), PC (menu complet)
  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1099px)');
  const [userCollapsed, setUserCollapsed] = useState(null); // null = automatique (réduite sur tablette)
  const [drawer, setDrawer] = useState(false);
  const [pending, setPending] = useState(0);

  const collapsed = userCollapsed ?? isTablet;

  const refreshPending = useCallback(() => {
    api.get('/api/orders/pending-count').then((r) => setPending(r.count)).catch(() => {});
  }, []);

  // Pastille « nouvelles commandes » : rafraîchie toutes les 30 s et dès qu'une notification arrive
  useEffect(() => {
    refreshPending();
    const timer = setInterval(refreshPending, 30000);
    return () => clearInterval(timer);
  }, [refreshPending]);
  useEffect(() => {
    if (tick) refreshPending();
  }, [tick, refreshPending]);

  useEffect(() => {
    setDrawer(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    toast.success(t('nav.loggedOut'));
    navigate('/login', { replace: true });
  };

  const showLabels = isMobile || !collapsed;

  return (
    <div className="admin-app">
      <AnimatePresence>
        {isMobile && drawer && (
          <motion.div className="admin-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
        )}
      </AnimatePresence>

      <motion.aside
        className="admin-side"
        aria-label={t('nav.adminMenu')}
        initial={false}
        animate={isMobile ? { x: drawer ? 0 : '-105%', width: 270 } : { x: 0, width: collapsed ? 84 : 264 }}
        transition={{ type: 'spring', stiffness: 360, damping: 38 }}
      >
        <div className="side-top">
          <BrandMark to="/admin/dashboard" />
          {isMobile && <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setDrawer(false)} aria-label={t('nav.closeMenu')} type="button"><X size={18} /></button>}
        </div>

        <nav className="side-nav">
          {NAV.map(({ to, label, icon: Icon, badge }) => (
            <NavLink key={to} to={to} title={t(label)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
              <span className="side-icon">
                <Icon size={20} aria-hidden />
                {badge && pending > 0 && !showLabels && <span className="dot-badge" aria-hidden />}
              </span>
              {showLabels && <span className="side-label">{t(label)}</span>}
              <AnimatePresence>
                {badge && pending > 0 && showLabels && (
                  <motion.span className="pending-badge" key="pending" initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.15 } }} transition={{ type: 'spring', stiffness: 500, damping: 16 }} aria-label={t('orders.pendingAria', { count: pending })}>
                    <motion.span key={pending} style={{ display: 'block' }} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                      {pending}
                    </motion.span>
                  </motion.span>
                )}
              </AnimatePresence>
            </NavLink>
          ))}
        </nav>

        <div className="side-bottom">
          <Link to="/" className="side-link" title={t('nav.viewSite')} target="_blank" rel="noreferrer">
            <span className="side-icon"><ExternalLink size={20} aria-hidden /></span>
            {showLabels && <span className="side-label">{t('nav.viewSite')}</span>}
          </Link>
          <button className="side-link" onClick={handleLogout} title={t('nav.logout')} type="button">
            <span className="side-icon"><LogOut size={20} aria-hidden /></span>
            {showLabels && <span className="side-label">{t('nav.logout')}</span>}
          </button>
          {!isMobile && (
            <button className="side-link" onClick={() => setUserCollapsed(!collapsed)} aria-label={collapsed ? t('nav.expand') : t('nav.collapse')} title={collapsed ? t('nav.expand') : t('nav.collapse')} type="button">
              <span className="side-icon"><motion.span animate={{ rotate: collapsed ? 180 : 0 }} style={{ display: 'grid' }}><ChevronsLeft size={20} /></motion.span></span>
              {showLabels && <span className="side-label">{t('nav.collapse')}</span>}
            </button>
          )}
        </div>
      </motion.aside>

      <div className="admin-body">
        <header className="admin-topbar glass">
          <button className="btn btn-ghost btn-icon menu-btn" onClick={() => setDrawer(true)} aria-label={t('nav.openMenu')} type="button"><Menu size={20} /></button>
          <span className="topbar-brand"><BrandMark to="/admin/dashboard" /></span>
          <span className="spacer" />
          {pending > 0 && <Link to="/admin/orders" className="badge badge-warn pending-chip">{t('orders.pendingChip', { count: pending })}</Link>}
          <LanguageSwitcher />
          <ThemeToggle />
          <NotificationBell />
        </header>
        <main className="admin-main">
          <PageShell context={{ refreshPending }} />
        </main>
      </div>
    </div>
  );
}
