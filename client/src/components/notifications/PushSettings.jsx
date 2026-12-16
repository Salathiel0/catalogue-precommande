// Notifications sur cet appareil (téléphone, ordinateur), même site fermé : état, activation, test.
// compact : petit bandeau pour la cloche (seulement s'il y a quelque chose à faire).
import { useState } from 'react';
import { BellOff, BellRing, Send, Smartphone } from 'lucide-react';
import toast from 'react-hot-toast';
import { t } from '../../texts';
import { useNotifications } from '../../context/NotificationContext';
import { isIos } from '../../lib/push';
import Button from '../ui/Button';

export default function PushSettings({ compact = false }) {
  const { push, turnPushOn, turnPushOff, sendTestPush } = useNotifications();
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch {
      toast.error(t('push.failed'));
    } finally {
      setBusy(false);
    }
  };
  const enable = () => run(async () => {
    const state = await turnPushOn();
    if (state === 'on') toast.success(t('push.enabled'));
    else if (state === 'denied') toast.error(t('push.deniedToast'), { duration: 6000 });
  });
  const test = () => run(async () => {
    await sendTestPush();
    toast(t('push.testSent'));
  });

  if (compact) {
    if (push !== 'off' && push !== 'ios-install') return null;
    return (
      <div className="push-banner">
        <BellRing size={18} aria-hidden />
        <span>{push === 'ios-install' ? t('push.iosInstallShort') : t('push.bannerText')}</span>
        {push === 'off' && <Button size="sm" variant="primary" loading={busy} onClick={enable}>{t('push.enable')}</Button>}
      </div>
    );
  }

  const info = {
    on: [BellRing, 'success', t('push.onTitle'), t('push.onText')],
    off: [BellOff, 'neutral', t('push.offTitle'), t('push.offText')],
    denied: [BellOff, 'danger', t('push.deniedTitle'), isIos() ? t('push.deniedIos') : t('push.deniedText')],
    'ios-install': [Smartphone, 'warn', t('push.iosTitle'), t('push.iosText')],
    unsupported: [BellOff, 'neutral', t('push.unsupportedTitle'), t('push.unsupportedText')],
  }[push] || [BellOff, 'neutral', t('push.unsupportedTitle'), t('push.unsupportedText')];
  const [Icon, tone, title, text] = info;

  return (
    <div className="push-settings">
      <span className={`bell-icon tone-${tone}`}><Icon size={18} aria-hidden /></span>
      <div className="push-settings-text">
        <strong>{title}</strong>
        <span className="muted small">{text}</span>
      </div>
      <div className="push-settings-actions">
        {push === 'off' && <Button variant="primary" loading={busy} icon={BellRing} onClick={enable}>{t('push.enable')}</Button>}
        {push === 'on' && (
          <>
            <Button variant="ghost" size="sm" icon={Send} loading={busy} onClick={test}>{t('push.test')}</Button>
            <Button variant="ghost" size="sm" icon={BellOff} disabled={busy} onClick={() => run(turnPushOff)}>{t('push.disable')}</Button>
          </>
        )}
      </div>
    </div>
  );
}
