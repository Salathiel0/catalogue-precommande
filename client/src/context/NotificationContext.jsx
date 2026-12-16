// Notifications en temps réel (Server-Sent Events) avec rattrapage par interrogation toutes les 30 s.
// Le flux SSE passe par fetch (et non EventSource) pour pouvoir envoyer le jeton dans l'en-tête Authorization.
// Chaque nouvelle notification joue un carillon et une voix (« Vous avez une nouvelle notification »).
// Le flux transmet aussi l'ordre de déconnexion quand le compte se connecte sur un autre appareil.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, apiUrl, getToken } from '../lib/api';
import { useAuth } from './AuthContext';
import { playNotificationAlert, unlockSoundOnFirstGesture } from '../lib/notifySound';
import { exists, t } from '../texts';

const NotificationContext = createContext(null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Texte de la notification (repli : texte enregistré par le serveur)
export const notificationText = (n) => {
  const key = `notif.${n.type}`;
  if (!exists(key)) return n.message;
  const d = n.data || {};
  return t(key, { id: d.orderId, name: d.clientName, status: d.status ? t(`status.${d.status}`) : '' });
};

unlockSoundOnFirstGesture();

export function NotificationProvider({ children }) {
  const { user, sessionEnded } = useAuth();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0); // augmente à chaque notification reçue : les pages s'en servent pour se rafraîchir
  const seen = useRef(new Set());
  // Compteur de modifications : une mise à jour automatique lancée AVANT une action (lecture, nouvelle notification)
  // ne doit pas écraser l'écran avec des données plus anciennes
  const changes = useRef(0);

  const loadedOnce = useRef(false);
  const load = useCallback(async () => {
    const startedAt = changes.current;
    try {
      const r = await api.get('/api/notifications', { limit: 30 });
      if (changes.current !== startedAt) return; // des données plus récentes sont déjà affichées : on ignore cette réponse
      // Notifications arrivées pendant une coupure du temps réel : alerte sonore aussi (pas au premier chargement)
      const fresh = r.items.filter((n) => !n.read && !seen.current.has(n.id));
      if (loadedOnce.current && fresh.length) {
        playNotificationAlert(fresh[0].id, t('notif.voice'));
        setTick((x) => x + 1);
      }
      loadedOnce.current = true;
      r.items.forEach((n) => seen.current.add(n.id));
      setItems(r.items);
      setUnread(r.unreadCount);
    } catch {
      /* hors ligne : on réessaiera */
    }
  }, []);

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
    return () => clearInterval(timer);
  }, [user?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flux temps réel
  useEffect(() => {
    if (!user) return undefined;
    const controller = new AbortController();
    let stopped = false;

    const onNotification = (n) => {
      if (seen.current.has(n.id)) return;
      seen.current.add(n.id);
      changes.current += 1;
      setItems((prev) => [n, ...prev].slice(0, 30));
      setUnread((u) => u + 1);
      setTick((t) => t + 1);
      toast(notificationText(n), { icon: <BellRing size={18} aria-hidden />, duration: 5000 });
      playNotificationAlert(n.id, t('notif.voice'));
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

  const markRead = useCallback(async (id) => {
    changes.current += 1;
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    try {
      await api.patch(`/api/notifications/${id}/read`);
    } catch {
      load();
    }
  }, [load]);

  const markAllRead = useCallback(async () => {
    changes.current += 1;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      await api.patch('/api/notifications/read-all');
    } catch {
      load();
    }
  }, [load]);

  const value = useMemo(() => ({ items, unread, tick, markRead, markAllRead }), [items, unread, tick, markRead, markAllRead]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export const useNotifications = () => useContext(NotificationContext);
