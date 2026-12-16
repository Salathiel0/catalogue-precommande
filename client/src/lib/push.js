// Notifications système (téléphone, ordinateur) : abonnement de CET appareil, même site fermé.
// Fonctionne sur Android (Chrome, Edge, Firefox, Samsung), ordinateur (Chrome, Edge, Firefox, Safari)
// et iPhone / iPad (iOS 16.4+) une fois le site ajouté à l'écran d'accueil.
import { api } from './api';

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

export const pushSupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

let registration = null;
export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return null;
  if (!registration) registration = navigator.serviceWorker.register('/sw.js').catch(() => null);
  return registration;
}

const toKey = (base64) => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const sameKey = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// État pour l'interface :
//  'unsupported' | 'ios-install' (iPhone : ajouter à l'écran d'accueil d'abord) | 'denied' (bloquées dans le navigateur)
//  | 'off' (pas encore activées) | 'on' (activées sur cet appareil)
export async function pushState() {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await registerServiceWorker();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

async function sendSubscription(sub) {
  const json = sub.toJSON();
  await api.post('/api/notifications/push/subscribe', { endpoint: json.endpoint, keys: json.keys });
}

async function subscribe() {
  const reg = await registerServiceWorker();
  if (!reg) throw new Error('sw');
  await navigator.serviceWorker.ready;
  const { publicKey } = await api.get('/api/notifications/push/key');
  const key = toKey(publicKey);
  let sub = await reg.pushManager.getSubscription();
  // Clé du serveur changée (base neuve, nouvel hébergement) : l'ancien abonnement ne marcherait plus, on le refait
  const used = sub?.options?.applicationServerKey;
  if (sub && used && !sameKey(new Uint8Array(used), key)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await sendSubscription(sub);
  return sub;
}

// Activation à la demande de l'utilisateur (doit être appelée pendant un clic)
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  await subscribe();
  return 'on';
}

export async function disablePush() {
  const reg = await registerServiceWorker();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.post('/api/notifications/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return 'off';
}

// Après la connexion : si l'appareil avait déjà accepté les notifications, on le réabonne sans rien demander
export async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  try {
    await subscribe();
  } catch {
    /* hors ligne ou service indisponible : on réessaiera à la prochaine ouverture */
  }
}

export const sendTestPush = () => api.post('/api/notifications/push/test');
