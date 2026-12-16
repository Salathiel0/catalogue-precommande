// Cloche de notifications : pastille de non lues, panneau déroulant, marquage lu / tout lu
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, Bell, BellOff, CheckCheck, PackagePlus, RefreshCw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationText, useNotifications } from '../context/NotificationContext';
import { timeAgo } from '../lib/format';
import { playNotificationAlert, setSoundEnabled, soundEnabled } from '../lib/notifySound';

const ICONS = {
  ORDER_CREATED: [PackagePlus, 'info'],
  ORDER_CANCELLED_BY_CLIENT: [Undo2, 'warn'],
  ORDER_STATUS_CHANGED: [RefreshCw, 'success'],
  ORDER_CANCELLED_BY_ADMIN: [Ban, 'danger'],
};

export default function NotificationBell() {
  const { user } = useAuth();
  const { items, unread, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(soundEnabled);

  // Son et voix des nouvelles notifications : activés par défaut, l'utilisateur peut les couper
  const toggleSound = () => {
    const next = !sound;
    setSoundEnabled(next);
    setSound(next);
    if (next) playNotificationAlert(null, t('notif.voiceOn')); // aperçu du son
  };
  const ref = useRef(null);
  const panelId = useId();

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

  const openNotification = (n) => {
    if (!n.read) markRead(n.id);
    setOpen(false);
    navigate(user?.role === 'ADMIN' ? '/admin/orders' : '/my-orders');
  };

  return (
    <div className="bell" ref={ref}>
      <button type="button" className="btn btn-ghost btn-icon bell-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId}
        aria-label={unread > 0 ? t('notif.openUnread', { count: unread }) : t('notif.open')}>
        <Bell size={20} aria-hidden />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key="b" className="cart-badge" initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.15 } }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
              <motion.span key={unread} style={{ display: 'block' }} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                {unread > 99 ? '99+' : unread}
              </motion.span>
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div id={panelId} role="dialog" aria-label={t('notif.title')} className="bell-panel card" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.16 }}>
            <div className="bell-head">
              <h2>{t('notif.title')}</h2>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={toggleSound} aria-pressed={sound}
                aria-label={sound ? t('notif.soundOff') : t('notif.soundOn')} title={sound ? t('notif.soundOff') : t('notif.soundOn')}>
                {sound ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={markAllRead} disabled={unread === 0}>
                <CheckCheck size={16} aria-hidden /> {t('notif.markAll')}
              </button>
            </div>
            {items.length === 0 ? (
              <div className="bell-empty"><BellOff size={28} aria-hidden /><p>{t('notif.empty')}</p></div>
            ) : (
              <ul className="bell-list">
                {items.map((n) => {
                  const [Icon, tone] = ICONS[n.type] || [Bell, 'neutral'];
                  return (
                    <li key={n.id}>
                      <button type="button" className={`bell-item ${n.read ? '' : 'unread'}`} onClick={() => openNotification(n)}>
                        <span className={`bell-icon tone-${tone}`}><Icon size={18} aria-hidden /></span>
                        <span className="bell-text">
                          <span>{notificationText(n)}</span>
                          <small className="muted">{timeAgo(n.createdAt)}</small>
                        </span>
                        {!n.read && <span className="bell-dot" aria-label={t('notif.unread')} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
