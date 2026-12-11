// Fast page helper, version beaa14f32390. Built by apps-script/build-fast.mjs: do not edit by hand.
'use strict';
var VERSION = "beaa14f32390";
var CACHE = 'uo-fast-' + VERSION;
var FONTS = 'uo-fast-fonts';
var FILES = ["apple-touch-icon.png","assets/AlertsView-CHA3G5Py.js","assets/AppDialogHost-CtsPLQ_2.js","assets/AuditLogView-DIWvxWL1.js","assets/BackupView-PmWa5Hma.js","assets/BranchesView-BrCm1MjC.js","assets/BulkBar-Dwga_J_c.js","assets/CashierView-DqoQmRDl.js","assets/ChangePasswordModal-DX4FktmV.js","assets/ChatPanel-C-WyaCEV.js","assets/CommentThread-B_mOkaWC.js","assets/CompensationView-DRSBQ-Pa.js","assets/DashArt-Bu0REw6V.js","assets/DateField-CqWfvWRZ.js","assets/EmployeeDrinksView-iIi7b6QG.js","assets/EmptyState-CuOn-kIX.js","assets/ExpensesView-8mqbrZ-N.js","assets/FileButton-COwzKYxw.js","assets/FollowupCenterView-g_JugTIG.js","assets/GuestApproval-DK31LcLc.js","assets/ImportDialog-CLbvNmM5.js","assets/ImportView-h15pM6U3.js","assets/InventoryView-SIMqyfOg.js","assets/LoginModal-DUhf3X1Z.js","assets/MenuOrderView-Bj45QLGa.js","assets/OperationsRegisterView-CaMASBdr.js","assets/Paging-BlmD9aSR.js","assets/ProductLabel-v925FCfG.js","assets/ProductManagementView-DlvE9_pk.js","assets/PushSetup-0k8ZgIC6.js","assets/ReceivingView-2NjEBrGu.js","assets/RecipesView-Bx1rjdDv.js","assets/RecordEdit-DsvOgIh7.js","assets/ReportEmailModal-BTgqZV2-.js","assets/ReportsView-Y2kxmYs-.js","assets/ReturnsView-BIE45d22.js","assets/SalesView-DAM4hneN.js","assets/StatusBadge-DfLQwU-K.js","assets/StockBalancesView-BYQ5CO8T.js","assets/SupplierPicker-D8ll6Cau.js","assets/SuppliersView-Dr9FgM-B.js","assets/TasksView-cOiLUmJL.js","assets/UserManagementView-DwMNr05L.js","assets/WarehouseView-3pI8wYFm.js","assets/WasteView-CzfcHjrP.js","assets/api-I968NCPW.js","assets/app-wLv24uct.js","assets/arrow-right-CpicuRFJ.js","assets/browser-BZ2GMBKG.js","assets/browser-DBhiw48S.js","assets/browser-DeYFx1Eg.js","assets/calculations-0sLUWsIQ.js","assets/calendar-BzvoHWox.js","assets/clock-cWJar-R-.js","assets/copy-Dog9_FXb.js","assets/countable-DcIYxkmG.js","assets/createLucideIcon-D2DMcTYK.js","assets/csv-CTc_JGAM.js","assets/documentScanner-CCTf67T9.js","assets/excelExport-8Ign1ttj.js","assets/file-up-DlcD8n2e.js","assets/folder-open-BUcRQnMv.js","assets/history-B2ssw3Kk.js","assets/html2canvas-Bw0OShmD.js","assets/importFile-B2_X2x9x.js","assets/itemPicker-vIHEfNcs.js","assets/jspdf.es.min-Y2Tk1iJi.js","assets/jsx-runtime-C3cWAN_r.js","assets/lock-Cb9e04Yf.js","assets/main-80r-KFS_.css","assets/nameKeys-BLtT-AL_.js","assets/pdf-extras-Gxv9UHE7.js","assets/pencil-IKXac5gK.js","assets/photoCapture-Bhq6XuZg.js","assets/plus-Dsp93nKd.js","assets/polish-DzsXhJHs.js","assets/preload-helper-khBccGFq.js","assets/productFlags-CiDD1wX_.js","assets/productName-Bfw_4J_U.js","assets/reportColumns-xq-ZEJKB.js","assets/rolldown-runtime-XKyaHtl9.js","assets/rotate-ccw-Bztz8V6P.js","assets/search-Du4OTZ05.js","assets/sellable-QmHVsZIg.js","assets/stamp-Du04lpzs.js","assets/translations-Bd99PRGN.js","assets/translations.en-Bq-vqGR4.js","assets/triangle-alert-CiEe1D_C.js","assets/upload-DGWUq8-z.js","assets/usePagedList-CNZssQqJ.js","assets/user-B1-5BzMK.js","badge-72.png","exited.html","exited.js","favicon-32.png","favicon.svg","icon-192.png","icon-512.png","icon-maskable-192.png","icon-maskable-512.png","index.html","manifest.webmanifest","config.js"];
var ENTRY = "assets/app-wLv24uct.js";
var BASE = new URL('./', self.location).href;

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(FILES.map(function (f) { return new Request(new URL(f, BASE).href, { cache: 'reload' }); })).then(function () {
      // GitHub's servers may still hand out the older page for a few minutes: a mixed set is never installed
      // (it is tried again at the next check).
      return Promise.all([cache.match(BASE + 'index.html'), cache.match(BASE + 'config.js')]);
    }).then(function (hits) {
      return Promise.all([hits[0].text(), hits[1].text()]);
    }).then(function (texts) {
      if (texts[0].indexOf(ENTRY) < 0 || texts[1].indexOf(VERSION) < 0) {
        return caches.delete(CACHE).then(function () { throw new Error('mixed versions, try later'); });
      }
    });
  }).then(function () {
    // The very first install has no older page to disturb.
    if (!self.registration.active) return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('uo-fast-') === 0 && k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'skip-waiting') self.skipWaiting();
});

function fromCache(request, key) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(key || request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      // Missing (another page of this site may have cleared the caches): fetch it and keep it again.
      return fetch(request).then(function (response) {
        if (response.ok) cache.put(key || request, response.clone());
        return response;
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(caches.open(FONTS).then(function (cache) {
      return cache.match(request).then(function (hit) {
        var fresh = fetch(request).then(function (response) { if (response.ok || response.type === 'opaque') cache.put(request, response.clone()); return response; });
        if (hit) { fresh.catch(function () {}); return hit; }
        return fresh;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin || url.href.indexOf(BASE) !== 0) return;
  if (request.mode === 'navigate') {
    event.respondWith(fromCache(new Request(BASE + 'index.html'), BASE + 'index.html').catch(function () { return fetch(request); }));
    return;
  }
  event.respondWith(fromCache(request).catch(function () { return fetch(request); }));
});

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { notification: { title: 'Unflagged', body: event.data ? event.data.text() : '' } }; }
  var n = data.notification || data;
  var extra = n.data || {};
  var urgent = Boolean(extra.urgent || n.require_interaction);
  event.waitUntil(self.registration.showNotification(n.title || 'Unflagged', {
    body: n.body || '',
    icon: BASE + 'icon-192.png',
    badge: BASE + 'badge-72.png',
    tag: n.tag || extra.tag || 'uo',
    renotify: urgent,
    requireInteraction: urgent,
    vibrate: urgent ? [200, 100, 200] : [100],
    data: extra
  }));
  var badge = Number(n.app_badge);
  if (badge >= 0 && self.navigator && self.navigator.setAppBadge) {
    try { (badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge()).catch(function () {}); } catch (e) {}
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var open = (event.notification.data || {}).open;
  var target = BASE + (open && open.tab ? '?open=' + encodeURIComponent(JSON.stringify(open)) : '');
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(BASE) === 0 && 'navigate' in list[i]) {
        return list[i].focus().then(function (c) { return open && open.tab ? c.navigate(target) : c; });
      }
    }
    return self.clients.openWindow(target);
  }));
});
