/* GeckoHub.Id Auction Watch Service Worker for Web Push Notifications */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'GeckoHub.Id',
    body: 'Ada pembaruan pada lelang yang sedang Anda pantau.',
    url: '/',
    tag: 'geckohub-auction-watch'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...(parsed || {})
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  const options = {
    body: payload.body,
    icon: '/assets/aistudio/IMG-20260813-WA0020_2__c26664e7.jpg',
    badge: '/assets/aistudio/IMG-20260813-WA0020_2__c26664e7.jpg',
    tag: payload.tag || 'geckohub-auction-watch',
    renotify: true,
    data: {
      url: payload.url || '/',
      geckoId: payload.geckoId || null,
      notificationId: payload.notificationId || null
    }
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || 'GeckoHub.Id', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
