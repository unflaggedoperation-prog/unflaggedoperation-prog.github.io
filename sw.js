// Version: 2026-12-10 purge-v4 (new bytes: phones on v2/v3 install this, purge caches, take over)
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(Promise.all([
    self.clients.claim(),
    caches.keys().then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
  ]));
});

// HTML: network-first, no navigateFallback for login/exit pages.
// Never cache script.google.com.
self.addEventListener('fetch', function (event) {
  var url = event.request.url;
  if (url.indexOf('script.google.com') >= 0) return; // let browser handle
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request.url, { cache: 'no-cache' }).catch(function () {
      return caches.match(event.request).then(function (r) { return r || new Response('offline', { status: 503 }); });
    })
  );
});

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { notification: { title: 'Unflagged', body: event.data ? event.data.text() : '' } }; }
  var n = data.notification || data;
  var extra = n.data || {};
  var urgent = Boolean(extra.urgent || n.require_interaction);
  var options = {
    body: n.body || '',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    tag: extra.tag || 'uo',
    renotify: urgent,
    requireInteraction: urgent,
    vibrate: urgent ? [200, 100, 200] : [100],
    data: extra
  };
  event.waitUntil(self.registration.showNotification(n.title || 'Unflagged', options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    if (cs.length) { cs[0].focus(); return; }
    return clients.openWindow('/');
  }));
});
