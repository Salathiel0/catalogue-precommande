import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '../../texts';

export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label={t('common.pagination')}>
      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label={t('common.prevPage')}>
        <ChevronLeft size={18} />
      </button>
      <span className="muted" aria-live="polite">{t('common.pageOf', { page, pages })}</span>
      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label={t('common.nextPage')}>
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
