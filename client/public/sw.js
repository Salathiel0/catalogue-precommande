// Service worker : affiche les notifications système (téléphone, ordinateur), même quand le site est fermé,
// et ouvre la bonne page quand on touche la notification.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Notification', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    (async () => {
      // Site ouvert et affiché à l'écran : il montre déjà la notification (bandeau + son), pas de doublon
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const visible = windows.some((c) => c.visibilityState === 'visible' && c.focused);
      if (visible && data.type !== 'TEST') return;
      await self.registration.showNotification(data.title || 'Notification', {
        body: data.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        tag: data.tag || (data.id ? `n-${data.id}` : undefined),
        renotify: true,
        timestamp: Date.now(),
        data: { url: data.url || '/', id: data.id },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // Un onglet du site est déjà ouvert : on l'affiche et il va sur la page concernée
      const existing = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        existing.postMessage({ type: 'notification-click', url: target, id: event.notification.data?.id });
        return;
      }
      await self.clients.openWindow(target);
    })()
  );
});

// Abonnement renouvelé par le navigateur : les pages ouvertes le renverront au serveur
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((ws) => ws.forEach((c) => c.postMessage({ type: 'push-resubscribe' })))
  );
});
