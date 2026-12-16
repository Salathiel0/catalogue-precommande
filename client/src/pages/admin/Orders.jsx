// Gestion des commandes : filtres, date de retrait, changement de statut, détail en modale, contact WhatsApp.
// Sur mobile, le tableau devient une pile de cartes.
import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Eye, MessageCircle, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, assetUrl } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { displayName, formatDateTime, formatPhone, formatPickup, formatPickupParts, formatPrice, ORDER_STATUS_LIST, whatsappLink } from '../../lib/format';
import { useNotifications } from '../../context/NotificationContext';
import ArticleImage from '../../components/ui/ArticleImage';
import { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import Skeleton from '../../components/ui/Skeleton';
import useDebounce from '../../hooks/useDebounce';

const summary = (order) => order.items.map((i) => `${i.article?.name} ×${i.quantity}`).join(', ');

export default function Orders() {
  const { refreshPending } = useOutletContext();
  const { tick } = useNotifications();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: '', client: '', from: '', to: '' });
  const client = useDebounce(filters.client);
  const [updatingId, setUpdatingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [params, setParams] = useSearchParams();

  // Ouverte depuis une notification (?order=15) : le détail de la commande s'affiche directement
  useEffect(() => {
    const id = Number(params.get('order'));
    if (!id) return;
    api.get(`/api/orders/${id}`).then(setDetail).catch(() => toast.error(t('errors.order_not_found')));
    setParams((p) => {
      p.delete('order');
      return p;
    }, { replace: true });
  }, [params, setParams]);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.get('/api/orders', { page, limit: 10, status: filters.status, client, from: filters.from, to: filters.to }));
    } catch {
      setError(true);
    }
  }, [page, filters.status, client, filters.from, filters.to]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (tick) load(); // nouvelle commande ou annulation : la liste se met à jour toute seule
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPage(1);
  }, [filters.status, client, filters.from, filters.to]);

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const hasFilters = Object.values(filters).some(Boolean);

  const changeStatus = async (order, status) => {
    if (status === order.status) return;
    setUpdatingId(order.id);
    try {
      const updated = await api.patch(`/api/orders/${order.id}/status`, { status });
      setData((d) => ({ ...d, items: d.items.map((o) => (o.id === updated.id ? updated : o)) }));
      setDetail((d) => (d && d.id === updated.id ? updated : d));
      toast.success(t('ord.statusChanged', { id: order.id, status: t(`status.${status}`).toLowerCase() }));
      refreshPending();
      if (filters.status) load(); // la ligne peut sortir du filtre en cours
    } catch (err) {
      toast.error(errorText(err), { duration: 6000 });
      load(); // on réaffiche l'état réel du serveur
    } finally {
      setUpdatingId(null);
    }
  };

  // Fonction de rendu (et non composant défini ici) : sinon le menu serait recréé à chaque affichage et se refermerait
  const statusSelect = (order, label) => (
    <select className="select status-select" aria-label={label} value={order.status} disabled={updatingId === order.id} onChange={(e) => changeStatus(order, e.target.value)}>
      {ORDER_STATUS_LIST.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
    </select>
  );

  return (
    <div className="page admin-page">
      <div className="page-head">
        <h1 className="page-title">{t('ord.title')}</h1>
        <p className="muted">{data ? t('ord.count', { count: data.total }) : t('common.loading')}</p>
      </div>

      <div className="filters card pad">
        <div className="input-icon">
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder={t('ord.filterClient')} aria-label={t('ord.filterClient')} value={filters.client} onChange={setFilter('client')} />
        </div>
        <select className="select" aria-label={t('ord.filterStatus')} value={filters.status} onChange={setFilter('status')}>
          <option value="">{t('ord.allStatuses')}</option>
          {ORDER_STATUS_LIST.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </select>
        <label className="date-filter"><span>{t('ord.from')}</span><input className="input" type="date" value={filters.from} max={filters.to || undefined} onChange={setFilter('from')} /></label>
        <label className="date-filter"><span>{t('ord.to')}</span><input className="input" type="date" value={filters.to} min={filters.from || undefined} onChange={setFilter('to')} /></label>
        {hasFilters && <Button variant="ghost" size="sm" className="filters-clear" onClick={() => setFilters({ status: '', client: '', from: '', to: '' })}>{t('ord.clear')}</Button>}
      </div>

      {error && <EmptyState title={t('common.loadFailed')} text={t('common.checkServer')}><Button onClick={load}>{t('common.retry')}</Button></EmptyState>}
      {!data && !error && <div className="stack">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={60} r={14} />)}</div>}
      {data && data.items.length === 0 && (
        <EmptyState title={hasFilters ? t('ord.noMatchTitle') : t('ord.emptyTitle')} text={hasFilters ? t('ord.noMatchText') : t('ord.emptyText')} />
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table stack-sm">
              <thead>
                <tr>
                  <th>{t('ord.colId')}</th><th>{t('ord.colClient')}</th><th className="hide-md">{t('ord.colArticles')}</th><th>{t('ord.colPickup')}</th>
                  <th className="num">{t('ord.colTotal')}</th><th className="hide-md">{t('ord.colDate')}</th><th>{t('ord.colStatus')}</th><th><span className="sr-only">{t('ord.detail')}</span></th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {data.items.map((o, i) => (
                    <motion.tr key={o.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0 }}>
                      <td className="cell-title" data-label={t('ord.colId')}><strong>#{o.id}</strong></td>
                      <td data-label={t('ord.colClient')}><span className="client-cell"><strong>{displayName(o.user)}</strong>{(o.user.firstName || o.user.lastName) && <small className="muted">{formatPhone(o.user.phone)}</small>}</span></td>
                      <td className="muted hide-md" data-label={t('ord.colArticles')} style={{ maxWidth: 240 }}><span className="clamp-2">{summary(o)}</span></td>
                      <td data-label={t('ord.colPickup')} style={{ whiteSpace: 'nowrap' }}>
                        {o.pickupAt ? (() => { const p = formatPickupParts(o.pickupAt); return <span className="pickup-cell"><strong>{p.date}</strong><small>{p.time}</small></span>; })() : <span className="muted">—</span>}
                      </td>
                      <td className="num" data-label={t('ord.colTotal')}>{formatPrice(o.total)}</td>
                      <td className="muted hide-md" data-label={t('ord.colDate')} style={{ whiteSpace: 'nowrap' }}>{formatDateTime(o.createdAt)}</td>
                      <td data-label={t('ord.colStatus')}>{statusSelect(o, t('ord.statusOf', { id: o.id }))}</td>
                      <td className="cell-actions"><div className="actions"><Button variant="ghost" size="sm" icon={Eye} onClick={() => setDetail(o)}>{t('ord.detail')}</Button></div></td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? t('orders.orderNumber', { id: detail.id }) : ''} wide>
        {detail && (
          <>
            <div className="detail-meta">
              <div><span className="muted small">{t('ord.client')}</span><strong>{displayName(detail.user)}</strong>{(detail.user.firstName || detail.user.lastName) && <small className="muted">{formatPhone(detail.user.phone)}</small>}</div>
              <div><span className="muted small">{t('ord.date')}</span><strong>{formatDateTime(detail.createdAt)}</strong></div>
              <div><span className="muted small">{t('ord.status')}</span><StatusBadge status={detail.status} /></div>
              {detail.pickupAt && <div><span className="muted small">{t('cart.pickup')}</span><strong className="row" style={{ gap: '0.35rem' }}><CalendarClock size={16} aria-hidden /> {formatPickup(detail.pickupAt)}</strong></div>}
            </div>
            <ul className="recap-items">
              {detail.items.map((it) => (
                <li key={it.id}>
                  <span className="recap-thumb big"><ArticleImage src={it.article.image} alt="" /></span>
                  <span className="recap-name">{it.article?.name}<span className="muted small"> {t('orders.lineDetail', { count: it.quantity, price: formatPrice(it.unitPrice) })}</span></span>
                  <span>{formatPrice(it.unitPrice * it.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="sum-row total"><span>{t('cart.total')}</span><strong>{formatPrice(detail.total)}</strong></div>
            {detail.note && <div className="os-block os-note"><h3>{t('summary.note')}</h3><p>{detail.note}</p></div>}
            {detail.image && (
              <figure className="bon-preview">
                <a href={assetUrl(detail.image)} target="_blank" rel="noreferrer"><img src={assetUrl(detail.image)} alt={t('confirm.bonAlt', { id: detail.id })} loading="lazy" /></a>
                <figcaption className="muted small">{detail.whatsappSentAt ? t('ord.bonSent') : t('ord.bonCaption')}</figcaption>
              </figure>
            )}
            <div className="modal-actions">
              {statusSelect(detail, t('ord.changeStatus'))}
              <a className="btn btn-whatsapp" target="_blank" rel="noreferrer" href={whatsappLink(detail.user.phone, t('ord.whatsappText', { id: detail.id, total: formatPrice(detail.total) }))}>
                <MessageCircle size={18} aria-hidden /> {t('ord.contactWhatsapp')}
              </a>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
