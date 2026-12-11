// Mise en page commune connexion / inscription : panneau de marque + formulaire
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { t } from '../texts';
import { ArrowLeft, Clock, MessageCircle, Store } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import BrandMark from '../components/ui/BrandMark';
import ThemeToggle from '../components/ui/ThemeToggle';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function AuthShell({ title, subtitle, children, footer }) {
  const { shop } = useShop();
  const points = [
    { icon: Store, text: t('auth.point1') },
    { icon: MessageCircle, text: t('auth.point2') },
    { icon: Clock, text: t('auth.point3') },
  ];
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Link to="/" className="back-link"><ArrowLeft size={18} /> {t('common.backHome')}</Link>
        <div>
          <h2>{shop?.name || t('common.defaultShopName')}</h2>
          <p>{shop?.description || t('landing.defaultLead')}</p>
          <ul>
            {points.map(({ icon: Icon, text }, i) => (
              <motion.li key={text} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.12 }}>
                <Icon size={20} aria-hidden /> {text}
              </motion.li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-top">
          <div className="auth-mobile-brand"><BrandMark /></div>
          <span className="spacer" />
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <motion.div className="auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          <p className="auth-footer">{footer}</p>
        </motion.div>
      </main>
    </div>
  );
}
