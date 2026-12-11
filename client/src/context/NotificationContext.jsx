// Notifications en temps réel (Server-Sent Events) avec rattrapage par interrogation toutes les 30 s.
// Le flux SSE passe par fetch (et non EventSource) pour pouvoir envoyer le jeton dans l'en-tête Authorization.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, apiUrl, getToken } from '../lib/api';
import { useAuth } from './AuthContext';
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

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0); // augmente à chaque notification reçue : les pages s'en servent pour se rafraîchir
  const seen = useRef(new Set());
  // Compteur de modifications : une mise à jour automatique lancée AVANT une action (lecture, nouvelle notification)
  // ne doit pas écraser l'écran avec des données plus anciennes
  const changes = useRef(0);

  const load = useCallback(async () => {
    const startedAt = changes.current;
    try {
      const r = await api.get('/api/notifications', { limit: 30 });
      if (changes.current !== startedAt) return; // des données plus récentes sont déjà affichées : on ignore cette réponse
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
    };

    async function connect() {
      let wait = 2000;
      while (!stopped) {
        try {
          const res = await fetch(apiUrl('/api/notifications/stream'), { headers: { Authorization: `Bearer ${getToken()}` }, signal: controller.signal });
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
