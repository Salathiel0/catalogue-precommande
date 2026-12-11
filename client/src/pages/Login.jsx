import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { t } from '../texts';
import { LogIn, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { codeText, errorText, fieldErrors } from '../lib/errors';
import { homeFor } from '../components/layout/RouteGuards';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import AuthShell from './AuthShell';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ phone: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const validate = () => {
    const er = {};
    if (form.phone.replace(/\D/g, '').length < 6) er.phone = codeText('phone_required');
    if (!form.password) er.password = codeText('password_required');
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    setLoading(true);
    try {
      const user = await login(form.phone, form.password);
      toast.success(t('auth.welcomeBack'));
      // Retour à la page demandée avant la connexion, si elle correspond au rôle
      const from = location.state?.from?.pathname;
      const allowed = from && (user.role === 'ADMIN' ? from.startsWith('/admin') : !from.startsWith('/admin'));
      navigate(allowed ? from : homeFor(user), { replace: true });
    } catch (err) {
      // Numéro inconnu ou mot de passe faux : même message (le serveur ne dit pas quels numéros ont un compte)
      if (err.status === 401) setErrors({ password: errorText(err) });
      else setErrors(fieldErrors(err));
      toast.error(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={<>{t('auth.noAccount')} <Link to="/register">{t('auth.registerCta')}</Link></>}
    >
      <form onSubmit={submit} className="stack" noValidate>
        <Field label={t('auth.whatsapp')} icon={Phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="+225 07 00 00 00 00" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <Field label={t('auth.password')} type="password" autoComplete="current-password" placeholder={t('auth.passwordPlaceholder')} value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" size="lg" block loading={loading} icon={LogIn}>{t('auth.loginCta')}</Button>
      </form>
    </AuthShell>
  );
}
