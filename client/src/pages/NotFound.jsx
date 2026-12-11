import { t } from '../texts';
import { ArrowLeft } from 'lucide-react';
import { LinkButton } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';

export default function NotFound() {
  return (
    <div className="container" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
      <EmptyState title={t('notFound.title')} text={t('notFound.text')}>
        <LinkButton to="/" icon={ArrowLeft}>{t('common.backHome')}</LinkButton>
      </EmptyState>
    </div>
  );
}
