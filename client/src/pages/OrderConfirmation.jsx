// Confirmation animée après l'envoi de la commande
import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { t } from '../texts';
import { motion } from 'framer-motion';
import { ArrowLeft, CalendarClock, ImageUp, MessageCircle, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { formatDateTime, formatPickup, formatPrice } from '../lib/format';
import { canShareFiles, sharePhotos } from '../lib/share';
import ArticleImage from '../components/ui/ArticleImage';
import { StatusBadge } from '../components/ui/Badge';
import Button, { LinkButton } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';

function AnimatedCheck() {
  return (
    <motion.svg viewBox="0 0 120 120" className="check-art" aria-hidden initial="hidden" animate="show">
      <motion.circle cx="60" cy="60" r="52" fill="var(--success-soft)" variants={{ hidden: { scale: 0 }, show: { scale: 1 } }} transition={{ type: 'spring', stiffness: 220, damping: 16 }} />
      <motion.circle cx="60" cy="60" r="52" fill="none" stroke="var(--success)" strokeWidth="5" variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1 } }} transition={{ duration: 0.7, delay: 0.1 }} />
      <motion.path d="M38 62l15 15 30-33" fill="none" stroke="var(--success)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1 } }} transition={{ duration: 0.5, delay: 0.55 }} />
    </motion.svg>
  );
}

export default function OrderConfirmation() {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);
  const [wa, setWa] = useState(() => {
    if (location.state?.whatsappUrl !== undefined) return { whatsappUrl: location.state.whatsappUrl, whatsappMessage: location.state.whatsappMessage };
    try {
      return JSON.parse(sessionStorage.getItem(`catalogue_wa_${id}`)) || null;
    } catch {
      return null;
    }
  });
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Après un rechargement de la page, on retrouve la commande et son message WhatsApp depuis le serveur
  useEffect(() => {
    if (!order) api.get(`/api/orders/${id}`).then(setOrder).catch(() => setFailed(true));
  }, [id, order]);
  useEffect(() => {
    if (!wa) api.get(`/api/orders/${id}/whatsapp`).then(setWa).catch(() => setWa({ whatsappUrl: null }));
  }, [id, wa]);

  if (failed) {
    return (
      <div className="page">
        <EmptyState title={t('confirm.notFoundTitle')} text={t('confirm.notFoundText')}>
          <LinkButton to="/catalog" icon={ArrowLeft}>{t('article.backToCatalog')}</LinkButton>
        </EmptyState>
      </div>
    );
  }
  if (!order) return <div className="page confirm"><Skeleton h={300} r={26} /></div>;

  const whatsappUrl = wa?.whatsappUrl;
  const hasPhotos = order.items.some((it) => it.article.image && !it.article.image.startsWith('data:'));

  const shareWithPhotos = async () => {
    setSharing(true);
    const result = await sharePhotos({ items: order.items, text: wa?.whatsappMessage || '', title: t('confirm.shareTitle', { id: order.id }) });
    setSharing(false);
    if (result === 'unsupported') toast.error(t('confirm.shareUnsupported'));
  };

  return (
    <div className="page confirm">
      <motion.div className="card confirm-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <AnimatedCheck />
        <motion.h1 className="confirm-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
          {t('confirm.title')}
        </motion.h1>
        <motion.p className="muted confirm-text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.95 }}>
          {t('confirm.text')}
        </motion.p>
        <p className="chip" role="status" style={{ justifySelf: 'center' }}>⏳ {t('confirm.waiting')}</p>

        <motion.div className="recap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05 }}>
          <div className="recap-head">
            <div>
              <strong>{t('orders.orderNumber', { id: order.id })}</strong>
              <span className="muted small">{formatDateTime(order.createdAt)}</span>
            </div>
            <StatusBadge status={order.status} />
          </div>
          {order.pickupAt && (
            <p className="recap-pickup"><CalendarClock size={18} aria-hidden /> <span><strong>{t('cart.pickup')}</strong> {formatPickup(order.pickupAt)}</span></p>
          )}
          <ul className="recap-items">
            {order.items.map((it) => (
              <li key={it.id}>
                <span className="recap-thumb"><ArticleImage src={it.article.image} alt="" /></span>
                <span className="recap-name">{it.article?.name}<span className="muted small"> × {it.quantity}</span></span>
                <span>{formatPrice(it.unitPrice * it.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="sum-row total"><span>{t('cart.total')}</span><strong>{formatPrice(order.total)}</strong></div>
        </motion.div>

        <div className="confirm-actions">
          {whatsappUrl && (
            <a className="btn btn-whatsapp btn-lg" href={whatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={20} aria-hidden /> {t('confirm.openWhatsapp')}
            </a>
          )}
          {canShareFiles() && hasPhotos && (
            <Button variant="ghost" size="lg" icon={ImageUp} loading={sharing} onClick={shareWithPhotos}>{t('confirm.shareWithPhotos')}</Button>
          )}
          <LinkButton to="/catalog" variant="primary" size="lg" icon={ArrowLeft}>{t('article.backToCatalog')}</LinkButton>
          <LinkButton to="/my-orders" variant="ghost" size="lg" icon={Receipt}>{t('nav.myOrders')}</LinkButton>
        </div>
        {whatsappUrl && <p className="muted small">{t('confirm.whatsappHint')}</p>}
        {whatsappUrl && canShareFiles() && hasPhotos && <p className="muted small">{t('confirm.shareHint')}</p>}
        {wa && !whatsappUrl && <p className="muted small">{t('confirm.noWhatsapp')}</p>}
      </motion.div>
    </div>
  );
}
