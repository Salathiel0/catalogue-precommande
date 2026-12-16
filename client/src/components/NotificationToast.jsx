// Bandeau affiché à l'arrivée d'une notification (site ouvert) : titre, détail, bouton « Voir »
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { t } from '../texts';
import { notifMeta } from './notifications/meta';

export default function NotificationToast({ toastObj, n, onOpen }) {
  const [Icon, tone] = notifMeta(n);
  return (
    <div className={`notif-toast card ${toastObj.visible ? 'in' : 'out'}`} role="status" aria-live="polite">
      <span className={`bell-icon tone-${tone}`}><Icon size={18} aria-hidden /></span>
      <span className="notif-text">
        <strong className="notif-title">{n.title}</strong>
        {n.body && <span className="notif-body clamp-2">{n.body}</span>}
      </span>
      <span className="notif-toast-actions">
        {n.url && <button type="button" className="btn btn-primary btn-sm" onClick={onOpen}>{t('notif.view')}</button>}
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => toast.dismiss(toastObj.id)} aria-label={t('common.close')}><X size={16} aria-hidden /></button>
      </span>
    </div>
  );
}
