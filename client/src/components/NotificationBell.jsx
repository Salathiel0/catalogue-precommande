// Cloche de notifications : pastille de non lues, panneau (Toutes / Non lues), ouverture de la page concernée,
// marquer lu, supprimer, son, activation des notifications sur l'appareil, lien vers toutes les notifications.
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, CheckCheck, Settings2, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { playNotificationAlert, setSoundEnabled, soundEnabled } from '../lib/notifySound';
import NotificationItem from './notifications/NotificationItem';
import PushSettings from './notifications/PushSettings';

export default function NotificationBell() {
  const { user } = useAuth();
  const { items, unread, markRead, markAllRead, remove, openNotification } = useNotifications();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [sound, setSound] = useState(soundEnabled);
  const ref = useRef(null);
  const panelId = useId();
  const allPage = user?.role === 'ADMIN' ? '/admin/notifications' : '/notifications';

  // Son des nouvelles notifications : activé par défaut, l'utilisateur peut le couper
  const toggleSound = () => {
    const next = !sound;
    setSoundEnabled(next);
    setSound(next);
    if (next) playNotificationAlert(null); // aperçu du son
  };

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => (e.type === 'keydown' ? e.key === 'Escape' && setOpen(false) : !ref.current?.contains(e.target) && setOpen(false));
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const shown = tab === 'unread' ? items.filter((n) => !n.read) : items;
  const onOpen = (n) => {
    setOpen(false);
    openNotification(n);
  };

  return (
    <div className="bell" ref={ref}>
      <button type="button" className="btn btn-ghost btn-icon bell-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId}
        aria-label={unread > 0 ? t('notif.openUnread', { count: unread }) : t('notif.open')}>
        <motion.span key={unread} style={{ display: 'grid' }} animate={unread > 0 ? { rotate: [0, -14, 12, -8, 5, 0] } : {}} transition={{ duration: 0.6 }}>
          <Bell size={20} aria-hidden />
        </motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key="b" className="cart-badge" initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.15 } }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
              {unread > 99 ? '99+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div id={panelId} role="dialog" aria-label={t('notif.title')} className="bell-panel card" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.16 }}>
            <div className="bell-head">
              <h2>{t('notif.title')}{unread > 0 && <span className="bell-count">{unread}</span>}</h2>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={toggleSound} aria-pressed={sound}
                aria-label={sound ? t('notif.soundOff') : t('notif.soundOn')} title={sound ? t('notif.soundOff') : t('notif.soundOn')}>
                {sound ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
              </button>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={markAllRead} disabled={unread === 0} aria-label={t('notif.markAll')} title={t('notif.markAll')}>
                <CheckCheck size={17} aria-hidden />
              </button>
              <Link to={allPage} className="btn btn-ghost btn-icon btn-sm" onClick={() => setOpen(false)} aria-label={t('notif.settings')} title={t('notif.settings')}>
                <Settings2 size={17} aria-hidden />
              </Link>
            </div>

            <div className="notif-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>{t('notif.tabAll')}</button>
              <button type="button" role="tab" aria-selected={tab === 'unread'} className={tab === 'unread' ? 'active' : ''} onClick={() => setTab('unread')}>
                {t('notif.tabUnread')}{unread > 0 && ` (${unread})`}
              </button>
            </div>

            <PushSettings compact />

            {shown.length === 0 ? (
              <div className="bell-empty"><BellOff size={28} aria-hidden /><p>{tab === 'unread' ? t('notif.emptyUnread') : t('notif.empty')}</p></div>
            ) : (
              <ul className="bell-list">
                {shown.map((n) => (
                  <li key={n.id}><NotificationItem n={n} compact onOpen={onOpen} onRead={markRead} onRemove={remove} /></li>
                ))}
              </ul>
            )}

            <Link to={allPage} className="bell-foot" onClick={() => setOpen(false)}>{t('notif.seeAll')}</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
