// Récapitulatif d'une commande, présenté comme ce que reçoit la boutique :
// Client · Retrait en boutique · Articles · Total · Note. Utilisé avant l'envoi (vérification) et après (confirmation).
import { CalendarClock, MapPin, NotebookPen, Package, UserRound } from 'lucide-react';
import { t } from '../texts';
import { displayName, formatPhone, formatPickup, formatPrice } from '../lib/format';
import ArticleImage from './ui/ArticleImage';

// lines : [{ key, name, image, quantity, unitPrice }]
export default function OrderSummary({ user, shop, pickupAt, lines, total, note }) {
  const units = lines.reduce((s, l) => s + l.quantity, 0);
  const address = [shop?.address, shop?.city].filter(Boolean).join(', ');

  return (
    <div className="order-summary">
      <div className="os-grid">
        <section className="os-block">
          <h3><UserRound size={16} aria-hidden /> {t('summary.client')}</h3>
          <p><strong>{displayName(user)}</strong></p>
          <p className="muted small">{formatPhone(user?.phone)}</p>
        </section>
        <section className="os-block">
          <h3><CalendarClock size={16} aria-hidden /> {t('summary.pickup')}</h3>
          <p><strong>{pickupAt ? formatPickup(pickupAt) : '—'}</strong></p>
          {address && <p className="muted small"><MapPin size={13} aria-hidden /> {address}</p>}
        </section>
      </div>

      <section className="os-block">
        <h3><Package size={16} aria-hidden /> {t('summary.items', { count: units })}</h3>
        <ul className="os-items">
          {lines.map((l) => (
            <li key={l.key}>
              <span className="recap-thumb"><ArticleImage src={l.image} alt="" /></span>
              <span className="os-name">
                <strong>{l.name}</strong>
                <span className="muted small">{l.quantity} × {formatPrice(l.unitPrice)}</span>
              </span>
              <strong className="os-sub">{formatPrice(l.unitPrice * l.quantity)}</strong>
            </li>
          ))}
        </ul>
        <div className="os-total"><span>{t('summary.total')}</span><strong>{formatPrice(total)}</strong></div>
        <p className="muted small">{t('summary.payment')}</p>
      </section>

      {note && (
        <section className="os-block os-note">
          <h3><NotebookPen size={16} aria-hidden /> {t('summary.note')}</h3>
          <p>{note}</p>
        </section>
      )}
    </div>
  );
}
