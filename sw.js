// The background helper: shows a notification with sound when a message arrives, even with the app closed,
// keeps the number on the app icon, and opens the right screen when the notification is tapped.
// Version: 2026-12-13 launch-v8 (shell v11: light native popups)
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

// The page shell (index/exited/scan html) is kept in a cache so a launch from the icon answers at once,
// even on a slow or dead network. Other caches go (a stale page was the stuck screen); the app's address
// for renewing push (uo-config) stays.
var SHELL = 'uo-shell-v13';
var SHELL_FILES = ['index.html', 'exited.html', 'scan.html'];
var NET_WAIT = 3500; // no cached copy: wait this long for the network, then show the short message

self.addEventListener('install', function (event) {
  self.skipWaiting();
  // best effort: a failed warm-up must never block the install
  event.waitUntil(caches.open(SHELL).then(function (c) {
    return Promise.all(SHELL_FILES.map(function (f) {
      return fetch(new Request(f, { cache: 'reload' })).then(function (r) { if (r.ok) return c.put(shellKey(new URL(f, self.registration.scope).href), r); }).catch(function () {});
    }));
  }).catch(function () {}));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(Promise.all([
    self.clients.claim(),
    // The fast page (/fast/) keeps its own files in uo-fast-* caches: deleting them here wiped
    // the installed app and the new version waiting to take over, so updates never arrived.
    caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== 'uo-config' && k !== SHELL && k.indexOf('uo-fast-') !== 0; }).map(function (k) { return caches.delete(k); })); }),
    self.registration.navigationPreload ? self.registration.navigationPreload.disable().catch(function () {}) : null
  ]));
});

// One cache key per page: no query, no hash, and the folder address means index.html.
function shellKey(href) {
  var u = new URL(href);
  var p = u.pathname;
  if (p.charAt(p.length - 1) === '/') p += 'index.html';
  return u.origin + p;
}

var OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#000;color:#fff;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center" dir="rtl"><p style="font-size:20px">مفيش نت. افتح تاني لما يرجع.</p></body>';
function offlineResponse() { return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }

// Fetch a page from the network and keep a copy for the next launch.
function refresh(request, key) {
  return fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(SHELL).then(function (c) { return c.put(key, copy); }).catch(function () {});
    }
    return res;
  });
}

// Pages: a cached copy answers at once and the network renews it for the next launch (never script.google.com).
// No copy yet (first run, or just after an update): the network, but never longer than NET_WAIT.
self.addEventListener('fetch', function (event) {
  var url = event.request.url;
  if (url.indexOf('script.google.com') >= 0) return; // let browser handle
  if (event.request.mode !== 'navigate') return;
  if (url.indexOf(self.registration.scope) !== 0) return;
  var key = shellKey(url);
  event.respondWith(
    caches.open(SHELL).then(function (c) { return c.match(key); }).catch(function () { return null; }).then(function (cached) {
      var net = refresh(event.request, key);
      if (cached) {
        event.waitUntil(net.catch(function () {}));
        return cached;
      }
      var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(offlineResponse()); }, NET_WAIT); });
      return Promise.race([net.catch(offlineResponse), timeout]);
    })
  );
});

self.addEventListener('push', function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { notification: { title: 'Unflagged', body: event.data ? event.data.text() : '' } };
  }
  // The server sends the standard shape { web_push: 8030, notification: {...} }.
  var n = data.notification || data;
  var extra = n.data || {};
  // A finished sync clears the code notification still sitting on the phone (same tag): close it, show nothing.
  if (extra.clearTag) {
    var clearJobs = [self.registration.getNotifications({ tag: String(extra.clearTag) }).then(function (list) { list.forEach(function (x) { try { x.close(); } catch (e) {} }); }).catch(function () {})];
    var clearBadge = Number(n.app_badge);
    if (self.navigator && self.navigator.setAppBadge && !isNaN(clearBadge)) clearJobs.push((clearBadge > 0 ? self.navigator.setAppBadge(clearBadge) : self.navigator.clearAppBadge()).catch(function () {}));
    event.waitUntil(Promise.all(clearJobs));
    return;
  }
  var urgent = Boolean(extra.urgent || n.require_interaction);
  var options = {
    body: String(n.body || ''),
    tag: n.tag || undefined,
    renotify: Boolean(n.tag),
    requireInteraction: urgent,
    silent: false,
    lang: n.lang || 'ar',
    dir: n.dir || 'rtl',
    icon: 'icon-192.png',
    badge: 'badge-72.png',
    vibrate: urgent ? [400, 120, 400, 120, 400] : [200, 100, 200],
    data: { navigate: n.navigate || '', open: extra.open || null },
  };
  var jobs = [self.registration.showNotification(String(n.title || 'Unflagged Operation'), options)];
  var badge = Number(n.app_badge);
  if (self.navigator && self.navigator.setAppBadge && !isNaN(badge)) {
    jobs.push((badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge()).catch(function () {}));
  }
  event.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  var scope = self.registration.scope;
  var url = typeof data.navigate === 'string' && data.navigate.indexOf(scope) === 0 ? data.navigate : scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (client.url.indexOf(scope) === 0 && 'focus' in client) {
          client.postMessage({ uo: 'open', target: data.open });
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

// The phone renewed (or dropped) its notification address while the app was closed: subscribe again
// and tell the app the new address, so notifications keep coming without opening the app.
self.addEventListener('pushsubscriptionchange', function (event) {
  var old = event.oldSubscription;
  event.waitUntil((function () {
    var next = event.newSubscription
      ? Promise.resolve(event.newSubscription)
      : self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old && old.options ? old.options.applicationServerKey : undefined });
    return next.then(function (sub) {
      if (!old || !sub) return;
      return caches.open('uo-config').then(function (c) { return c.match('exec-url'); }).then(function (res) {
        return res ? res.text() : '';
      }).then(function (execUrl) {
        execUrl = String(execUrl || '').split('?')[0];
        if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(execUrl)) return;
        return fetch(execUrl, {
          method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ requests: [{ method: 'POST', path: '/api/push/rotate', body: { oldEndpoint: old.endpoint, subscription: sub.toJSON() } }] }),
        });
      });
    }).catch(function () {});
  })());
});
