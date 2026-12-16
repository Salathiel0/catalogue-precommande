// Une notification : icône, titre, détail, date ; clic = ouvrir la page concernée ; actions lire / supprimer
import { Check, Trash2 } from 'lucide-react';
import { t } from '../../texts';
import { formatDateTime, timeAgo } from '../../lib/format';
import { notifMeta } from './meta';

export default function NotificationItem({ n, onOpen, onRead, onRemove, compact = false }) {
  const [Icon, tone] = notifMeta(n);
  return (
    <div className={`notif-item ${n.read ? '' : 'unread'} ${compact ? 'compact' : ''}`}>
      <button type="button" className="notif-main" onClick={() => onOpen(n)}>
        <span className={`bell-icon tone-${tone}`}><Icon size={18} aria-hidden /></span>
        <span className="notif-text">
          <strong className="notif-title">{n.title}</strong>
          {n.body && <span className={`notif-body ${compact ? 'clamp-2' : ''}`}>{n.body}</span>}
          <time className="muted small" dateTime={n.createdAt} title={formatDateTime(n.createdAt)}>{timeAgo(n.createdAt)}</time>
        </span>
        {!n.read && <span className="bell-dot" aria-label={t('notif.unread')} />}
      </button>
      <span className="notif-actions">
        {!n.read && onRead && (
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => onRead(n.id)} aria-label={t('notif.markRead')} title={t('notif.markRead')}><Check size={16} aria-hidden /></button>
        )}
        {onRemove && (
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => onRemove(n.id)} aria-label={t('notif.remove')} title={t('notif.remove')}><Trash2 size={16} aria-hidden /></button>
        )}
      </span>
    </div>
  );
}
