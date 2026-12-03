// Service Worker for Unflagged Operation PWA
const CACHE_NAME = 'unflagged-op-v3';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
];

// Do not activate a new version while a save is in progress: the client posts 'skip-waiting' when it is safe.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache the main page or /api/* — always fetch fresh to prevent stale versions.
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname === '/' || url.pathname === '/index.html') {
    return;
  }

  event.respondWith(
    fetch(event.request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200) {
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
      }
      return networkResponse;
    }).catch(() => caches.match(event.request))
  );
});

// A push that arrives while the app is closed (or in the background) is shown here;
// without this handler the phone receives it but shows nothing and makes no sound.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_e) {
    data = { notification: { title: 'Unflagged Operation', body: event.data ? event.data.text() : '' } };
  }
  // Server sends the standard shape { web_push: 8030, notification: {...} }.
  const n = data.notification || data;
  const extra = n.data || {};
  const urgent = Boolean(extra.urgent || n.require_interaction);
  const options = {
    body: String(n.body || ''),
    tag: n.tag || undefined,
    renotify: true,
    requireInteraction: urgent,
    silent: false,
    lang: n.lang || 'ar',
    dir: n.dir || 'rtl',
    icon: 'icon.svg',
    badge: 'icon.svg',
    vibrate: urgent ? [400, 120, 400, 120, 400] : [200, 100, 200],
    data: { navigate: n.navigate || '', open: extra.open || null },
  };
  const jobs = [self.registration.showNotification(String(n.title || 'Unflagged Operation'), options)];
  const badge = Number(n.app_badge);
  if (self.navigator && self.navigator.setAppBadge && !isNaN(badge)) {
    jobs.push((badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  event.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const scope = self.registration.scope;
  const url = typeof data.navigate === 'string' && data.navigate.indexOf(scope) === 0 ? data.navigate : scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.indexOf(scope) === 0 && 'focus' in client) {
          client.postMessage({ uo: 'open', target: data.open });
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

// The browser renewed the notification address while the app was closed: subscribe again and tell the server.
self.addEventListener('pushsubscriptionchange', (event) => {
  const old = event.oldSubscription;
  event.waitUntil((async () => {
    try {
      const sub = event.newSubscription
        || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old?.options?.applicationServerKey });
      if (!old || !sub) return;
      await fetch('/api/push/rotate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldEndpoint: old.endpoint, subscription: sub.toJSON() }),
      });
    } catch { /* ignore */ }
  })());
});
