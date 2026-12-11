// Bouton animé (scale au tap, glow au survol via CSS). `loading` affiche un spinner et désactive le bouton.
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const MotionLink = motion.create(Link);

const classes = ({ variant = 'primary', size, block, className = '' }) =>
  ['btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className].filter(Boolean).join(' ');

export default function Button({ variant, size, block, loading = false, icon: Icon, className, children, disabled, type = 'button', ...rest }) {
  return (
    <motion.button
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      className={classes({ variant, size, block, className })}
      disabled={disabled || loading}
      type={type}
      {...rest}
    >
      {loading ? <Loader2 size={18} className="spin" aria-hidden /> : Icon && <Icon size={18} aria-hidden />}
      {children}
    </motion.button>
  );
}

// Même rendu, mais c'est un lien de navigation
export function LinkButton({ variant, size, block, icon: Icon, className, children, ...rest }) {
  return (
    <MotionLink whileTap={{ scale: 0.96 }} className={classes({ variant, size, block, className })} {...rest}>
      {Icon && <Icon size={18} aria-hidden />}
      {children}
    </MotionLink>
  );
}
