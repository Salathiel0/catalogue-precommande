// Toutes les notifications (client et admin) : réglages de l'appareil et du son, filtre Toutes / Non lues,
// regroupement par jour, chargement des plus anciennes, marquer lu, supprimer, vider les notifications lues.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCheck, Trash2, Volume2, VolumeX } from 'lucide-react';
import toast from 'react-hot-toast';
import { t } from '../texts';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { useNotifications } from '../context/NotificationContext';
import { playNotificationAlert, setSoundEnabled, soundEnabled } from '../lib/notifySound';
import NotificationItem from '../components/notifications/NotificationItem';
import PushSettings from '../components/notifications/PushSettings';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';

const PAGE = 20;

// « Aujourd'hui », « Hier » ou la date
function dayLabel(date) {
  const d = new Date(date);
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(new Date()) - start(d)) / 86400000);
  if (diff === 0) return t('notif.today');
  if (diff === 1) return t('notif.yesterday');
  return formatDate(d);
}

export default function Notifications() {
  const { unread, tick, markRead, markAllRead, remove, clearRead, openNotification } = useNotifications();
  const [tab, setTab] = useState('all');
  const [list, setList] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sound, setSound] = useState(soundEnabled);
  const request = useRef(0);

  // Première page (rechargée à chaque nouvelle notification ou changement de filtre)
  const loadFirst = useCallback(async () => {
    const id = ++request.current;
    try {
      const r = await api.get('/api/notifications', { limit: PAGE, ...(tab === 'unread' ? { unread: 'true' } : {}) });
      if (id !== request.current) return;
      setList(r.items);
      setHasMore(r.hasMore);
    } catch {
      if (id === request.current) setList((l) => l || []);
    }
  }, [tab]);

  useEffect(() => {
    loadFirst();
  }, [loadFirst, tick]);

  const loadMore = async () => {
    if (!list?.length) return;
    setLoadingMore(true);
    try {
      const r = await api.get('/api/notifications', { limit: PAGE, before: list[list.length - 1].id, ...(tab === 'unread' ? { unread: 'true' } : {}) });
      setList((l) => [...l, ...r.items.filter((n) => !l.some((x) => x.id === n.id))]);
      setHasMore(r.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const onRead = (id) => {
    setList((l) => (tab === 'unread' ? l.filter((n) => n.id !== id) : l.map((n) => (n.id === id ? { ...n, read: true } : n))));
    markRead(id);
  };
  const onRemove = (id) => {
    setList((l) => l.filter((n) => n.id !== id));
    remove(id);
  };
  const onAllRead = async () => {
    setList((l) => (tab === 'unread' ? [] : l.map((n) => ({ ...n, read: true }))));
    await markAllRead();
  };
  const onClearRead = async () => {
    try {
      const count = await clearRead();
      setList((l) => l.filter((n) => !n.read));
      toast.success(t('notif.cleared', { count }));
    } catch {
      toast.error(t('push.failed'));
    }
  };
  const toggleSound = () => {
    const next = !sound;
    setSoundEnabled(next);
    setSound(next);
    if (next) playNotificationAlert(null);
  };

  // Regroupement par jour
  const groups = [];
  for (const n of list || []) {
    const label = dayLabel(n.createdAt);
    if (groups[groups.length - 1]?.label !== label) groups.push({ label, items: [] });
    groups[groups.length - 1].items.push(n);
  }

  return (
    <div className="page notif-page">
      <div className="page-head">
        <h1 className="page-title">{t('notif.title')}</h1>
        <p className="muted">{unread > 0 ? t('notif.unreadCount', { count: unread }) : t('notif.allRead')}</p>
      </div>

      <section className="card notif-settings" aria-label={t('notif.settings')}>
        <h2>{t('notif.settings')}</h2>
        <PushSettings />
        <div className="push-settings">
          <span className="bell-icon tone-neutral">{sound ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}</span>
          <div className="push-settings-text">
            <strong>{t('notif.soundTitle')}</strong>
            <span className="muted small">{t('notif.soundText')}</span>
          </div>
          <div className="push-settings-actions">
            <button type="button" role="switch" aria-checked={sound} className={`switch ${sound ? 'on' : ''}`} onClick={toggleSound} aria-label={t('notif.soundTitle')}><span /></button>
          </div>
        </div>
      </section>

      <div className="notif-toolbar">
        <div className="notif-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>{t('notif.tabAll')}</button>
          <button type="button" role="tab" aria-selected={tab === 'unread'} className={tab === 'unread' ? 'active' : ''} onClick={() => setTab('unread')}>
            {t('notif.tabUnread')}{unread > 0 && ` (${unread})`}
          </button>
        </div>
        <div className="row" style={{ gap: '0.4rem' }}>
          <Button variant="ghost" size="sm" icon={CheckCheck} onClick={onAllRead} disabled={unread === 0}>{t('notif.markAll')}</Button>
          {tab === 'all' && <Button variant="ghost" size="sm" icon={Trash2} onClick={onClearRead} disabled={!list?.some((n) => n.read)}>{t('notif.clearRead')}</Button>}
        </div>
      </div>

      {list === null ? (
        <div className="card notif-list"><Skeleton h={64} r={12} /><Skeleton h={64} r={12} /><Skeleton h={64} r={12} /></div>
      ) : list.length === 0 ? (
        <EmptyState title={tab === 'unread' ? t('notif.emptyUnread') : t('notif.empty')} text={t('notif.emptyText')} />
      ) : (
        <div className="notif-groups">
          {groups.map((g) => (
            <section key={g.label} className="notif-group">
              <h2 className="notif-day">{g.label}</h2>
              <ul className="card notif-list">
                {g.items.map((n) => (
                  <li key={n.id}><NotificationItem n={n} onOpen={openNotification} onRead={onRead} onRemove={onRemove} /></li>
                ))}
              </ul>
            </section>
          ))}
          {hasMore && <Button variant="ghost" block loading={loadingMore} onClick={loadMore}>{t('notif.loadMore')}</Button>}
        </div>
      )}
    </div>
  );
}
