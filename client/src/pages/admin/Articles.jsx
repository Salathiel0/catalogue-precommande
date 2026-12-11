// Gestion des articles : tableau (recherche + pagination), ajout / modification en modale, suppression avec confirmation.
// Sur mobile, le tableau devient une pile de cartes (voir .stack-sm dans les styles).
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, assetUrl } from '../../lib/api';
import { codeText, errorText, fieldErrors } from '../../lib/errors';
import { formatPrice } from '../../lib/format';
import ArticleImage from '../../components/ui/ArticleImage';
import { ArticleStateBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Field from '../../components/ui/Field';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import Skeleton from '../../components/ui/Skeleton';
import useDebounce from '../../hooks/useDebounce';

const EMPTY = { name: '', description: '', price: '', state: 'EN_STOCK', stock: '', categoryId: '' };
const MAX_MB = 5;

function ArticleForm({ article, categories, onClose, onSaved }) {
  const editing = !!article;
  const [form, setForm] = useState(editing ? { name: article.name, description: article.description, price: String(article.price), state: article.state, stock: String(article.stock), categoryId: article.categoryId ? String(article.categoryId) : '' } : EMPTY);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(editing ? assetUrl(article.image) : null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => () => preview?.startsWith('blob:') && URL.revokeObjectURL(preview), [preview]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return setErrors((er) => ({ ...er, image: codeText('image_format') }));
    if (f.size > MAX_MB * 1024 * 1024) return setErrors((er) => ({ ...er, image: codeText('image_too_large') }));
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setErrors((er) => ({ ...er, image: undefined }));
  };

  const validate = () => {
    const er = {};
    if (!form.name.trim()) er.name = codeText('article_name_required');
    if (!form.description.trim()) er.description = codeText('description_required');
    const price = Number(form.price);
    if (form.price === '' || !(price > 0)) er.price = codeText('price_positive');
    const stock = Number(form.stock);
    if (form.stock === '' || !Number.isInteger(stock) || stock < 0) er.stock = codeText('stock_integer');
    if (!editing && !file) er.image = codeText('photo_required');
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, typeof v === 'string' ? v.trim() : v));
    if (file) data.append('image', file);

    setSaving(true);
    try {
      const saved = editing ? await api.put(`/api/articles/${article.id}`, data) : await api.post('/api/articles', data);
      toast.success(editing ? t('art.saved') : t('art.published'));
      onSaved(saved);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <Field label={t('art.fName')} value={form.name} onChange={set('name')} error={errors.name} maxLength={120} autoFocus />
      <Field as="textarea" label={t('art.fDescription')} value={form.description} onChange={set('description')} error={errors.description} maxLength={2000} />
      <div className="grid-2">
        <Field label={t('art.fPrice')} type="number" inputMode="decimal" min="1" step="any" value={form.price} onChange={set('price')} error={errors.price} />
        <Field label={t('art.fStock')} type="number" inputMode="numeric" min="0" step="1" value={form.stock} onChange={set('stock')} error={errors.stock} />
      </div>
      <div className="grid-2">
        <Field as="select" label={t('art.fState')} value={form.state} onChange={set('state')}>
          <option value="EN_STOCK">{t('state.EN_STOCK')}</option>
          <option value="A_ACHE">{t('state.A_ACHE')}</option>
        </Field>
        <Field as="select" label={t('art.fCategory')} value={form.categoryId} onChange={set('categoryId')} error={errors.categoryId}>
          <option value="">{t('art.noCategory')}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c?.name}</option>)}
        </Field>
      </div>

      <div className={`field ${errors.image ? 'has-error' : ''}`}>
        <label htmlFor="article-photo">{editing ? t('art.fPhotoKeep') : t('art.fPhoto')}</label>
        <label className="dropzone" htmlFor="article-photo">
          {preview ? <img src={preview} alt={t('art.photoPreview')} /> : <span><ImagePlus size={28} aria-hidden /><br />{t('art.choosePhoto')}</span>}
        </label>
        <input id="article-photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickFile} />
        {errors.image ? <span className="error" role="alert">{errors.image}</span> : <span className="hint">{t('art.photoHint', { mb: MAX_MB })}</span>}
      </div>

      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
        <Button type="submit" loading={saving}>{editing ? t('common.save') : t('art.publish')}</Button>
      </div>
    </form>
  );
}

export default function Articles() {
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [form, setForm] = useState({ open: false, article: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.get('/api/articles', { page, limit: 8, search: debounced, sort: 'recent' }));
    } catch {
      setError(true);
    }
  }, [page, debounced]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.get('/api/categories').then(setCategories).catch(() => {});
  }, []);
  useEffect(() => {
    setPage(1);
  }, [debounced]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/api/articles/${toDelete.id}`);
      toast.success(t('art.deleted'));
      setToDelete(null);
      // Si on supprime le dernier article de la page, on recule d'une page
      if (data.items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      toast.error(errorText(err), { duration: 6000 });
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page admin-page">
      <div className="page-head row-wrap">
        <div>
          <h1 className="page-title">{t('art.title')}</h1>
          <p className="muted">{data ? t('art.count', { count: data.total }) : t('common.loading')}</p>
        </div>
        <span className="spacer" />
        <Button icon={Plus} onClick={() => setForm({ open: true, article: null })}>{t('art.add')}</Button>
      </div>

      <div className="input-icon admin-search">
        <Search size={18} aria-hidden />
        <input className="input" type="search" placeholder={t('art.search')} aria-label={t('art.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {error && <EmptyState title={t('common.loadFailed')} text={t('common.checkServer')}><Button onClick={load}>{t('common.retry')}</Button></EmptyState>}
      {!data && !error && <div className="stack">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={64} r={14} />)}</div>}

      {data && data.items.length === 0 && (
        <EmptyState title={debounced ? t('common.noResults') : t('art.emptyTitle')} text={debounced ? t('art.tryOtherName') : t('art.emptyText')}>
          {!debounced && <Button icon={Plus} onClick={() => setForm({ open: true, article: null })}>{t('art.add')}</Button>}
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table stack-sm">
              <thead>
                <tr>
                  <th>{t('art.colPhoto')}</th><th>{t('art.colName')}</th><th className="hide-md">{t('art.colDescription')}</th><th>{t('art.colCategory')}</th>
                  <th className="num">{t('art.colPrice')}</th><th>{t('art.colState')}</th><th className="num">{t('art.colStock')}</th><th><span className="sr-only">{t('common.actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {data.items.map((a, i) => (
                    <motion.tr key={a.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, x: -50, transition: { duration: 0.2 } }}>
                      <td className="cell-photo"><ArticleImage className="thumb" src={a.image} alt={a?.name} /></td>
                      <td className="cell-title" data-label={t('art.colName')}><strong>{a?.name}</strong></td>
                      <td className="muted hide-md" data-label={t('art.colDescription')} style={{ maxWidth: 260 }}><span className="clamp-2">{a?.description}</span></td>
                      <td data-label={t('art.colCategory')}>{a.category ? <span className="chip">{a.category?.name}</span> : <span className="muted">—</span>}</td>
                      <td className="num" data-label={t('art.colPrice')}>{formatPrice(a.price)}</td>
                      <td data-label={t('art.colState')}><ArticleStateBadge state={a.state} stock={a.stock} /></td>
                      <td className="num" data-label={t('art.colStock')}>{a.stock}</td>
                      <td className="cell-actions">
                        <div className="actions">
                          <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setForm({ open: true, article: a })} aria-label={t('art.editAria', { name: a?.name })}>{t('common.edit')}</Button>
                          <Button variant="ghost" size="sm" className="danger-text" icon={Trash2} onClick={() => setToDelete(a)} aria-label={t('art.deleteAria', { name: a?.name })} />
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

      <Modal open={form.open} onClose={() => setForm({ open: false, article: null })} title={form.article ? t('art.formEdit') : t('art.formAdd')}>
        {form.open && (
          <ArticleForm
            key={form.article?.id ?? 'new'}
            article={form.article}
            categories={categories}
            onClose={() => setForm({ open: false, article: null })}
            onSaved={() => {
              setForm({ open: false, article: null });
              load();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={t('art.deleteTitle')}
        message={toDelete ? t('art.deleteMessage', { name: toDelete?.name }) : ''}
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
