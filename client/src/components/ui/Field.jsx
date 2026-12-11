// Champ de formulaire : label visible, aide, message d'erreur, icône, œil pour les mots de passe
import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { t } from '../../texts';

export default function Field({ label, error, hint, as = 'input', icon: Icon, type = 'text', children, className = '', ...rest }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const common = { id, 'aria-invalid': !!error, 'aria-describedby': describedBy, ...rest };

  let control;
  if (as === 'textarea') control = <textarea className="textarea" {...common} />;
  else if (as === 'select') control = <select className="select" {...common}>{children}</select>;
  else if (isPassword)
    control = (
      <div className="input-wrap">
        <input className="input" type={show ? 'text' : 'password'} {...common} />
        <button type="button" className="toggle-eye" onClick={() => setShow((s) => !s)} aria-label={show ? t('common.hidePassword') : t('common.showPassword')}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    );
  else if (Icon)
    control = (
      <div className="input-icon">
        <Icon size={18} aria-hidden />
        <input className="input" type={type} {...common} />
      </div>
    );
  else control = <input className="input" type={type} {...common} />;

  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      {label && <label htmlFor={id}>{label}</label>}
      {control}
      {error ? <span id={`${id}-err`} className="error" role="alert">{error}</span> : hint ? <span id={`${id}-hint`} className="hint">{hint}</span> : null}
    </div>
  );
}
