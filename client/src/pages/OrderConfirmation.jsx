// Confirmation après l'envoi de la commande.
// Le navigateur dessine le BON DE COMMANDE en une image (photos, noms, prix, retrait, total) et l'envoie au serveur :
//  - API WhatsApp Business configurée : le serveur l'envoie aussitôt à la boutique (rien à faire pour le client) ;
//  - sinon : le client l'envoie en un message (image + détail en légende) depuis son téléphone, ou par WhatsApp Web.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { t } from '../texts';
import { motion } from 'framer-motion';
import { ArrowLeft, CalendarClock, CheckCircle2, Download, MessageCircle, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { formatDateTime, formatPickup, formatPrice } from '../lib/format';
import { renderOrderImage, takeBon } from '../lib/orderImage';
import { canShareFile, shareOrderImage } from '../lib/share';
import { useShop } from '../context/ShopContext';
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

const waKey = (id) => `catalogue_wa_${id}`;

export default function OrderConfirmation() {
  const { id } = useParams();
  const location = useLocation();
  const { shop } = useShop();
  const [order, setOrder] = useState(location.state?.order || null);
  const [wa, setWa] = useState(() => {
    if (location.state?.whatsappUrl !== undefined) return { whatsappUrl: location.state.whatsappUrl, whatsappMessage: location.state.whatsappMessage };
    try {
      return JSON.parse(sessionStorage.getItem(waKey(id))) || null;
    } catch {
      return null;
    }
  });
  const [failed, setFailed] = useState(false);
  const [bon, setBon] = useState({ status: 'making' }); // making | ready | error ; file, url
  const [sendStatus, setSendStatus] = useState(null); // 'sent' (API) | 'off' | 'failed'
  const [sharing, setSharing] = useState(false);
  const shared = location.state?.shared; // 'shared' : WhatsApp a été ouvert avec le message prêt dès le clic
  const started = useRef(false);

  // Après un rechargement de la page, on retrouve la commande et son message WhatsApp depuis le serveur
  useEffect(() => {
    if (!order) api.get(`/api/orders/${id}`).then(setOrder).catch(() => setFailed(true));
  }, [id, order]);
  useEffect(() => {
    if (!wa) api.get(`/api/orders/${id}/whatsapp`).then(setWa).catch(() => setWa({ whatsappUrl: null }));
  }, [id, wa]);

  // Bon de commande en image : dessiné une fois, puis envoyé au serveur (qui le transmet à la boutique si l'API est active)
  useEffect(() => {
    if (!order || started.current) return undefined;
    started.current = true;
    let url = null;
    (async () => {
      try {
        const file = takeBon(order.id) || (await renderOrderImage(order, shop)); // déjà dessiné par le panier si possible
        url = URL.createObjectURL(file);
        setBon({ status: 'ready', file, url });
        const form = new FormData();
        form.append('image', file);
        const r = await api.post(`/api/orders/${order.id}/image`, form);
        setSendStatus(r.whatsapp);
      } catch {
        setBon((b) => (b.status === 'ready' ? b : { status: 'error' }));
        setSendStatus('off');
      }
    })();
    return () => url && URL.revokeObjectURL(url);
  }, [order]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const sentByApi = sendStatus === 'sent' || wa?.whatsappSent;
  const canShare = bon.status === 'ready' && canShareFile(bon.file);

  // Un seul message WhatsApp : l'image du bon de commande avec tout le détail en légende
  const sendWithPhotos = async () => {
    setSharing(true);
    const result = await shareOrderImage({ file: bon.file, text: wa?.whatsappMessage || '', title: t('confirm.shareTitle', { id: order.id }) });
    setSharing(false);
    if (result === 'unsupported') {
      toast.error(t('confirm.shareUnsupported'));
      if (whatsappUrl) window.open(whatsappUrl, '_blank', 'noopener');
    }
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

        {!sentByApi && shared === 'shared' && (
          <p className="confirm-sent" role="status"><CheckCircle2 size={20} aria-hidden /> {t('confirm.sharedReady')}</p>
        )}
        {sentByApi && (
          <p className="confirm-sent" role="status"><CheckCircle2 size={20} aria-hidden /> {t('confirm.sentByApi')}</p>
        )}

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

        {bon.status === 'ready' && (
          <figure className="bon-preview">
            <img src={bon.url} alt={t('confirm.bonAlt', { id: order.id })} />
            <figcaption className="muted small">{t('confirm.bonCaption')}</figcaption>
          </figure>
        )}
        {bon.status === 'making' && <Skeleton h={120} r={16} />}

        <div className="confirm-actions">
          {!sentByApi && whatsappUrl && (canShare ? (
            <Button variant="whatsapp" size="lg" icon={MessageCircle} loading={sharing} onClick={sendWithPhotos}>{shared === 'shared' ? t('confirm.sendAgain') : t('confirm.sendWhatsapp')}</Button>
          ) : (
            <a className="btn btn-whatsapp btn-lg" href={whatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={20} aria-hidden /> {t('confirm.openWhatsapp')}
            </a>
          ))}
          {!sentByApi && !canShare && bon.status === 'ready' && (
            <a className="btn btn-ghost btn-lg" href={bon.url} download={bon.file.name}>
              <Download size={20} aria-hidden /> {t('confirm.downloadBon')}
            </a>
          )}
          <LinkButton to="/catalog" variant="primary" size="lg" icon={ArrowLeft}>{t('article.backToCatalog')}</LinkButton>
          <LinkButton to="/my-orders" variant="ghost" size="lg" icon={Receipt}>{t('nav.myOrders')}</LinkButton>
        </div>
        {!sentByApi && whatsappUrl && canShare && <p className="muted small">{t('confirm.shareHint')}</p>}
        {!sentByApi && whatsappUrl && !canShare && <p className="muted small">{t('confirm.whatsappHint')}</p>}
        {sendStatus === 'failed' && <p className="muted small">{t('confirm.apiFailed')}</p>}
        {wa && !whatsappUrl && !sentByApi && <p className="muted small">{t('confirm.noWhatsapp')}</p>}
      </motion.div>
    </div>
  );
}
