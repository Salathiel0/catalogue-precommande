// Gestion des catégories : créer, renommer, supprimer (les articles d'une catégorie supprimée restent, « sans catégorie »)
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { codeText, errorText, fieldErrors } from '../../lib/errors';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Field from '../../components/ui/Field';
import Modal from '../../components/ui/Modal';
import Skeleton from '../../components/ui/Skeleton';

function CategoryForm({ category, onClose, onSaved }) {
  const [name, setName] = useState(category?.name || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError(codeText('category_name_required'));
    setSaving(true);
    try {
      const body = { name: name.trim() };
      const saved = category ? await api.put(`/api/categories/${category.id}`, body) : await api.post('/api/categories', body);
      toast.success(category ? t('cat.renamed') : t('cat.created'));
      onSaved(saved);
    } catch (err) {
      setError(fieldErrors(err).name || errorText(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <Field label={t('cat.name')} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} error={error} maxLength={60} autoFocus placeholder={t('cat.namePlaceholder')} />      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
        <Button type="submit" loading={saving}>{category ? t('common.save') : t('common.create')}</Button>
      </div>
    </form>
  );
}

export default function Categories() {
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState(false);
  const [form, setForm] = useState({ open: false, category: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setCategories(await api.get('/api/categories'));
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/api/categories/${toDelete.id}`);
      toast.success(t('cat.deleted'));
      load();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  return (
    <div className="page admin-page">
      <div className="page-head row-wrap">
        <div>
          <h1 className="page-title">{t('cat.title')}</h1>
          <p className="muted">{categories ? t('cat.count', { count: categories.length }) : t('common.loading')}</p>
        </div>
        <span className="spacer" />
        <Button icon={Plus} onClick={() => setForm({ open: true, category: null })}>{t('cat.add')}</Button>
      </div>
      <p className="muted" style={{ maxWidth: '62ch' }}>{t('cat.intro')}</p>

      {error && <EmptyState title={t('common.loadFailed')} text={t('common.checkServer')}><Button onClick={load}>{t('common.retry')}</Button></EmptyState>}
      {!categories && !error && <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={64} r={14} />)}</div>}
      {categories && categories.length === 0 && (
        <EmptyState title={t('cat.emptyTitle')} text={t('cat.emptyText')}>
          <Button icon={Plus} onClick={() => setForm({ open: true, category: null })}>{t('cat.add')}</Button>
        </EmptyState>
      )}

      {categories && categories.length > 0 && (
        <ul className="cat-admin-list">
          <AnimatePresence initial={false}>
            {categories.map((c, i) => (
              <motion.li key={c.id} className="card cat-admin-item" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, x: -40, transition: { duration: 0.2 } }}>
                <div className="cat-admin-main">
                  <strong>{c?.name}</strong>
                  <span className="muted small">{t('cat.articles', { count: c.articleCount })}</span>
                </div>
                <div className="actions">
                  <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setForm({ open: true, category: c })} aria-label={t('cat.renameAria', { name: c.name })}>{t('common.edit')}</Button>
                  <Button variant="ghost" size="sm" className="danger-text" icon={Trash2} onClick={() => setToDelete(c)} aria-label={t('cat.deleteAria', { name: c.name })} />
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <Modal open={form.open} onClose={() => setForm({ open: false, category: null })} title={form.category ? t('cat.formEdit') : t('cat.formAdd')}>
        {form.open && <CategoryForm key={form.category?.id ?? 'new'} category={form.category} onClose={() => setForm({ open: false, category: null })} onSaved={() => { setForm({ open: false, category: null }); load(); }} />}
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={t('cat.deleteTitle')}
        message={toDelete ? t('cat.deleteMessage', { name: toDelete.name, count: toDelete.articleCount }) : ''}
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
