// Liste des clients : recherche par nom ou téléphone, contact WhatsApp, fiche détaillée avec leurs commandes
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, MessageCircle, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { displayName, formatDate, formatDateTime, formatPhone, formatPickup, formatPrice, whatsappLink } from '../../lib/format';
import { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import Skeleton from '../../components/ui/Skeleton';
import useDebounce from '../../hooks/useDebounce';

export default function Clients() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.get('/api/clients', { page, limit: 10, search: debounced }));
    } catch {
      setError(true);
    }
  }, [page, debounced]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [debounced]);

  const openDetail = async (client) => {
    setOpen(true);
    setDetail(null);
    try {
      setDetail(await api.get(`/api/clients/${client.id}`));
    } catch (err) {
      toast.error(errorText(err));
      setOpen(false);
    }
  };

  return (
    <div className="page admin-page">
      <div className="page-head">
        <h1 className="page-title">{t('cli.title')}</h1>
        <p className="muted">{data ? t('cli.count', { count: data.total }) : t('common.loading')}</p>
      </div>

      <div className="input-icon admin-search">
        <Search size={18} aria-hidden />
        <input className="input" type="search" placeholder={t('cli.search')} aria-label={t('cli.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {error && <EmptyState title={t('common.loadFailed')} text={t('common.checkServer')}><Button onClick={load}>{t('common.retry')}</Button></EmptyState>}
      {!data && !error && <div className="stack">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={58} r={14} />)}</div>}
      {data && data.items.length === 0 && <EmptyState title={debounced ? t('cli.noMatchTitle') : t('cli.emptyTitle')} text={debounced ? t('cli.noMatchText') : t('cli.emptyText')} />}

      {data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table stack-sm">
              <thead>
                <tr><th>{t('cli.colName')}</th><th>{t('cli.colPhone')}</th><th className="hide-md">{t('cli.colSince')}</th><th className="num">{t('cli.colOrders')}</th><th className="num">{t('cli.colSpent')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {data.items.map((c, i) => (
                    <motion.tr key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0 }}>
                      <td className="cell-title" data-label={t('cli.colName')}><strong>{c.firstName || c.lastName ? displayName(c) : '—'}</strong></td>
                      <td data-label={t('cli.colPhone')}>{formatPhone(c.phone)}</td>
                      <td className="muted hide-md" data-label={t('cli.colSince')}>{formatDate(c.createdAt)}</td>
                      <td className="num" data-label={t('cli.colOrders')}>{c.ordersCount}</td>
                      <td className="num" data-label={t('cli.colSpent')}>{formatPrice(c.totalSpent)}</td>
                      <td className="cell-actions">
                        <div className="actions">
                          <Button variant="ghost" size="sm" icon={Eye} onClick={() => openDetail(c)}>{t('ord.detail')}</Button>
                          <a className="btn btn-whatsapp btn-sm" href={whatsappLink(c.phone)} target="_blank" rel="noreferrer" aria-label={t('cli.contactAria', { phone: formatPhone(c.phone) })}>
                            <MessageCircle size={16} aria-hidden /> WhatsApp
                          </a>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={detail ? displayName(detail) : t('cli.sheet')} wide>
        {!detail ? (
          <div className="stack"><Skeleton h={22} w="50%" /><Skeleton h={70} /><Skeleton h={70} /></div>
        ) : (
          <>
            <div className="detail-meta">
              <div><span className="muted small">{t('cli.colPhone')}</span><strong>{formatPhone(detail.phone)}</strong></div>
              <div><span className="muted small">{t('profile.since')}</span><strong>{formatDate(detail.createdAt)}</strong></div>
              <div><span className="muted small">{t('cli.colOrders')}</span><strong>{detail.ordersCount}</strong></div>
              <div><span className="muted small">{t('cli.colSpent')}</span><strong>{formatPrice(detail.totalSpent)}</strong></div>
            </div>
            {detail.orders.length === 0 ? (
              <p className="muted">{t('cli.noOrders')}</p>
            ) : (
              <ul className="client-orders">
                {detail.orders.map((o) => (
                  <li key={o.id} className="card pad-sm">
                    <div className="row-wrap">
                      <strong>{t('orders.orderNumber', { id: o.id })}</strong>
                      <span className="muted small">{formatDateTime(o.createdAt)}</span>
                      <span className="spacer" />
                      <StatusBadge status={o.status} />
                      <strong>{formatPrice(o.total)}</strong>
                    </div>
                    <p className="muted small" style={{ margin: '0.4rem 0 0' }}>{o.items.map((i) => `${i.article?.name} ×${i.quantity}`).join(', ')}{o.pickupAt ? ` · ${t('cart.pickup')} ${formatPickup(o.pickupAt)}` : ''}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="modal-actions">
              <a className="btn btn-whatsapp" href={whatsappLink(detail.phone)} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden /> {t('ord.contactWhatsapp')}</a>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
