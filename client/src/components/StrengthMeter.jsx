// Barre de force du mot de passe (4 segments) + règles à respecter
import { t } from '../texts';
import { Check } from 'lucide-react';
import { passwordStrength } from '../lib/validators';

export default function StrengthMeter({ password }) {
  const { level, key } = passwordStrength(password);
  const rules = [
    { ok: password.length >= 8, label: t('auth.ruleLength') },
    { ok: /\p{L}/u.test(password) && /\d/.test(password), label: t('auth.ruleMix') },
  ];
  return (
    <div className="strength" aria-live="polite">
      <div className={`strength-bar level-${level}`} role="img" aria-label={key ? t('auth.strengthAria', { level: t(`auth.strength_${key}`) }) : t('auth.strengthEmpty')}>
        {[1, 2, 3, 4].map((i) => <span key={i} className={i <= level ? 'on' : ''} />)}
      </div>
      <div className="strength-info">
        {key ? <strong className={`strength-label level-${level}`}>{t(`auth.strength_${key}`)}</strong> : <span className="muted small">{t('auth.strengthEmpty')}</span>}
        <ul className="strength-rules">
          {rules.map((r) => (
            <li key={r.label} className={r.ok ? 'ok' : ''}>{r.ok ? <Check size={14} aria-hidden /> : <span className="rule-dot" aria-hidden />} {r.label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
