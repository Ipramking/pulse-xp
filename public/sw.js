// PULSE XP Service Worker
// vite-plugin-pwa injects the precache manifest at build time:
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

const CACHE_NAME = 'pulse-v3';

// ── Install: cache shell assets + skip waiting immediately ────────────────────
// skipWaiting() means the new SW activates as soon as it finishes installing,
// without waiting for old tabs to close. Combined with the controllerchange
// listener in the app, this triggers an automatic hard-reload for everyone.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['/', '/index.html', '/pwa-192.png', '/pwa-512.png'])
    )
  );
  self.skipWaiting();
});

// ── Activate: claim all clients + clean up old caches ────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Message: allow the app to manually trigger skipWaiting ───────────────────
// This is the safety net — if for any reason skipWaiting() in install
// didn't fire, the app can send SKIP_WAITING to force the update.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ── Fetch: network-first for navigation, cache-first for assets ───────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/functions/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, clone));
          return res;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // Serve from cache and refresh in background
        event.waitUntil(
          fetch(request)
            .then((res) => caches.open(CACHE_NAME).then((c) => c.put(request, res.clone())))
            .catch(() => {})
        );
        return cached;
      }
      return fetch(request).then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, clone));
        }
        return res;
      });
    })
  );
});

// ── Push notifications ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  const data = event.data?.json().catch(() => ({})) ?? {};
  const title   = data.title   ?? 'PULSE XP';
  const options = {
    body   : data.body    ?? 'Time to get moving!',
    icon   : data.icon    ?? '/pwa-192.png',
    badge  : '/pwa-192.png',
    tag    : data.tag     ?? 'workout-reminder',
    vibrate: [200, 100, 200],
    data   : { url: data.url ?? '/' },
    actions: [
      { action: 'open',    title: 'Open App' },
      { action: 'dismiss', title: 'Dismiss'  },
    ],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// ── Notification click ────────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const target = event.notification.data?.url ?? '/';
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(target);
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      })
  );
});
