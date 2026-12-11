// Pastilles de statut. Le changement de statut est animé (le badge « pop » quand sa valeur change).
import { motion } from 'framer-motion';
import { t } from '../../texts';
import { STATE_TONE, STATUS_TONE } from '../../lib/format';

export function Badge({ tone = 'neutral', dot = false, children, className = '' }) {
  return (
    <span className={`badge badge-${tone} ${className}`}>
      {dot && <span className="dot" aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <motion.span
      key={status}
      className={`badge badge-${STATUS_TONE[status] || 'neutral'}`}
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
    >
      <span className="dot" aria-hidden />
      {t(`status.${status}`, { defaultValue: status })}
    </motion.span>
  );
}

export function ArticleStateBadge({ state, stock }) {
  if (stock <= 0) return <Badge tone="danger">{t('state.soldOut')}</Badge>;
  return <Badge tone={STATE_TONE[state] || 'success'} dot>{t(`state.${state}`, { defaultValue: state })}</Badge>;
}
