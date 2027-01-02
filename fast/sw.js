// Fast page helper, version 44df4b7b56c6. Built by apps-script/build-fast.mjs: do not edit by hand.
'use strict';
var VERSION = "44df4b7b56c6";
var CACHE = 'uo-fast-' + VERSION;
var FONTS = 'uo-fast-fonts';
var FILES = ["apple-touch-icon.png","assets/AlertsView-gAreEMZs.js","assets/AppDialogHost-DcmTA83h.js","assets/ApproveButton-CWJCownM.js","assets/AuditLogView-CZUG-dNh.js","assets/BackupView-CZa6hFUo.js","assets/BranchesView-Dn21Xm9a.js","assets/BulkBar-DNRcVtQb.js","assets/CashierView-N4f0ewkW.js","assets/CatalogReorder-Cm10L6_b.js","assets/ChangePasswordModal-D_sqXZQw.js","assets/ChatPanel-Bb6F2XF6.js","assets/CommentThread-CF_Kor9t.js","assets/CompensationView-Dw8EnAEH.js","assets/DashArt-Bu0REw6V.js","assets/DateField-C9XtzWoM.js","assets/DecimalInput-8KszWuhA.js","assets/EmployeeDrinksView-kTGamG8k.js","assets/EmptyState-DwDrh3VU.js","assets/ExpensesView-DiM_LEwu.js","assets/FileButton-DtHGiVJF.js","assets/FollowupCenterView-B7Wm58v6.js","assets/GuestApproval-CW-QP_gB.js","assets/HelpVideoButton-Dlmb6Fee.js","assets/ImportDialog-CFM6YRjE.js","assets/ImportView-YGhbY_-p.js","assets/InventoryView-DGNuuQxv.js","assets/ListHeader-BsTU2zyH.js","assets/LoginModal-D-MwndW8.js","assets/OpeningBalancesView-Cnitekuf.js","assets/OperationsRegisterView-cDfcd3HF.js","assets/Paging-CFyZ_7TS.js","assets/ProductLabel-XGdbvZB4.js","assets/ProductManagementView-DrdALYcv.js","assets/ProductSelect-BMGoi4Sx.js","assets/PushSetup-DGLaNWg8.js","assets/ReceivingView-ChEeRjuo.js","assets/RecipesView-CB75pkWp.js","assets/RecordEdit-C-aVo5nd.js","assets/RecordPdfButtons-ZQ1qszBR.js","assets/ReportEmailModal-C7OtDZ_B.js","assets/ReportsView-DwLI_u_u.js","assets/ReturnsView-BzA8AJJT.js","assets/SalesView-EB2Xb4um.js","assets/SkeletonCards-bHuL1SOz.js","assets/StatusBadge-C4CtqX6L.js","assets/StockBalancesView-CQBB_kHS.js","assets/StockCompareView-CUtWw5aI.js","assets/StockMovementsView-UUJ9crt0.js","assets/SupplierPicker-ANnzgrtk.js","assets/SupplierReturnsView-G0huDcYi.js","assets/SuppliersView-CDlR_VDG.js","assets/TasksView-IZBSfUrY.js","assets/UserManagementView-Cob102Y8.js","assets/UserSignals-BdGsIS2h.js","assets/WarehouseView-VIGFL9cU.js","assets/WasteView-BwFBYNEF.js","assets/app-nUAdIoRo.js","assets/arrow-right-CpicuRFJ.js","assets/browser-BZ2GMBKG.js","assets/browser-DBhiw48S.js","assets/browser-DeYFx1Eg.js","assets/calendar-BzvoHWox.js","assets/carton-CpW4oHiy.js","assets/catalogOrder-Brcr8ZUS.js","assets/categoryIdentity-DA473Ey0.js","assets/check-D_ZF6_nm.js","assets/clipboard-list-BXg87JyW.js","assets/clock-cWJar-R-.js","assets/closing-DkGDEfE8.webp","assets/compensation-DiF7cTqi.webp","assets/copy-Dog9_FXb.js","assets/countResult-C4kZmB8D.js","assets/createLucideIcon-D2DMcTYK.js","assets/csv-CTc_JGAM.js","assets/cupProduct-DZrsVaYK.js","assets/digits-Doe289lb.js","assets/documentScanner-tO3WAkOb.js","assets/entryUnits-B4WrJxBK.js","assets/excelExport-CTTWeHNH.js","assets/expenses-CAmUee9M.webp","assets/file-up-DlcD8n2e.js","assets/folder-open-BUcRQnMv.js","assets/formDraft-D1vwlTzs.js","assets/history-B2ssw3Kk.js","assets/html2canvas-Bw0OShmD.js","assets/importFile-B2_X2x9x.js","assets/itemPicker-BUb04Rcg.js","assets/jspdf.es.min-Y2Tk1iJi.js","assets/jsx-runtime-C3cWAN_r.js","assets/lock-Cb9e04Yf.js","assets/main-DYFT7bUH.css","assets/pdf-extras-Gxv9UHE7.js","assets/pdfGenerator-FnD7aivd.js","assets/pencil-IKXac5gK.js","assets/photoCapture-Bhq6XuZg.js","assets/plus-Dsp93nKd.js","assets/polish-Cc3D-8cd.js","assets/preload-helper-khBccGFq.js","assets/productName-BZBZMKxx.js","assets/receiving-DdtuXLdZ.webp","assets/recordPdf-Do4tGY8R.js","assets/reportColumns-BeWw0rWN.js","assets/returns-BQ8fC9gG.webp","assets/rolldown-runtime-XKyaHtl9.js","assets/rotate-ccw-Bztz8V6P.js","assets/search-Du4OTZ05.js","assets/sellable-BoKHJOnB.js","assets/sheetKeyboard-BfibyHhG.js","assets/shortProductName-CdLg1gfl.js","assets/staff-drinks-BGCunNyj.webp","assets/staffDrinkPeople-D52IdA2t.js","assets/stamp-Du04lpzs.js","assets/stock-B5bDlSVZ.webp","assets/stockLabels-Bw6OSQI5.js","assets/stocktake-BAvhEYOZ.webp","assets/tiles-D7xV_mtT.js","assets/translations-1cSKHI4_.js","assets/translations.en-DyON_hLy.js","assets/triangle-alert-CiEe1D_C.js","assets/upload-DGWUq8-z.js","assets/uploadFiles-BoVzdgGL.js","assets/useBackLayer-ChjtIAu6.js","assets/usePagedList-D92xPy4M.js","assets/user-B1-5BzMK.js","assets/warehouse-0PYDzguI.webp","assets/warehouseUnits-CDH0bqax.js","assets/waste-DRO1UXWb.webp","badge-72.png","exited.html","exited.js","favicon-32.png","favicon.svg","icon-192.png","icon-512.png","icon-maskable-192.png","icon-maskable-512.png","index.html","manifest.webmanifest","config.js"];
var ENTRY = "assets/app-nUAdIoRo.js";
var BASE = new URL('./', self.location).href;
var EXEC = "https://script.google.com/macros/s/AKfycbxGwJ4If86NLWcKZlvojv6fLpehwxxVZ3FwYWOTvjS5tEO9ZU5p_fETVTW-5tp853Jv/exec";

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    // One flaked file must not kill the whole install: cache.addAll is all-or-nothing over
    // ~140 files, and right after a publish some GitHub edges still 404 the new hashed names.
    // Each file is fetched on its own with retries; only a file that keeps failing fails the
    // install (and the page then retries the update check in the background).
    function putFile(f) {
      var url = new URL(f, BASE).href;
      // A hashed asset name is its content: the same name in the previous
      // version's cache is the same file, copied on the phone instead of
      // downloaded again. Only new/changed files travel on an update.
      // index/config and the unhashed files always come fresh below.
      if (/^assets\/.+-[A-Za-z0-9_-]{8,}\./.test(f)) {
        return caches.keys().then(function (keys) {
          var old = keys.filter(function (k) { return k.indexOf('uo-fast-') === 0 && k !== CACHE && k !== FONTS; });
          return old.reduce(function (chain, name) {
            return chain.then(function (hit) {
              if (hit) return hit;
              return caches.open(name).then(function (c) { return c.match(url); });
            });
          }, Promise.resolve(null));
        }).then(function (hit) {
          if (hit) return cache.put(url, hit);
          return fetchFile(f, 3);
        });
      }
      return fetchFile(f, 3);
    }
    function fetchFile(f, tries) {
      var url = new URL(f, BASE).href;
      return fetch(new Request(url, { cache: 'reload' })).then(function (response) {
        if (!response.ok) throw new Error(f + ' ' + response.status);
        return cache.put(url, response);
      }).catch(function (err) {
        if (tries <= 1) throw err;
        return new Promise(function (resolve) { setTimeout(resolve, 1000 * (4 - tries)); }).then(function () { return fetchFile(f, tries - 1); });
      });
    }
    return Promise.all(FILES.map(function (f) { return putFile(f); })).then(function () {
      // GitHub's servers may still hand out the older page for a few minutes: a mixed set is never installed
      // (it is tried again at the next check).
      return Promise.all([cache.match(BASE + 'index.html'), cache.match(BASE + 'config.js')]);
    }).then(function (hits) {
      return Promise.all([hits[0].text(), hits[1].text()]);
    }).then(function (texts) {
      if (texts[0].indexOf(ENTRY) < 0 || texts[1].indexOf(VERSION) < 0) {
        return caches.delete(CACHE).then(function () { throw new Error('mixed versions, try later'); });
      }
      // Timestamp lets activate keep the previous build's cache while an older tab is still open.
      return cache.put(new Request(BASE + '__uo_installed__', { cache: 'reload' }), new Response(String(Date.now())));
    });
  }).then(function () {
    // The very first install has no older page to disturb.
    if (!self.registration.active) return self.skipWaiting();
  }).catch(function (err) {
    // A half-filled cache of the new version must not linger: the running page's fallback
    // search reads other uo-fast caches, so a partial set could serve it mixed files.
    return caches.delete(CACHE).then(function () { throw err; });
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    var mine = keys.filter(function (k) { return k.indexOf('uo-fast-') === 0 && k !== FONTS; });
    return Promise.all(mine.map(function (k) {
      return caches.open(k).then(function (c) { return c.match(BASE + '__uo_installed__'); }).then(function (hit) {
        return hit ? hit.text().then(function (t) { return { key: k, at: Number(t) || 0 }; }) : { key: k, at: 0 };
      });
    }));
  }).then(function (entries) {
    entries.sort(function (a, b) { return b.at - a.at; });
    // Keep this version and the previous one: a tab still on the old build keeps its own files.
    return Promise.all(entries.slice(2).map(function (e) { return caches.delete(e.key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (event) {
  var data = event.data;
  if (!data) return;
  if (data.type === 'skip-waiting') self.skipWaiting();
  else if (data.type === 'version-query' && event.source) {
    event.source.postMessage({ uo: 'sw-version', id: data.id, version: VERSION, entry: ENTRY, cache: CACHE });
  }
});

function fromCache(request, key) {
  return caches.keys().then(function (keys) {
    var order = [CACHE].concat(keys.filter(function (k) { return k.indexOf('uo-fast-') === 0 && k !== CACHE && k !== FONTS; }));
    return order.reduce(function (chain, name) {
      return chain.then(function (hit) {
        if (hit) return hit;
        return caches.open(name).then(function (cache) { return cache.match(key || request, { ignoreSearch: true }); });
      });
    }, Promise.resolve(null));
  }).then(function (hit) {
    if (hit) return hit;
    // Missing (another page of this site may have cleared the caches): fetch it and keep it again.
    return fetch(request).then(function (response) {
      if (response.ok) caches.open(CACHE).then(function (cache) { return cache.put(key || request, response.clone()); });
      return response;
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
    icon: BASE + 'icon-192.png',
    badge: BASE + 'badge-72.png',
    vibrate: urgent ? [400, 120, 400, 120, 400] : [200, 100, 200],
    data: { navigate: n.navigate || '', open: extra.open || null }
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
  var open = data.open || null;
  var navigate = typeof data.navigate === 'string' && data.navigate.indexOf(BASE) === 0 ? data.navigate : '';
  var target = navigate || (BASE + (open && open.tab ? '?open=' + encodeURIComponent(JSON.stringify(open)) : ''));
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    // Only the app's own page can take the tap there. The «closed» page would swallow it, so with only that
    // one left a window is opened.
    for (var i = 0; i < list.length; i++) {
      var client = list[i];
      var at = client.url.split('#')[0].split('?')[0];
      if ((at === BASE || at === BASE + 'index.html') && 'focus' in client) {
        client.postMessage({ uo: 'open', target: open });
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});

self.addEventListener('pushsubscriptionchange', function (event) {
  var old = event.oldSubscription;
  event.waitUntil((function () {
    var next = event.newSubscription
      ? Promise.resolve(event.newSubscription)
      : self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old && old.options ? old.options.applicationServerKey : undefined });
    return next.then(function (sub) {
      if (!old || !sub) return;
      var execUrl = String(EXEC || '').split('?')[0];
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(execUrl)) return;
      return fetch(execUrl, {
        method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ requests: [{ method: 'POST', path: '/api/push/rotate', body: { oldEndpoint: old.endpoint, subscription: sub.toJSON() } }] })
      });
    }).catch(function () {});
  })());
});
