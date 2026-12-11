// Apparition au scroll (une seule fois)
import { motion } from 'framer-motion';

export default function Reveal({ children, delay = 0, y = 26, className, as = 'div' }) {
  const Tag = motion[as];
  return (
    <Tag className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </Tag>
  );
}
