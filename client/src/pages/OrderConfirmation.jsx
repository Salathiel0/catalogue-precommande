// Confirmation après l'envoi de la commande : où en est l'envoi à la boutique + récapitulatif complet.
//  - API WhatsApp active : la boutique a reçu le bon de commande automatiquement ;
//  - sinon : WhatsApp a été ouvert dans la conversation de la boutique (bouton pour le rouvrir si besoin).
// Après un rechargement, la commande et le message sont relus depuis le serveur ; le bon est (re)préparé s'il manque.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { t } from '../texts';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ExternalLink, MessageCircle, Receipt } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { uploadBon, waKey } from '../lib/orderSend';
import { useShop } from '../context/ShopContext';
import OrderSummary from '../components/OrderSummary';
import { StatusBadge } from '../components/ui/Badge';
import { LinkButton } from '../components/ui/Button';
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

const readStored = (id) => {
  try {
    return JSON.parse(sessionStorage.getItem(waKey(id))) || null;
  } catch {
    return null;
  }
};

const DONE = ['sent', 'off', 'failed'];

export default function OrderConfirmation() {
  const { id } = useParams();
  const { state } = useLocation();
  const { shop } = useShop();
  const [order, setOrder] = useState(state?.order || null);
  const [wa, setWa] = useState(() => (state?.whatsappUrl !== undefined ? state : readStored(id)));
  const [sendResult, setSendResult] = useState(state?.sendResult || null);
  const [failed, setFailed] = useState(false);
  const opened = !!state?.opened;
  const retried = useRef(false);

  useEffect(() => {
    if (!order) api.get(`/api/orders/${id}`).then(setOrder).catch(() => setFailed(true));
  }, [id, order]);
  // État de l'envoi côté serveur (lien WhatsApp, bon déjà envoyé par l'API ?)
  useEffect(() => {
    api.get(`/api/orders/${id}/whatsapp`)
      .then((r) => setWa((w) => ({ ...(w || {}), ...r })))
      .catch(() => setWa((w) => w || { whatsappUrl: null }));
  }, [id]);

  // Bon de commande pas encore enregistré (envoi trop lent, page rechargée) : on le termine ici
  useEffect(() => {
    if (!order || retried.current || order.image || DONE.includes(sendResult)) return;
    retried.current = true;
    uploadBon(order, shop, 30000).then(setSendResult);
  }, [order, sendResult, shop]);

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
  const receiptUrl = wa?.receiptUrl;
  const sentByApi = sendResult === 'sent' || !!wa?.whatsappSent;
  const lines = order.items.map((it) => ({ key: it.id, name: it.article?.name, image: it.article?.image, quantity: it.quantity, unitPrice: it.unitPrice }));

  let status = null;
  if (sentByApi) status = { done: true, text: t('confirm.sentByApi') };
  else if (wa && !whatsappUrl) status = { done: true, text: t('confirm.noWhatsapp') };
  else if (whatsappUrl && opened) status = { done: true, text: t('confirm.opened') };
  else if (whatsappUrl) status = { done: false, text: sendResult === 'failed' ? t('confirm.apiFailed') : t('confirm.lastStep') };

  return (
    <div className="page confirm">
      <motion.div className="card confirm-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <AnimatedCheck />
        <motion.h1 className="confirm-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
          {t('confirm.title')}
        </motion.h1>
        <p className="muted confirm-text">{t('confirm.text')}</p>

        {status && (
          <p className={`confirm-status ${status.done ? 'done' : 'todo'}`} role="status">
            {status.done ? <CheckCircle2 size={20} aria-hidden /> : <MessageCircle size={20} aria-hidden />}
            <span>{status.text}</span>
          </p>
        )}
        {!sentByApi && whatsappUrl && (
          <div className="confirm-actions">
            <a className={`btn ${opened ? 'btn-ghost' : 'btn-whatsapp'} btn-lg`} href={whatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={20} aria-hidden /> {opened ? t('confirm.reopenWhatsapp') : t('confirm.sendWhatsapp')}
            </a>
          </div>
        )}

        <div className="confirm-order">
          <div className="recap-head">
            <div>
              <strong>{t('orders.orderNumber', { id: order.id })}</strong>
              <span className="muted small">{formatDateTime(order.createdAt)}</span>
            </div>
            <StatusBadge status={order.status} />
          </div>
          <OrderSummary user={order.user} shop={shop} pickupAt={order.pickupAt} lines={lines} total={order.total} note={order.note} />
        </div>

        <div className="confirm-actions">
          {receiptUrl && (
            <a className="btn btn-ghost btn-lg" href={receiptUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={20} aria-hidden /> {t('confirm.seeBon')}
            </a>
          )}
          <LinkButton to="/my-orders" variant="ghost" size="lg" icon={Receipt}>{t('nav.myOrders')}</LinkButton>
          <LinkButton to="/catalog" variant="primary" size="lg" icon={ArrowLeft}>{t('article.backToCatalog')}</LinkButton>
        </div>
      </motion.div>
    </div>
  );
}
