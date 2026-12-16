// Centre de notifications du site.
//  - Temps réel (Server-Sent Events) avec rattrapage toutes les 30 s : cloche, bandeau « Voir » et son.
//  - Notifications système (téléphone, ordinateur), même site fermé : voir lib/push.js et public/sw.js.
//  - Nombre de non lues dans le titre de l'onglet, ex. « (3) Ma boutique ».
// Le flux SSE passe par fetch (et non EventSource) pour envoyer le jeton dans l'en-tête Authorization.
// Le flux transmet aussi l'ordre de déconnexion quand le compte se connecte sur un autre appareil.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, apiUrl, getToken } from '../lib/api';
import { useAuth } from './AuthContext';
import { playNotificationAlert, unlockSoundOnFirstGesture } from '../lib/notifySound';
import { disablePush, enablePush, pushState, registerServiceWorker, sendTestPush, syncPush } from '../lib/push';
import NotificationToast from '../components/NotificationToast';

const NotificationContext = createContext(null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LIMIT = 30;

// Texte court d'une notification (titre + détail)
export const notificationText = (n) => [n.title, n.body].filter(Boolean).join(' — ') || n.message;

unlockSoundOnFirstGesture();
registerServiceWorker();

export function NotificationProvider({ children }) {
  const { user, sessionEnded } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0); // augmente à chaque notification reçue : les pages s'en servent pour se rafraîchir
  const [push, setPush] = useState('unsupported'); // état des notifications système sur cet appareil
  const seen = useRef(new Set());
  // Compteur de modifications : une mise à jour automatique lancée AVANT une action (lecture, suppression…)
  // ne doit pas écraser l'écran avec des données plus anciennes
  const changes = useRef(0);
  const loadedOnce = useRef(false);

  const markRead = useCallback(async (id) => {
    changes.current += 1;
    let wasUnread = false;
    setItems((prev) => prev.map((n) => {
      if (n.id !== id) return n;
      wasUnread = !n.read;
      return { ...n, read: true };
    }));
    if (wasUnread) setUnread((u) => Math.max(0, u - 1));
    try {
      await api.patch(`/api/notifications/${id}/read`);
    } catch {
      /* la prochaine mise à jour corrigera */
    }
    setTick((x) => x + 1);
  }, []);

  // Ouvre la page concernée (commande, article, client…) et marque la notification comme lue
  const openNotification = useCallback((n) => {
    if (!n.read) markRead(n.id);
    if (n.url) navigate(n.url);
  }, [markRead, navigate]);

  const showToast = useCallback((n) => {
    toast.custom((tt) => <NotificationToast toastObj={tt} n={n} onOpen={() => { toast.dismiss(tt.id); openNotification(n); }} />, { id: `n-${n.id}`, duration: 7000 });
  }, [openNotification]);

  const load = useCallback(async () => {
    const startedAt = changes.current;
    try {
      const r = await api.get('/api/notifications', { limit: LIMIT });
      if (changes.current !== startedAt) return; // des données plus récentes sont déjà affichées : on ignore cette réponse
      // Notifications arrivées pendant une coupure du temps réel : alerte aussi (pas au premier chargement)
      const fresh = r.items.filter((n) => !n.read && !seen.current.has(n.id));
      if (loadedOnce.current && fresh.length) {
        playNotificationAlert(fresh[0].id);
        showToast(fresh[0]);
        setTick((x) => x + 1);
      }
      loadedOnce.current = true;
      r.items.forEach((n) => seen.current.add(n.id));
      setItems(r.items);
      setUnread(r.unreadCount);
    } catch {
      /* hors ligne : on réessaiera */
    }
  }, [showToast]);

  // Chargement initial + rattrapage régulier (au cas où le flux temps réel serait coupé par un proxy)
  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      seen.current = new Set();
      loadedOnce.current = false;
      return undefined;
    }
    load();
    const timer = setInterval(load, 30000);
    const onVisible = () => document.visibilityState === 'visible' && load(); // retour sur l'onglet : tout de suite à jour
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Notifications système : état de l'appareil, et réabonnement automatique après la connexion
  const refreshPush = useCallback(() => pushState().then(setPush).catch(() => setPush('unsupported')), []);
  useEffect(() => {
    if (!user) return;
    syncPush().finally(refreshPush);
  }, [user?.id, refreshPush]); // eslint-disable-line react-hooks/exhaustive-deps

  // Messages du service worker : notification système touchée alors qu'un onglet était ouvert, abonnement renouvelé
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (e) => {
      if (e.data?.type === 'notification-click' && e.data.url) {
        const url = new URL(e.data.url);
        if (e.data.id) markRead(e.data.id);
        navigate(url.pathname + url.search);
      }
      if (e.data?.type === 'push-resubscribe') syncPush().finally(refreshPush);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [markRead, navigate, refreshPush]);

  // Nombre de non lues dans le titre de l'onglet (réappliqué si une page change le titre)
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(/^\(\d+\+?\)\s/, '');
      const next = unread > 0 ? `(${unread > 99 ? '99+' : unread}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    const el = document.querySelector('title');
    if (!el) return undefined;
    const obs = new MutationObserver(apply);
    obs.observe(el, { childList: true });
    return () => obs.disconnect();
  }, [unread]);

  // Flux temps réel
  useEffect(() => {
    if (!user) return undefined;
    const controller = new AbortController();
    let stopped = false;

    const onNotification = (n) => {
      if (seen.current.has(n.id)) return;
      seen.current.add(n.id);
      changes.current += 1;
      setItems((prev) => [n, ...prev].slice(0, LIMIT));
      setUnread((u) => u + 1);
      setTick((x) => x + 1);
      showToast(n);
      playNotificationAlert(n.id);
    };

    async function connect() {
      let wait = 2000;
      while (!stopped) {
        try {
          const usedToken = getToken();
          const res = await fetch(apiUrl('/api/notifications/stream'), { headers: { Authorization: `Bearer ${usedToken}` }, signal: controller.signal });
          // Le jeton de ce flux n'est plus celui du navigateur (reconnexion dans un autre onglet) : on rouvre le flux, sans déconnecter
          const stale = () => usedToken !== getToken();
          if (res.status === 401) {
            const body = await res.json().catch(() => ({}));
            if (stale()) continue;
            stopped = true;
            sessionEnded(body.code);
            return;
          }
          if (!res.ok || !res.body) throw new Error('stream');
          wait = 2000;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let end;
            while ((end = buffer.indexOf('\n\n')) >= 0) {
              const block = buffer.slice(0, end);
              buffer = buffer.slice(end + 2);
              const data = block.split('\n').find((l) => l.startsWith('data: '));
              // Compte connecté sur un autre appareil (ou déconnecté ailleurs) : cette session se ferme
              if (block.includes('event: logout') && !stale()) {
                let reason = 'session_replaced';
                try {
                  reason = JSON.parse(data.slice(6)).reason || reason;
                } catch {
                  /* raison par défaut */
                }
                stopped = true;
                sessionEnded(reason);
                return;
              }
              if (block.includes('event: notification') && data) {
                try {
                  onNotification(JSON.parse(data.slice(6)));
                } catch {
                  /* bloc incomplet : ignoré */
                }
              }
            }
          }
        } catch {
          if (stopped || controller.signal.aborted) return;
        }
        if (stopped) return;
        await sleep(wait);
        wait = Math.min(wait * 2, 30000); // reconnexion de plus en plus espacée
      }
    }
    connect();
    return () => {
      stopped = true;
      controller.abort();
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const markAllRead = useCallback(async () => {
    changes.current += 1;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      await api.patch('/api/notifications/read-all');
    } catch {
      load();
    }
    setTick((x) => x + 1);
  }, [load]);

  const remove = useCallback(async (id) => {
    changes.current += 1;
    let wasUnread = false;
    setItems((prev) => prev.filter((n) => {
      if (n.id === id) wasUnread = !n.read;
      return n.id !== id;
    }));
    if (wasUnread) setUnread((u) => Math.max(0, u - 1));
    try {
      await api.del(`/api/notifications/${id}`);
    } catch {
      load();
    }
  }, [load]);

  const clearRead = useCallback(async () => {
    changes.current += 1;
    setItems((prev) => prev.filter((n) => !n.read));
    const r = await api.del('/api/notifications/read');
    setTick((x) => x + 1);
    return r.deleted;
  }, []);

  const turnPushOn = useCallback(async () => {
    const state = await enablePush();
    setPush(state);
    return state;
  }, []);
  const turnPushOff = useCallback(async () => {
    setPush(await disablePush());
  }, []);

  const value = useMemo(
    () => ({ items, unread, tick, markRead, markAllRead, remove, clearRead, openNotification, push, turnPushOn, turnPushOff, refreshPush, sendTestPush }),
    [items, unread, tick, markRead, markAllRead, remove, clearRead, openNotification, push, turnPushOn, turnPushOff, refreshPush]
  );
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export const useNotifications = () => useContext(NotificationContext);
