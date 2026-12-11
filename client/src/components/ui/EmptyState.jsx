// État vide avec illustration SVG légère
import { motion } from 'framer-motion';

export function EmptyIllustration() {
  return (
    <motion.svg className="art" viewBox="0 0 160 130" fill="none" aria-hidden initial={{ y: 6 }} animate={{ y: [6, -4, 6] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
      <ellipse cx="80" cy="118" rx="46" ry="6" fill="currentColor" opacity="0.08" />
      <path d="M38 48h84l-8 58a8 8 0 0 1-8 7H54a8 8 0 0 1-8-7l-8-58Z" fill="var(--brand-soft)" stroke="var(--brand)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M58 48V40a22 22 0 0 1 44 0v8" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="68" cy="74" r="4" fill="var(--accent)" />
      <circle cx="92" cy="74" r="4" fill="var(--accent)" />
      <path d="M70 92q10 -8 20 0" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" />
    </motion.svg>
  );
}

export default function EmptyState({ title, text, children }) {
  return (
    <div className="empty">
      <EmptyIllustration />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
