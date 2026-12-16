// Historique des commandes du client : statut en direct, date de retrait, annulation (« en attente » ou « confirmée » seulement)
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, CalendarClock, ChevronDown, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { errorText } from '../lib/errors';
import { CLIENT_CANCELLABLE, formatDateTime, formatPickup, formatPrice } from '../lib/format';
import { useNotifications } from '../context/NotificationContext';
import ArticleImage from '../components/ui/ArticleImage';
import { StatusBadge } from '../components/ui/Badge';
import Button, { LinkButton } from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';

function OrderCard({ order, index, onCancel, focused }) {
  const [open, setOpen] = useState(focused);
  const ref = useRef(null);
  // Ouverte depuis une notification : la commande est dépliée, mise en évidence et affichée à l'écran
  useEffect(() => {
    if (!focused) return;
    setOpen(true);
    const timer = setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    return () => clearTimeout(timer);
  }, [focused]);
  const units = order.items.reduce((s, i) => s + i.quantity, 0);
  const cancellable = CLIENT_CANCELLABLE.includes(order.status);

  return (
    <motion.li ref={ref} className={`card order-card${focused ? ' is-focused' : ''}`} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.05, layout: { duration: 0.25 } }}>
      <button className="order-head" onClick={() => setOpen((o) => !o)} aria-expanded={open} type="button">
        <div className="order-meta">
          <strong>{t('orders.orderNumber', { id: order.id })}</strong>
          <span className="muted small">{formatDateTime(order.createdAt)} · {t('orders.units', { count: units })}</span>
          {order.pickupAt && <span className="small order-pickup"><CalendarClock size={14} aria-hidden /> {formatPickup(order.pickupAt)}</span>}
        </div>
        <StatusBadge status={order.status} />
        <strong className="order-total">{formatPrice(order.total)}</strong>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="chev"><ChevronDown size={20} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} style={{ overflow: 'hidden' }}>
            <ul className="recap-items order-items">
              {order.items.map((it) => (
                <li key={it.id}>
                  <span className="recap-thumb"><ArticleImage src={it.article.image} alt="" /></span>
                  <span className="recap-name">{it.article?.name}<span className="muted small"> {t('orders.lineDetail', { count: it.quantity, price: formatPrice(it.unitPrice) })}</span></span>
                  <span>{formatPrice(it.unitPrice * it.quantity)}</span>
                </li>
              ))}
            </ul>
            {order.note && <p className="small order-note"><strong>{t('summary.note')} :</strong> {order.note}</p>}
            <div className="order-actions">
              {cancellable ? (
                <Button variant="danger" size="sm" icon={Ban} onClick={() => onCancel(order)}>{t('orders.cancel')}</Button>
              ) : (
                order.status !== 'ANNULEE' && <span className="muted small">{t('orders.cannotCancel')}</span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export default function MyOrders() {
  const { tick } = useNotifications();
  const [params] = useSearchParams();
  const focusId = Number(params.get('order')) || null;
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('loading');
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    try {
      setOrders(await api.get('/api/orders/my'));
      setStatus('ready');
    } catch {
      if (!silent) setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 30000);
    return () => clearInterval(timer);
  }, [load]);

  // Notification reçue (ex. l'admin a changé le statut) : l'écran se met à jour tout de suite
  useEffect(() => {
    if (tick) load(true);
  }, [tick, load]);

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      const updated = await api.patch(`/api/orders/${toCancel.id}/cancel`);
      setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(t('orders.cancelled', { id: updated.id }));
    } catch (err) {
      toast.error(errorText(err), { duration: 6000 });
      load(true); // le statut a peut-être changé entre-temps : on réaffiche l'état réel
    } finally {
      setCancelling(false);
      setToCancel(null);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">{t('orders.title')}</h1>
        <p className="muted">{t('orders.subtitle')}</p>
      </div>

      {status === 'loading' && <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={78} r={16} />)}</div>}
      {status === 'error' && (
        <EmptyState title={t('orders.errorTitle')} text={t('common.checkConnection')}>
          <Button icon={RefreshCw} onClick={() => load()}>{t('common.retry')}</Button>
        </EmptyState>
      )}
      {status === 'ready' && orders.length === 0 && (
        <EmptyState title={t('orders.emptyTitle')} text={t('orders.emptyText')}>
          <LinkButton to="/catalog">{t('cart.seeCatalog')}</LinkButton>
        </EmptyState>
      )}
      {status === 'ready' && orders.length > 0 && (
        <ul className="order-list">
          {orders.map((o, i) => <OrderCard key={o.id} order={o} index={i} onCancel={setToCancel} focused={o.id === focusId} />)}
        </ul>
      )}

      <ConfirmDialog
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={confirmCancel}
        loading={cancelling}
        title={toCancel ? t('orders.cancelTitle', { id: toCancel.id }) : ''}
        message={t('orders.cancelMessage')}
        confirmLabel={t('orders.cancelConfirm')}
      />
    </div>
  );
}
