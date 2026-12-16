// Panier / « Ma commande » + date et heure de retrait (obligatoires) + envoi de la commande.
// « Envoyer ma commande » ouvre une vérification (client, retrait, articles, total, note) ;
// « Confirmer et envoyer » enregistre la commande et la transmet à la boutique sur WhatsApp.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, MessageCircle, Minus, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { codeText, errorText } from '../lib/errors';
import { formatPickup, formatPrice } from '../lib/format';
import { maxDateStr, slotIsPast, timeSlots, todayStr } from '../lib/pickup';
import { preloadOrderPhotos } from '../lib/orderImage';
import { openPendingWindow, uploadBon, waKey } from '../lib/orderSend';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useShop } from '../context/ShopContext';
import AnimatedNumber from '../components/ui/AnimatedNumber';
import ArticleImage from '../components/ui/ArticleImage';
import Button, { LinkButton } from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import OrderSummary from '../components/OrderSummary';

export default function Cart() {
  const { items, count, total, setQuantity, remove, clear, sync } = useCart();
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const { shop } = useShop();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [pickupErrors, setPickupErrors] = useState({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [note, setNote] = useState('');
  const { user } = useAuth();
  const syncedOnce = useRef(false);
  const pickupRef = useRef(null);

  const open = shop?.openTime || '08:00';
  const close = shop?.closeTime || '19:00';
  const slots = useMemo(() => timeSlots(open, close), [open, close]);

  // Resynchronise le panier avec le catalogue réel (prix, stock, articles retirés)
  const refresh = useCallback(async (silent = false) => {
    try {
      // Chaque article du panier est relu (un article supprimé répond 404 et sera retiré du panier)
      const fetched = await Promise.all(
        itemsRef.current.map((i) => api.get(`/api/articles/${i.articleId}`).catch((err) => {
          if (err.status === 404) return null;
          throw err;
        }))
      );
      const report = sync(fetched.filter(Boolean));
      if (report.removed.length) toast.error(t('cart.removedUnavailable', { names: report.removed.join(', ') }), { duration: 6000 });
      else if (report.changed.length && !silent) toast(t('cart.updated', { names: report.changed.join(', ') }), { duration: 5000 });
    } catch {
      /* hors ligne : on garde le panier tel quel, le serveur revérifiera à l'envoi */
    }
  }, [sync]);

  // Photos du bon de commande préparées à l'avance : au clic, WhatsApp s'ouvre sans attendre
  useEffect(() => {
    preloadOrderPhotos(items.map((i) => i.image));
  }, [items]);

  useEffect(() => {
    if (syncedOnce.current) return;
    syncedOnce.current = true;
    refresh();
  }, [refresh]);

  const onDate = (e) => {
    const value = e.target.value;
    setPickupDate(value);
    setPickupErrors({});
    if (pickupTime && slotIsPast(value, pickupTime)) setPickupTime(''); // le créneau choisi n'est plus valable pour ce jour
  };

  // Retrait obligatoire : date et heure renseignées, date dans le futur (60 jours maximum), créneau d'ouverture
  const validatePickup = () => {
    const er = {};
    if (!pickupDate) er.date = codeText('pickup_required');
    else if (pickupDate < todayStr()) er.date = codeText('pickup_past');
    else if (pickupDate > maxDateStr()) er.date = codeText('pickup_too_far');
    if (!pickupTime) er.time = codeText('pickup_required');
    else if (pickupDate && slotIsPast(pickupDate, pickupTime)) er.time = codeText('pickup_past');
    return er;
  };

  // 1er clic : vérification du retrait puis fenêtre de vérification (récapitulatif complet + note pour la boutique)
  const review = () => {
    if (items.length === 0) return;
    const er = validatePickup();
    setPickupErrors(er);
    if (Object.keys(er).length) {
      toast.error(t('cart.pickupRequired'));
      pickupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setReviewOpen(true);
  };

  // 2e clic « Confirmer et envoyer » :
  //  - la commande est enregistrée, puis le bon de commande (image) est préparé et enregistré sur le serveur ;
  //  - API WhatsApp active : le serveur l'envoie lui-même à la boutique ;
  //  - sinon : WhatsApp s'ouvre directement dans la conversation de la boutique, message complet prêt à envoyer
  //    (l'onglet est ouvert pendant le clic, sinon le navigateur le bloquerait).
  const confirmSend = async () => {
    setSending(true);
    const viaApi = !!shop?.whatsappApi;
    const waWindow = viaApi ? null : openPendingWindow(shop?.name);
    try {
      const { order, whatsappUrl, whatsappMessage, receiptUrl } = await api.post('/api/orders', {
        items: items.map((i) => ({ articleId: i.articleId, quantity: i.quantity })),
        pickupDate,
        pickupTime,
        note: note.trim() || undefined,
      });
      sessionStorage.setItem(waKey(order.id), JSON.stringify({ whatsappUrl, whatsappMessage, receiptUrl }));
      const sendResult = await uploadBon(order, shop, viaApi ? 15000 : 8000);
      let opened = false;
      if (waWindow && !waWindow.closed && whatsappUrl) {
        waWindow.location.href = whatsappUrl;
        opened = true;
      } else waWindow?.close();
      clear();
      setReviewOpen(false);
      navigate(`/order-confirmation/${order.id}`, {
        state: { order, whatsappUrl, whatsappMessage, receiptUrl, sendResult, opened },
        replace: true,
      });
    } catch (err) {
      waWindow?.close();
      setReviewOpen(false);
      toast.error(errorText(err), { duration: 6000 });
      if (err.code?.startsWith('pickup_')) setPickupErrors({ [err.code === 'pickup_outside_hours' ? 'time' : 'date']: errorText(err) });
      if (err.status === 409 || err.status === 404) refresh(true); // stock ou article changé : on met à jour l'écran
    } finally {
      setSending(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="page">
        <h1 className="page-title">{t('cart.title')}</h1>
        <EmptyState title={t('cart.emptyTitle')} text={t('cart.emptyText')}>
          <LinkButton to="/catalog" size="lg">{t('cart.seeCatalog')}</LinkButton>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">{t('cart.title')}</h1>
        <p className="muted">{t('cart.itemsCount', { count })}</p>
      </div>

      <div className="cart-grid">
        <ul className="cart-list">
          <AnimatePresence initial={false} mode="popLayout">
            {items.map((it) => (
              <motion.li
                key={it.articleId}
                layout
                className="card cart-line"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -60, transition: { duration: 0.2 } }}
                transition={{ layout: { type: 'spring', stiffness: 380, damping: 34 } }}
              >
                <Link to={`/catalog/${it.articleId}`} className="cart-thumb"><ArticleImage src={it.image} alt={it?.name} /></Link>
                <div className="cart-main">
                  <Link to={`/catalog/${it.articleId}`} className="cart-name clamp-2">{it?.name}</Link>
                  <span className="muted small">{t('cart.unitPrice', { price: formatPrice(it.price) })}</span>
                  <div className="stepper small" role="group" aria-label={t('cart.quantityOf', { name: it?.name })}>
                    <button type="button" onClick={() => setQuantity(it.articleId, it.quantity - 1)} disabled={it.quantity <= 1} aria-label={t('article.decrease')}><Minus size={16} /></button>
                    <output aria-live="polite">{it.quantity}</output>
                    <button type="button" onClick={() => setQuantity(it.articleId, it.quantity + 1)} disabled={it.quantity >= it.stock} aria-label={t('article.increase')}><Plus size={16} /></button>
                  </div>
                  {it.quantity >= it.stock && <span className="small warn-text">{t('cart.maxReached')}</span>}
                </div>
                <div className="cart-side">
                  <strong className="cart-sub">{formatPrice(it.price * it.quantity)}</strong>
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => remove(it.articleId)} aria-label={t('cart.removeItem', { name: it?.name })} type="button"><Trash2 size={17} /></button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <aside className="card cart-summary">
          <h2>{t('cart.summary')}</h2>

          <section className="pickup" ref={pickupRef} aria-labelledby="pickup-title">
            <h3 id="pickup-title"><CalendarClock size={18} aria-hidden /> {t('cart.pickupTitle')} <span className="req" aria-hidden>*</span></h3>
            <p className="muted small">{t('cart.pickupHint', { open, close })}</p>
            <div className="grid-2">
              <Field label={t('cart.pickupDate')} type="date" required min={todayStr()} max={maxDateStr()} value={pickupDate} onChange={onDate} error={pickupErrors.date} />
              <Field as="select" label={t('cart.pickupTime')} required value={pickupTime} onChange={(e) => { setPickupTime(e.target.value); setPickupErrors({}); }} error={pickupErrors.time}>
                <option value="">{t('cart.pickupTimePlaceholder')}</option>
                {slots.map((s) => <option key={s} value={s} disabled={slotIsPast(pickupDate, s)}>{s}</option>)}
              </Field>
            </div>
          </section>

          <div className="sum-row"><span className="muted">{t('cart.articles')}</span><span>{count}</span></div>
          {pickupDate && pickupTime && (
            <div className="sum-row"><span className="muted">{t('cart.pickup')}</span><strong className="sum-pickup">{formatPickup(`${pickupDate}T${pickupTime}:00.000Z`)}</strong></div>
          )}
          <div className="sum-row total">
            <span>{t('cart.total')}</span>
            <strong><AnimatedNumber value={total} duration={0.5} format={(n) => formatPrice(n)} /></strong>
          </div>
          <p className="muted small">{t('cart.note')}</p>
          <Button size="lg" block variant="accent" icon={Send} onClick={review}>{t('cart.send')}</Button>
          <Button variant="ghost" block icon={Trash2} onClick={() => setConfirmClear(true)} disabled={sending}>{t('cart.clear')}</Button>
        </aside>
      </div>

      <Modal open={reviewOpen} onClose={() => !sending && setReviewOpen(false)} title={t('review.title')} wide>
        <p className="muted small review-intro">{t('review.intro')}</p>
        <OrderSummary
          user={user}
          shop={shop}
          pickupAt={pickupDate && pickupTime ? `${pickupDate}T${pickupTime}:00.000Z` : null}
          lines={items.map((i) => ({ key: i.articleId, name: i.name, image: i.image, quantity: i.quantity, unitPrice: i.price }))}
          total={total}
        />
        <Field
          as="textarea"
          label={t('review.noteLabel')}
          placeholder={t('review.notePlaceholder')}
          maxLength={500}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          hint={t('review.noteHint', { count: note.length })}
        />
        <p className="review-how small">
          <MessageCircle size={16} aria-hidden /> {shop?.whatsappApi ? t('review.howApi') : t('review.howWhatsapp')}
        </p>
        <div className="review-actions">
          <Button variant="ghost" icon={Pencil} onClick={() => setReviewOpen(false)} disabled={sending}>{t('review.edit')}</Button>
          <Button variant="accent" size="lg" icon={Send} loading={sending} onClick={confirmSend}>{t('review.confirm')}</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => { clear(); setConfirmClear(false); toast(t('cart.cleared')); }}
        title={t('cart.clearTitle')}
        message={t('cart.clearMessage')}
        confirmLabel={t('cart.clear')}
      />
    </div>
  );
}
