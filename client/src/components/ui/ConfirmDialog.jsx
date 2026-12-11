// Boîte de confirmation (suppression, vidage du panier…)
import { t } from '../../texts';
import Modal from './Modal';
import Button from './Button';

export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, loading = false, danger = true }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="muted" style={{ margin: 0 }}>{message}</p>
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose} disabled={loading}>{t('common.cancel')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel || t('common.confirm')}</Button>
      </div>
    </Modal>
  );
}
