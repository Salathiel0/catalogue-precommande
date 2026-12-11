// Inscription CLIENT uniquement (les comptes admin sont créés dans le code, jamais ici)
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { t } from '../texts';
import { Phone, UserPlus, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { codeText, errorText, fieldErrors } from '../lib/errors';
import { validatePassword, validatePhone } from '../lib/validators';
import StrengthMeter from '../components/StrengthMeter';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import AuthShell from './AuthShell';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ lastName: '', firstName: '', phone: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const validate = () => {
    const er = {};
    if (!form.lastName.trim()) er.lastName = codeText('last_name_required');
    if (!form.firstName.trim()) er.firstName = codeText('first_name_required');
    const phoneCode = validatePhone(form.phone);
    if (phoneCode) er.phone = codeText(phoneCode);
    const pwCode = validatePassword(form.password);
    if (pwCode) er.password = codeText(pwCode);
    if (!form.confirmPassword) er.confirmPassword = codeText('confirm_required');
    else if (form.confirmPassword !== form.password) er.confirmPassword = codeText('password_mismatch');
    return er;
  };

  const phoneOk = form.phone && !validatePhone(form.phone);

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    setLoading(true);
    try {
      await register({ ...form, lastName: form.lastName.trim(), firstName: form.firstName.trim() });
      toast.success(t('auth.welcomeNew'), { duration: 4000 });
      navigate('/catalog', { replace: true }); // direction l'espace client
    } catch (err) {
      if (err.status === 409) setErrors({ phone: errorText(err) });
      else setErrors(fieldErrors(err));
      toast.error(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={<>{t('auth.hasAccount')} <Link to="/login">{t('auth.loginCta')}</Link></>}
    >
      <form onSubmit={submit} className="stack" noValidate>
        <div className="grid-2">
          <Field label={t('auth.lastName')} icon={UserRound} autoComplete="family-name" value={form.lastName} onChange={set('lastName')} error={errors.lastName} maxLength={60} />
          <Field label={t('auth.firstName')} autoComplete="given-name" value={form.firstName} onChange={set('firstName')} error={errors.firstName} maxLength={60} />
        </div>
        <Field label={t('auth.whatsapp')} icon={Phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="+225 07 00 00 00 00" hint={phoneOk ? t('auth.phoneOk') : t('auth.phoneHint')} value={form.phone} onChange={set('phone')} error={errors.phone} />
        <div className="stack" style={{ gap: '0.6rem' }}>
          <Field label={t('auth.password')} type="password" autoComplete="new-password" placeholder={t('auth.passwordNewPlaceholder')} value={form.password} onChange={set('password')} error={errors.password} />
          <StrengthMeter password={form.password} />
        </div>
        <Field label={t('auth.confirmPassword')} type="password" autoComplete="new-password" placeholder={t('auth.confirmPlaceholder')} value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
        <Button type="submit" size="lg" block loading={loading} icon={UserPlus}>{t('auth.registerSubmit')}</Button>
      </form>
    </AuthShell>
  );
}
