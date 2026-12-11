// Espace compte : infos, changement de mot de passe, déconnexion
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../texts';
import { CalendarDays, KeyRound, LogOut, Phone, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, setToken } from '../lib/api';
import { codeText, errorText } from '../lib/errors';
import { displayName, formatDate, formatPhone } from '../lib/format';
import { validatePassword } from '../lib/validators';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import StrengthMeter from '../components/StrengthMeter';

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!form.currentPassword) er.currentPassword = codeText('password_required');
    const code = validatePassword(form.newPassword);
    if (code) er.newPassword = codeText(code);
    if (form.confirm !== form.newPassword) er.confirm = codeText('password_mismatch');
    setErrors(er);
    if (Object.keys(er).length) return;

    setSaving(true);
    try {
      // Le serveur déconnecte les autres appareils et renvoie un nouveau jeton pour celui-ci
      const { token } = await api.patch('/api/auth/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      if (token) setToken(token);
      toast.success(t('profile.passwordChanged'));
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      if (err.status === 401) setErrors({ currentPassword: errorText(err) });
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success(t('common.seeYou'));
    navigate('/', { replace: true });
  };

  return (
    <div className="page narrow">
      <h1 className="page-title">{t('profile.title')}</h1>

      <section className="card pad">
        <h2 className="h-sm">{t('profile.info')}</h2>
        <ul className="info-list">
          <li><UserRound size={20} aria-hidden /><div><strong>{t('profile.name')}</strong><span>{displayName(user)}</span></div></li>
          <li><Phone size={20} aria-hidden /><div><strong>{t('auth.whatsapp')}</strong><span>{formatPhone(user.phone)}</span></div></li>
          <li><CalendarDays size={20} aria-hidden /><div><strong>{t('profile.since')}</strong><span>{formatDate(user.createdAt)}</span></div></li>
        </ul>
      </section>

      <section className="card pad">
        <h2 className="h-sm">{t('profile.changePassword')}</h2>
        <form onSubmit={submit} className="stack" noValidate>
          <Field label={t('profile.currentPassword')} type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
          <div className="stack" style={{ gap: '0.6rem' }}>
            <Field label={t('profile.newPassword')} type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
            <StrengthMeter password={form.newPassword} />
          </div>
          <Field label={t('profile.confirmNew')} type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
          <div><Button type="submit" icon={KeyRound} loading={saving}>{t('profile.save')}</Button></div>
        </form>
      </section>

      <Button variant="ghost" icon={LogOut} onClick={handleLogout}>{t('nav.logout')}</Button>
    </div>
  );
}
