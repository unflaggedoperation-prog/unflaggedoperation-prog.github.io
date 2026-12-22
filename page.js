// The cafe's own page: it holds the Google app in a frame, and does what only a top page may do:
// ask for notifications, keep the background helper (sw.js), put a number on the app icon, and catch
// the phone's back button while a photo is open or while the app is inside one of its screens.
// It talks to the app by message, and only to the app.
(function () {
  'use strict';

  // Exit is a state, not a navigation. If we exited before, never auto-reopen the app.
  // The flag lives in sessionStorage: it stops a reload loop right after «خروج», but a fresh open from
  // the icon (a new window) starts the app again. The old lasting flag in localStorage locked the app
  // on exited.html for good, so it is removed.
  try { localStorage.removeItem('uo_exited'); } catch (e) { /* no storage */ }
  // A tap on the icon that lands in an exited window (the phone keeps it alive) is a navigation, not a reload:
  // it clears the flag and starts the app. Only a reload / back inside the exited window keeps it parked.
  try {
    if (sessionStorage.getItem('uo_exited') === '1') {
      var navType = '';
      try { navType = (performance.getEntriesByType('navigation')[0] || {}).type || ''; } catch (e) { /* old browser */ }
      if (navType === 'reload' || navType === 'back_forward') {
        location.replace('exited.html');
        return;
      }
      sessionStorage.removeItem('uo_exited');
    }
  } catch (e) { /* no storage: continue */ }

  // The Google app always runs on a page like n-abc123-0lu-script.googleusercontent.com
  var APP_ORIGIN = /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/;
  var frame = document.getElementById('app');
  var appWindow = null;
  var appOrigin = null;
  var viewerOpen = false;
  var navGuard = false; // our entries are on top of the history while the app is in the frame
  var appLastSeen = 0; // last word from the app; silence after a back means a dead/empty frame
  var backTimer = null; // a back the app has not answered
  var pingTimer = null; // a "are you still there?" sent on a return to this page
  var loadTimer = null; // a frame load with no hello afterwards: Google's back went into an empty page
  var recoveredAt = 0; // one reload per stretch, so a frame that fails on load cannot spin forever
  var exitPending = false;
  function showToast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#333;color:#fff;padding:10px 20px;border-radius:8px;font-size:14px;z-index:1000;opacity:0;transition:opacity .3s';
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.style.opacity = '1'; });
    setTimeout(function () { t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 300); }, 2000);
  }
  // Chrome lets the phone's back skip any entry a page pushed without a tap first (its guard against
  // pages that trap the back). Such guards were skipped: the back went into the frame's own history
  // (flicker, then white) or out of the page, and «leave the app?» never came. So guards go in only
  // while a tap is fresh: a tap on this page, or a tap in the app (it tells us at once, and the tap
  // counts for this page too).
  function tapFresh() {
    var ua = navigator.userActivation;
    return ua ? ua.isActive : true;
  }
  // Many entries of ours on top: each back uses one, and none is put back until the next tap.
  // Chrome's rule (history manipulation intervention): if this page adds an entry without a tap, ALL
  // its entries become skippable, and the phone's back then leaves the installed app at once. After
  // a back, an earlier tap no longer counts. So entries go in only right after a tap that came after
  // the last back (a tap in the app counts: it tells us at once). 30 backs in a row without touching
  // the screen stay inside the app; any tap refills them.
  var GUARDS = 30;
  function guardLevel() {
    var st = history.state;
    return st && typeof st.uoNav === 'number' ? st.uoNav : 0;
  }
  var tapSinceBack = false; // a tap after the last back: Chrome honours entries pushed now
  function ensureGuard() {
    if (exiting || !tapSinceBack || !tapFresh()) return;
    try {
      for (var n = guardLevel(); n < GUARDS; n++) history.pushState({ uoNav: n + 1 }, '');
      navGuard = true;
    } catch (e) { /* no history here */ }
  }
  // Called on every tap (this page's or the app's). Other callers only top up while that tap is fresh.
  function noteTap() {
    if (tapFresh()) tapSinceBack = true;
    armGuard();
  }
  function armGuard() {
    if (exiting) return;
    ensureGuard();
    armWatcher();
  }
  // Our extra entries leave one at a time, each waiting for the back before it. A jump of several at
  // once (history.go(-n)) could land past the page the person came from — the white screen that then
  // came back after a moment.
  var draining = false;         // our entries are coming off the history, one at a time
  var leaveWhenDrained = false; // and then the page goes, since the app is on its first screen
  // Take our entries back off the history without leaving the page. The app is on its first screen,
  // so the next back must reach the browser, not us. Counted by what the history says, never by how
  // many backs were fired: a back from the phone can land in the middle of this and must not push
  // the page past the entry it was opened on.
  function dropGuards(leave) {
    navGuard = false;
    if (leave && !exiting) exitNow();
  }
  var exiting = false;   // no exit message any more: kept so the reload guards stay harmless
  var appDepth = 0;      // how much the app says there is to go back to inside it
  var lastNavAt = Date.now(); // when the app last reported that depth (a stale 0 may just be a lost message)
  var pendingBack = false; // a back that came before the app was ready
  var appSrc = frame ? frame.getAttribute('src') : '';
  var bootNode = document.getElementById('boot');
  var bootHtml = bootNode ? bootNode.outerHTML : ''; // kept so a recovery can show the boot screen again
  function showBoot() {
    if (!bootHtml || document.getElementById('boot')) return;
    var holder = document.createElement('div');
    holder.innerHTML = bootHtml;
    document.body.appendChild(holder.firstChild);
  }
  // No word from the app for a long while (a frame that hangs never fires load either): load it again by
  // itself, with nothing to press. Long on purpose, and twice as long after each try, so a very slow
  // connection still gets its turn instead of starting over for ever.
  var FIRST_WAIT = 30000;
  var stuckWait = FIRST_WAIT;
  var stuckTimer = null;
  var everSpoke = false; // before the first word, a slow start; after it, silence after a load is an empty page
  function watchStuck() {
    if (stuckTimer) clearTimeout(stuckTimer);
    stuckTimer = setTimeout(function () { stuckTimer = null; if (!exiting && !appLastSeen) slowRetry(); }, stuckWait);
  }
  function slowRetry() {
    stuckWait = Math.min(stuckWait * 2, 240000);
    recover(true);
  }
  watchStuck();
  // A back that Chrome takes into the frame's own history loads an empty Google page. That pop does
  // not reach this page, so watch the frame itself: no hello after a load means it is not the app.
  function onFrameLoad() {
    if (exiting) return;
    tapSinceBack = false; // a back into the frame's own history counts as a back for Chrome too
    // The app inside can say hello before our frame's load event comes. If the window that just
    // spoke still sits in this frame, it is the new app: keep it, do not put the boot back up
    // (nothing would ever take it down again: the app stops saying hello once answered).
    if (appWindow && appLastSeen && Date.now() - appLastSeen < 4000 && insideOurFrame(appWindow)) {
      hideBoot();
      return;
    }
    showBoot();
    appWindow = null;
    appOrigin = null;
    appLastSeen = 0;
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = setTimeout(function () { loadTimer = null; if (!exiting && !appLastSeen) { if (everSpoke) recover(); else slowRetry(); } }, everSpoke ? 8000 : stuckWait * 2 / 3);
    watchStuck(); // a frame that just loaded gets its whole wait
    bootPing();
  }
  // While the boot screen is up, ask every window inside our frame "are you there?" each second.
  // An app that is already running (its hello was answered before this load) answers with a pong,
  // and that takes the boot screen down. A silent frame changes nothing: the timers above still act.
  var bootPingTimer = null;
  function pingFrames(w, depth) {
    if (!w || depth > 3) return;
    try { w.postMessage({ uo: 1, type: 'ping' }, '*'); } catch (e) { /* gone */ }
    try { for (var i = 0; i < w.frames.length && i < 4; i++) pingFrames(w.frames[i], depth + 1); } catch (e) { /* gone */ }
  }
  function bootPing() {
    if (bootPingTimer) clearInterval(bootPingTimer);
    var tries = 0;
    bootPingTimer = setInterval(function () {
      tries++;
      if (exiting || !document.getElementById('boot') || tries > 20 || !frame) { clearInterval(bootPingTimer); bootPingTimer = null; return; }
      pingFrames(frame.contentWindow, 0);
    }, 1000);
  }
  if (frame) frame.addEventListener('load', onFrameLoad);
  // A tap on this page itself (the boot screen, the notification ask) arms the guards too.
  window.addEventListener('pointerdown', noteTap, true);
  // A finger gives the activation on lifting, not on touching down (HTML activation-triggering events).
  window.addEventListener('pointerup', noteTap, true);
  window.addEventListener('touchend', noteTap, true);
  window.addEventListener('keydown', noteTap, true);

  // Newer Android Chrome sends the back to a close watcher first, before the history: no entry is
  // used up, so the back always comes to the app. Older phones fall back to the guards above.
  var watcher = null;
  var useWatcher = typeof window.CloseWatcher === 'function' && /Android/i.test(navigator.userAgent || '');
  function armWatcher() {
    if (!useWatcher || exiting || watcher) return;
    try {
      watcher = new window.CloseWatcher();
      watcher.onclose = function () {
        watcher = null;
        armWatcher();
        onPhoneBack();
      };
    } catch (e) { watcher = null; }
  }
  function dropWatcher() {
    if (!watcher) return;
    var w = watcher;
    watcher = null;
    try { w.destroy(); } catch (e) { /* already gone */ }
  }
  // Before any tap: one watcher is allowed without one, so even the first back asks before leaving.
  armWatcher();

  // A phone can put this page in its cache after «خروج» and bring it back with exiting still true and
  // the frame on its empty first page. That is the stuck white screen after closing and reopening.
  // The frame is on Google's address, so its location cannot be read here; a cached restore is the one
  // safe moment to load it again (the person is opening the app, not moving inside it).
  // A reload must really come from the network: a stamp on the address keeps any cached copy out.
  function freshAppSrc() {
    return appSrc + (appSrc.indexOf('?') >= 0 ? '&' : '?') + '_uo_refresh=' + Date.now();
  }
  function reopenState(reload) {
    // A cached restore after «خروج» is a fresh open: guards work again.
    exiting = false;
    navGuard = guardLevel() > 0;
    dropWatcher();
    armWatcher();
    if (reload && frame) {
      try { frame.src = freshAppSrc(); } catch (e) { /* no frame here */ }
    }
  }

  // Two ways a phone still lands on white: a back that Chrome took past our guard into Google's
  // empty frame, and a cached page whose frame was left unloaded. In both cases the app cannot
  // answer. Ask it first; if it stays silent, load it again. This is the last resort, not the
  // normal back path: the app still handles every back it can answer.
  function appSpoke() {
    appLastSeen = Date.now();
    everSpoke = true;
    stuckWait = FIRST_WAIT;
    if (backTimer) { clearTimeout(backTimer); backTimer = null; }
    if (pingTimer) { clearTimeout(pingTimer); pingTimer = null; }
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = null; }
  }
  function recover(force) {
    if (exiting || !frame) return;
    var now = Date.now();
    // Automatic recoveries stay rate-limited (a reload loop was a hang of its own); the long-silence one
    // is already 30s apart, so it always goes through.
    if (!force && now - recoveredAt < 12000) return;
    recoveredAt = now;
    appLastSeen = 0;
    pendingBack = false;
    viewerOpen = false;
    appWindow = null;
    if (backTimer) { clearTimeout(backTimer); backTimer = null; }
    if (pingTimer) { clearTimeout(pingTimer); pingTimer = null; }
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = null; }
    showBoot();
    try {
      var fresh = frame.cloneNode(false);
      fresh.setAttribute('src', freshAppSrc());
      fresh.addEventListener('load', onFrameLoad);
      frame.parentNode.replaceChild(fresh, frame);
      frame = fresh;
    } catch (e) { /* no frame here */ }
    // A frame that hangs never fires load, so onFrameLoad's timers never start: the boot screen
    // stayed up with no way out. The long-silence watch and the "are you there?" pings start here too.
    watchStuck();
    bootPing();
  }
  function armBackWatch() {
    if (!appLastSeen || !appWindow) return; // still starting: the boot screen is up already
    if (backTimer) clearTimeout(backTimer);
    // The app is allowed to be busy after a back (a heavy screen drawn again). Ask it whether it is
    // still there before reloading it: a reload here was the white flash on a slow phone. The wait is
    // generous on purpose: a cold Google frame on a slow phone can take seconds just to wake and answer,
    // and reloading it for answering late is the white-screen-and-restart people actually see.
    backTimer = setTimeout(function () { backTimer = null; probeAlive(10000); }, 4000);
  }
  function probeAlive(grace) {
    if (exiting || !frame) return;
    if (!appWindow || !appOrigin) return recover();
    if (pingTimer) clearTimeout(pingTimer);
    pingTimer = setTimeout(function () { pingTimer = null; recover(); }, grace || 9000);
    // The app sits inside Google's frame, deeper than our iframe: use the window that spoke last.
    try { appWindow.postMessage({ uo: 1, type: 'ping' }, appOrigin); }
    catch (e) { recover(); }
  }
  window.addEventListener('pageshow', function (event) {
    // After «خروج» do not reopen/reload the frame: that caused a reload loop. Just probe liveness.
    var wasExiting = exiting;
    if (wasExiting) return;
    if (appLastSeen) probeAlive();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (exiting) reopenState(true);
    if (appLastSeen) probeAlive();
  });
  // Google can send its inner frame to /blank without reloading our iframe at all. A heartbeat
  // catches that too: three seconds of silence from the app and this page loads it again.
  window.setInterval(function () {
    if (document.visibilityState === 'visible' && appLastSeen && !exiting && !pingTimer && !backTimer) probeAlive();
  }, 3000);

  // One lasting id for this phone, so two phones of the same model both keep getting notifications.
  function deviceId() {
    try {
      var id = localStorage.getItem('uo-device-id');
      if (id && /^[A-Za-z0-9_-]{8,64}$/.test(id)) return id;
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      id = btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem('uo-device-id', id);
      return id;
    } catch (e) { return undefined; }
  }

  // The background helper needs the app's address to tell it when the phone renews its notification address.
  try {
    if (frame && self.caches) caches.open('uo-config').then(function (c) { return c.put('exec-url', new Response(frame.getAttribute('src') || '')); }).catch(function () {});
  } catch (e) { /* ignore */ }

  var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function readOpen(text) {
    if (!text) return null;
    try {
      var target = JSON.parse(text);
      if (!target || typeof target.tab !== 'string' || target.tab.length > 40) return null;
      var ref = typeof target.ref === 'string' ? target.ref.slice(0, 40) : '';
      var code = typeof target.code === 'string' ? target.code.replace(/[^0-9]/g, '').slice(0, 8) : '';
      return { tab: target.tab, recordType: String(target.recordType || '').slice(0, 40), recordId: String(target.recordId || '').slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(String(target.date || '')) ? String(target.date) : '', ref: ref, code: code };
    } catch (e) {
      return null;
    }
  }

  // A tapped notification opens this page as ?open=...: remembered, then removed from the address.
  var params = new URLSearchParams(location.search);
  var pendingOpen = readOpen(params.get('open'));
  if (params.has('open')) history.replaceState(null, '', location.pathname);

  var swReady = 'serviceWorker' in navigator
    ? navigator.serviceWorker.register('sw.js?v=9', { scope: './' }).then(function () { return navigator.serviceWorker.ready; })
    : Promise.reject(new Error('no service worker'));
  swReady.catch(function () {});

  function pushSupported() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }
  function permission() {
    return 'Notification' in window ? Notification.permission : 'unsupported';
  }
  function currentSubscription() {
    if (!pushSupported()) return Promise.resolve(null);
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 600); });
    return Promise.race([swReady.then(function (reg) { return reg.pushManager.getSubscription(); }), timeout]).catch(function () { return null; });
  }
  // The camera is shown by this page itself (scan.html in a frame of ours), which a phone lets use it even when the app
  // sits inside Google's frame or was installed to the home screen.
  function cameraHere() {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext);
  }
  var scanFrame = null;
  var scanId = null;
  function closeScan() {
    clearInterval(scanWatch);
    if (scanWait) scanWait.remove();
    if (scanFrame) scanFrame.remove();
    scanWait = null;
    scanFrame = null;
    scanId = null;
  }
  // The camera frame is black until its script draws the camera. On a bad network that script may never come, so this
  // page watches for it: a message with «إغلاق» instead of the black screen, and «إعادة المحاولة» once it has failed.
  var scanWait = null;
  var scanWatch = null;
  var SCAN_QUIET_MS = 800; // usually drawn by then: no message at all
  var SCAN_TIMEOUT_MS = 12000;
  function scanButton(text, testId, onClick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('data-testid', testId);
    button.style.cssText = 'min-height:52px;min-width:200px;padding:0 20px;border:0;border-radius:14px;background:#292524;color:#fff;font:700 17px system-ui,sans-serif';
    button.addEventListener('click', onClick);
    return button;
  }
  function showScanWait(mode, id, failed) {
    if (scanWait) scanWait.remove();
    scanWait = document.createElement('div');
    scanWait.id = 'uo-scan-wait';
    scanWait.style.cssText = 'position:fixed;inset:0;z-index:31;background:#0c0a09;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 18px system-ui,sans-serif';
    var text = document.createElement('div');
    text.textContent = failed ? 'الكاميرا ما فتحتش' : 'جارٍ فتح الكاميرا...';
    scanWait.appendChild(text);
    if (failed) scanWait.appendChild(scanButton('إعادة المحاولة', 'scan-retry', function () { openScan(mode, id, true); }));
    scanWait.appendChild(scanButton('إغلاق', 'scan-close', function () {
      closeScan();
      send({ type: 'scan-result', id: id, file: null });
    }));
    document.body.appendChild(scanWait);
  }
  function scanDrawn() {
    try {
      return Boolean(scanFrame.contentDocument.querySelector('[data-testid=scanner],[data-testid=photo-capture]'));
    } catch (e) {
      return false; // the browser's own error page
    }
  }
  function watchScan(mode, id) {
    var started = Date.now();
    var loadedAt = 0;
    var shown = ''; // '' nothing yet, 'wait', 'failed'
    scanFrame.addEventListener('load', function () {
      try {
        if (scanFrame.contentWindow.location.href === 'about:blank') return; // not the camera page yet
      } catch (e) { /* the browser's error page counts as loaded */ }
      loadedAt = Date.now();
    });
    scanWatch = setInterval(function () {
      if (scanDrawn()) { // also when it arrives late: the camera takes over from the message
        clearInterval(scanWatch);
        if (scanWait) scanWait.remove();
        scanWait = null;
        return;
      }
      var now = Date.now();
      // A frame that finished loading with nothing drawn will not draw any more; no need to wait out the time.
      var failed = now - started >= SCAN_TIMEOUT_MS || (loadedAt && now - loadedAt >= 1500);
      var next = failed ? 'failed' : now - started >= SCAN_QUIET_MS ? 'wait' : '';
      if (next && next !== shown) {
        shown = next;
        showScanWait(mode, id, failed);
      }
    }, 200);
  }
  function openScan(mode, id, again) {
    closeScan();
    if (!cameraHere() || !/^(document|photo)$/.test(mode) || typeof id !== 'string' || !/^[A-Za-z0-9_-]{4,40}$/.test(id)) {
      return send({ type: 'scan-result', id: id, noCamera: true });
    }
    scanId = id;
    scanFrame = document.createElement('iframe');
    scanFrame.id = 'uo-scan';
    scanFrame.setAttribute('allow', 'camera');
    scanFrame.title = 'تصوير';
    scanFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:30;background:#0c0a09';
    scanFrame.src = 'scan.html' + (again ? '?retry=' + Date.now() : '') + '#' + mode + ':' + id;
    document.body.appendChild(scanFrame);
    watchScan(mode, id);
  }
  // The camera frame answers its own page (same address, same frame): the photo is handed on to the app.
  window.addEventListener('message', function (event) {
    if (event.origin !== location.origin || !scanFrame || event.source !== scanFrame.contentWindow) return;
    var data = event.data;
    if (!data || data.uo !== 1 || data.type !== 'scan-result' || data.id !== scanId) return;
    var id = scanId;
    closeScan();
    send({ type: 'scan-result', id: id, file: data.file && typeof data.file.size === 'number' && typeof data.file.type === 'string' ? data.file : null, noCamera: data.noCamera === true });
  });

  function info() {
    return currentSubscription().then(function (sub) {
      return { push: pushSupported(), standalone: standalone, ios: isIOS, permission: permission(), subscribed: Boolean(sub) && permission() === 'granted', scan: cameraHere(), brave: Boolean(navigator.brave) };
    });
  }

  function send(message) {
    if (!appWindow || !appOrigin) return;
    message.uo = 1;
    appWindow.postMessage(message, appOrigin);
  }

  // Only a page inside our own frame counts (the Google app sits one or two frames deep).
  function insideOurFrame(source) {
    try {
      var w = source;
      for (var i = 0; i < 4 && w; i++) {
        if (w === frame.contentWindow) return true;
        if (w === w.parent) return false;
        w = w.parent;
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  function keyBytes(base64url) {
    var text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64url.length + 3) % 4));
    var out = new Uint8Array(text.length);
    for (var i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
    return out;
  }
  function sameKey(a, b) {
    if (!a || !b) return false;
    var x = new Uint8Array(a);
    if (x.length !== b.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== b[i]) return false;
    return true;
  }

  function subscribe(publicKey) {
    var key = keyBytes(publicKey);
    return swReady.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub && sameKey(sub.options && sub.options.applicationServerKey, key)) return sub;
        var clear = sub ? sub.unsubscribe() : Promise.resolve();
        return clear.then(function () {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        });
      });
    });
  }

  function answerPush(publicKey) {
    return subscribe(publicKey).then(
      function (sub) {
        send({ type: 'push-result', ok: true, subscription: sub.toJSON(), userAgent: navigator.userAgent, deviceId: deviceId() });
      },
      function (err) {
        // "Registration failed - push service error" (AbortError): the browser cannot reach its push service. Brave turns
        // Google's push service off by default, which is the usual reason there.
        var name = err && err.name;
        send({ type: 'push-result', ok: false, reason: permission() === 'denied' || name === 'NotAllowedError' ? 'denied' : name === 'AbortError' ? 'push-service' : 'failed' });
      }
    );
  }

  function askPermission(publicKey, retryWithButton) {
    var asked = Notification.requestPermission();
    return Promise.resolve(asked).then(function (result) {
      if (result === 'granted') return answerPush(publicKey);
      // No question was shown (the tap did not count here): this page shows its own button.
      if (result === 'default' && retryWithButton) return showAllowSheet(publicKey);
      send({ type: 'push-result', ok: false, reason: result === 'denied' ? 'denied' : 'failed' });
    });
  }

  // The phone only shows its "Allow" question after a tap on this page itself, so this page shows one button.
  function showAllowSheet(publicKey) {
    var old = document.getElementById('uo-allow');
    if (old) old.remove();
    var sheet = document.createElement('div');
    sheet.id = 'uo-allow';
    sheet.setAttribute('role', 'dialog');
    sheet.style.cssText = 'position:fixed;inset:0;z-index:10;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#1c1917;width:100%;max-width:440px;border-radius:22px 22px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;text-align:center';
    var title = document.createElement('p');
    title.textContent = 'تشغيل الإشعارات';
    title.style.cssText = 'margin:0 0 6px;font-size:18px;font-weight:700';
    var note = document.createElement('p');
    note.textContent = 'دوس «سماح»، وبعدها اختار «سماح» تاني في السؤال اللي هيظهر.';
    note.style.cssText = 'margin:0 0 16px;font-size:14px;color:#57534e';
    var allow = document.createElement('button');
    allow.id = 'uo-allow-yes';
    allow.textContent = 'سماح';
    allow.style.cssText = 'width:100%;min-height:50px;border:0;border-radius:14px;background:#78350f;color:#fff;font-size:17px;font-weight:700';
    var later = document.createElement('button');
    later.id = 'uo-allow-no';
    later.textContent = 'مش دلوقتي';
    later.style.cssText = 'width:100%;min-height:44px;margin-top:8px;border:0;border-radius:14px;background:#f5f5f4;color:#44403c;font-size:15px';
    allow.addEventListener('click', function () {
      sheet.remove();
      askPermission(publicKey);
    });
    later.addEventListener('click', function () {
      sheet.remove();
      send({ type: 'push-result', ok: false, reason: 'failed' });
    });
    box.appendChild(title);
    box.appendChild(note);
    box.appendChild(allow);
    box.appendChild(later);
    sheet.appendChild(box);
    document.body.appendChild(sheet);
  }

  function enablePush(publicKey) {
    if (typeof publicKey !== 'string' || !/^[A-Za-z0-9_-]{80,100}$/.test(publicKey)) return send({ type: 'push-result', ok: false, reason: 'failed' });
    if (isIOS && !standalone) return send({ type: 'push-result', ok: false, reason: 'ios-install' });
    if (!pushSupported()) return send({ type: 'push-result', ok: false, reason: 'unsupported' });
    var state = permission();
    if (state === 'denied') return send({ type: 'push-result', ok: false, reason: 'denied' });
    if (state === 'granted') return answerPush(publicKey);
    // The tap inside the app usually counts for this page too; if not, this page asks for its own tap.
    if (navigator.userActivation && navigator.userActivation.isActive) {
      askPermission(publicKey, true).catch(function () { showAllowSheet(publicKey); });
    } else {
      showAllowSheet(publicKey);
    }
  }

  function setBadge(count) {
    var n = Math.max(0, Math.min(999, Number(count) || 0));
    try {
      if (n > 0 && navigator.setAppBadge) navigator.setAppBadge(n).catch(function () {});
      else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {});
    } catch (e) {
      // Not on this phone
    }
  }

  // Exit: a state, not a navigation. Cancel server, clear stores in both layers, destroy iframe,
  // set a persistent flag, then replace to the static exited page (no iframe, no auto-run).
  function exitNow() {
    if (exiting) return;
    exiting = true;
    // (a) cancel server best-effort
    try { if (appWindow) appWindow.postMessage({ uo: 1, type: 'exit' }, appOrigin); } catch (e) {}
    // (b) clear stores in both layers via postMessage (each layer clears its own)
    try { localStorage.removeItem('uo_session'); localStorage.removeItem('uo_startup_cache_v1'); } catch (e) {}
    try { if (self.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { if (k !== 'uo-shell-v11') caches.delete(k); }); }); } catch (e) {}
    try { if (appWindow) appWindow.postMessage({ uo: 1, type: 'clear-stores' }, appOrigin); } catch (e) {}
    // (c) destroy iframe
    try { if (frame) { frame.src = 'about:blank'; if (frame.parentNode) frame.parentNode.removeChild(frame); } } catch (e) {}
    dropWatcher();
    // (d) exited flag for this window only (a fresh open from the icon starts the app again)
    try { sessionStorage.setItem('uo_exited', '1'); } catch (e) {}
    // (e) an installed app may close itself; if the phone refuses, the static exited page
    try { window.close(); } catch (e) { /* not allowed here */ }
    setTimeout(function () {
      try { location.replace('exited.html'); } catch (e) { location.href = 'exited.html'; }
    }, 200);
  }

  // The opening screen above the frame goes away when the app says hello (or after a while, whatever happens).
  function hideBoot() {
    var boot = document.getElementById('boot');
    if (!boot) return;
    boot.style.opacity = '0';
    setTimeout(function () { if (boot.parentNode) boot.parentNode.removeChild(boot); }, 400);
  }
  // The opening screen above the frame goes away when the app says hello. It also used to go away
  // by itself after 15s "whatever happened" — a slow or hung app then showed nothing but the
  // page's background: that is the white screen. Now a silent app keeps the boot screen; only an app
  // that actually spoke hides it here.
  setTimeout(function () { if (appLastSeen) hideBoot(); }, 15000);

  // A page newer than the one this phone saw last time says so while it loads, then says it is done.
  var updateNode = null;
  function finishUpdateNotice() {
    if (!updateNode) return;
    var node = updateNode;
    updateNode = null;
    node.classList.add('done');
    var label = node.firstChild;
    if (label) label.textContent = 'تم التحديث';
    setTimeout(function () {
      node.classList.remove('show');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 400);
    }, 1800);
  }
  function showUpdateNotice() {
    var meta = document.querySelector('meta[name="uo-version"]');
    var version = meta ? String(meta.getAttribute('content') || '') : '';
    if (!version) return;
    var last = '';
    try { last = localStorage.getItem('uo_version') || ''; } catch (e) { /* private window */ }
    try { localStorage.setItem('uo_version', version); } catch (e) { /* private window */ }
    if (!last || last === version) return;
    updateNode = document.createElement('div');
    updateNode.id = 'uo-update';
    updateNode.setAttribute('role', 'status');
    updateNode.innerHTML = '<div>فيه تحديث جديد — جاري التحديث...</div><div class="bar"><i></i></div>';
    document.body.appendChild(updateNode);
    setTimeout(function () { if (updateNode) updateNode.classList.add('show'); }, 30);
    setTimeout(function () { if (updateNode) { if (updateNode.parentNode) updateNode.parentNode.removeChild(updateNode); updateNode = null; } }, 25000);
  }
  showUpdateNotice();

  // A second copy of a half-filled form (photos included), for browsers that wipe the app's own storage
  // when it closes. Only the app asks for it, by key; nothing leaves the phone.
  var draftDb = null;
  function draftStore(mode, act, done) {
    var answer = null;
    var finish = function () { if (done) done(answer); };
    try {
      if (!draftDb) {
        draftDb = new Promise(function (resolve, reject) {
          var open = indexedDB.open('uo-page-drafts', 1);
          open.onupgradeneeded = function () { open.result.createObjectStore('drafts'); };
          open.onsuccess = function () { resolve(open.result); };
          open.onerror = function () { reject(open.error); };
        });
      }
      draftDb.then(function (db) {
        var tx = db.transaction('drafts', mode);
        var request = act(tx.objectStore('drafts'));
        tx.oncomplete = function () { if (request) answer = request.result || null; finish(); };
        tx.onerror = tx.onabort = finish;
      }).catch(function () { draftDb = null; finish(); });
    } catch (e) { draftDb = null; finish(); }
  }
  var DRAFT_KEY = /^(shift|receiving):[A-Za-z0-9_:.-]{1,200}$/;

  window.addEventListener('message', function (event) {
    if (!APP_ORIGIN.test(event.origin) || !insideOurFrame(event.source)) return;
    var data = event.data;
    if (!data || data.uo !== 1 || typeof data.type !== 'string') return;
    appWindow = event.source;
    appOrigin = event.origin;
    appSpoke();
    // Any word from a live app means it is on screen: the boot screen goes. (A pong saying the
    // screen is empty is the one exception; the app may still be drawing.)
    if (!(data.type === 'pong' && data.alive === false)) hideBoot();
    switch (data.type) {
      // The app answered the back: with something closed, our entry goes back on (the app stays
      // open); with nothing left, this page leaves at once instead of reloading the frame.
      case 'backed':
        if (backTimer) { clearTimeout(backTimer); backTimer = null; }
        if (data.handled) armGuard();
        else leavePage();
        break;
      // A tap in the app: the tap is fresh here too, so the guards can go in now.
      case 'tap':
        noteTap();
        break;
      // The app caught the phone's back itself (its own close watcher): same path as ours.
      case 'phone-back':
        onPhoneBack();
        break;
      // Answer to our "still there?" check on a return: appSpoke() above already cleared the timer.
      // A frame whose JavaScript is alive but whose screen has vanished is a white screen too.
      case 'pong':
        // While the boot screen is up the app may still be drawing: an empty answer then is not a
        // dead frame (the boot timers handle a real hang).
        if (data.alive === false && !document.getElementById('boot')) recover();
        break;
      // The app's hello must be answered: without the answer the app thinks there is no cafe page
      // (no push, no badge, no photo viewer back) and the boot screen stayed up for 15 s.
      case 'app-ready':
        hideBoot();
        break;
      case 'hello':
        finishUpdateNotice();
        hideBoot();
        if (pendingBack) { pendingBack = false; send({ type: 'back' }); }
        // The screen a tapped notification wants goes first: it must not wait for the push check below.
        if (pendingOpen) {
          send({ type: 'open', target: pendingOpen });
          pendingOpen = null;
        }
        info().then(function (i) {
          send({ type: 'hello', info: i });
        });
        break;
      case 'status':
        info().then(function (i) { send({ type: 'status', info: i }); });
        break;
      // The header refresh button: load the app again from the network, stamp and all.
      case 'hard-refresh':
        send({ type: 'hard-refresh-ack', ok: true });
        recover(true);
        break;
      case 'scan-open':
        openScan(data.mode, data.id);
        break;
      case 'scan-cancel':
        if (scanId === data.id) closeScan();
        break;
      // A backup copy of the sign-in: the browser may wipe the app's own storage, but keeps this page's.
      case 'session-save':
        if (typeof data.token === 'string' && /^[a-f0-9]{64}$/.test(data.token)) {
          try { localStorage.setItem('uo_session_copy', data.token); } catch (e) { /* no storage here */ }
        }
        break;
      case 'session-clear':
        try { localStorage.removeItem('uo_session_copy'); } catch (e) { /* no storage here */ }
        break;
      case 'session-load':
        var kept = null;
        try { kept = localStorage.getItem('uo_session_copy'); } catch (e) { kept = null; }
        // Only our own frame is answered (checked above), and only with a token of the right shape.
        send({ type: 'session', token: kept && /^[a-f0-9]{64}$/.test(kept) ? kept : null });
        break;
      case 'draft-save':
        if (DRAFT_KEY.test(data.key) && data.value) {
          draftStore('readwrite', function (store) {
            // As in the app: one closing draft at a time, so old days don't pile up.
            if (data.key.indexOf('shift:') === 0) {
              var keys = store.getAllKeys();
              keys.onsuccess = function () {
                keys.result.forEach(function (k) { if (String(k).indexOf('shift:') === 0 && k !== data.key) store.delete(k); });
              };
            }
            store.put(data.value, data.key);
          });
        }
        break;
      case 'draft-clear':
        if (DRAFT_KEY.test(data.key)) draftStore('readwrite', function (store) { store.delete(data.key); });
        break;
      case 'draft-load':
        if (DRAFT_KEY.test(data.key)) {
          draftStore('readonly', function (store) { return store.get(data.key); }, function (value) {
            send({ type: 'draft', key: data.key, value: value });
          });
        }
        break;
      case 'push-enable':
        enablePush(data.publicKey);
        break;
      case 'push-disable':
        currentSubscription().then(function (sub) {
          if (!sub) return null;
          var endpoint = sub.endpoint;
          return sub.unsubscribe().then(function () { return endpoint; });
        }).then(function (endpoint) { send({ type: 'push-disabled', endpoint: endpoint || null }); });
        break;
      case 'badge':
        setBadge(data.count);
        break;
      // A photo open or closed: the guard entry above already catches the back; the app routes it.
      case 'viewer-open':
        viewerOpen = true;
        armGuard(); // a photo on the first screen still catches the back, so it closes instead of leaving
        break;
      case 'viewer-close':
        viewerOpen = false;
        armGuard();
        break;
      // The app says how much there is to go back to. Above zero our entries stay on the history so
      // the gesture comes back into the app; at zero they are dropped, so the back leaves the page.
      case 'nav':
        appDepth = typeof data.depth === 'number' && data.depth > 0 ? data.depth : 0;
        lastNavAt = Date.now();
        armGuard();
        break;
      // «خروج» on the first screen: drop our entries and go back past this page.
      case 'exit':
        if (backTimer) { clearTimeout(backTimer); backTimer = null; }
        if (pingTimer) { clearTimeout(pingTimer); pingTimer = null; }
        exitNow();
        break;
    }
  });

  // The phone's back: our entry is put back at once (so a second quick swipe is caught too), and the
  // app is told, exactly like its own back button: it closes the photo, the layer on top, or goes
  // back one screen; on the first screen it stays.
  // Nothing here reloads or moves the frame: the app is only told.
  var viewerClearTimer = null;
  function phoneBack() {
    // Keep viewerOpen until the app confirms the close ('viewer-close'), so a second signal for the
    // same press (close watcher AND history pop) cannot be read as "nothing open" and leave the app.
    if (viewerClearTimer) clearTimeout(viewerClearTimer);
    viewerClearTimer = setTimeout(function () { viewerOpen = false; }, 1500);
    if (!appWindow) { pendingBack = true; return; }
    armBackWatch();
    send({ type: 'back' });
  }
  // Every phone back, from the history or from the close watcher. On the first screen: press again
  // within 2 s to exit (Google Play style). Inside a screen the app goes back one step.
  var exitPendingTimer = null;
  var lastBackAt = 0;
  function onPhoneBack() {
    if (exiting) return;
    // One press can arrive twice (close watcher + history pop on some Android builds): count it once.
    var now = Date.now();
    if (now - lastBackAt < 400) return;
    lastBackAt = now;
    // The camera is the top layer: the back closes it, exactly like its «إلغاء», and nothing else.
    // It must never reach the app as a screen back (that took the person to the home screen).
    if (scanFrame) {
      var id = scanId;
      closeScan();
      send({ type: 'scan-result', id: id, file: null });
      armGuard();
      return;
    }
    if (appDepth <= 0 && !viewerOpen && Date.now() - lastNavAt > 3000) {
      // The last depth report is old: it may have been lost, so let the app itself decide
      // (its layers, its screen stack, or its own «leave?» question) instead of leaving here.
      phoneBack();
      return;
    }
    if (appDepth <= 0 && !viewerOpen) {
      if (exitPending) { exitNow(); return; }
      exitPending = true;
      showToast('اضغط تاني للخروج');
      if (exitPendingTimer) clearTimeout(exitPendingTimer);
      exitPendingTimer = setTimeout(function () { exitPending = false; }, 2000);
      return;
    }
    phoneBack();
  }
  window.addEventListener('popstate', function () {
    // After a back Chrome no longer honours the earlier tap: nothing is pushed until the next one.
    tapSinceBack = false;
    onPhoneBack();
  });

  // Nothing inside the app to go back to: leave this page for the phone's home (or the page before).
  // No window.close(), no about:blank, and never a reload of the frame.
  function leavePage() {
    if (exiting) return;
    exitNow();
  }

  // ---- The first thing a person sees: ask for notifications with one big tap, and offer to install ----
  var SVG_SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var SVG_ADD = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>';
  var SVG_BELL = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  var installEvent = null;
  var card = null;

  // «بعدين» must stick after closing the app, or a shortcut opens the black notification card first
  // and the staff member has to press twice to reach the app. Keep it where the browser keeps it.
  function laterStore() {
    try { if (localStorage) return localStorage; } catch (e) { /* private mode */ }
    try { return sessionStorage; } catch (e) { return null; }
  }
  function laterThisSession() {
    var store = laterStore();
    try { return !!store && store.getItem('uo_card_later') === '1'; } catch (e) { return false; }
  }
  function rememberLater() {
    var store = laterStore();
    try { if (store) store.setItem('uo_card_later', '1'); } catch (e) { /* shown again next time */ }
  }

  function cardState() {
    if (isIOS && !standalone) return 'ios-install';
    if (!pushSupported()) return null;
    var p = permission();
    if (p === 'granted') return null;
    return p === 'denied' ? 'denied' : 'ask';
  }

  function el(tag, css, text) {
    var node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text) node.textContent = text;
    return node;
  }

  function stepRow(number, text, iconSvg) {
    var row = el('li', 'display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:17px;text-align:start');
    row.appendChild(el('span', 'flex:none;width:28px;height:28px;border-radius:50%;background:#78350f;color:#fff;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center', String(number)));
    row.appendChild(el('span', 'flex:1', text));
    if (iconSvg) {
      var icon = el('span', 'flex:none;display:flex');
      icon.innerHTML = iconSvg; // fixed pictures written above, never text from outside
      row.appendChild(icon);
    }
    return row;
  }

  function removeCard() {
    if (card) card.remove();
    card = null;
  }

  function renderCard() {
    var state = cardState();
    if (!state || laterThisSession()) return removeCard();
    removeCard();
    card = el('div', 'position:fixed;inset:0;z-index:20;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 22px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box;text-align:center;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif');
    card.id = 'uo-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('data-state', state);
    var icon = el('div', 'margin-bottom:18px');
    icon.innerHTML = SVG_BELL;
    card.appendChild(icon);

    var title = state === 'ios-install' ? 'ثبّت التطبيق على الآيفون' : state === 'denied' ? 'الإشعارات ممنوعة' : 'فعّل الإشعارات';
    card.appendChild(el('h1', 'margin:0 0 10px;font-size:26px;font-weight:700', title));

    if (state === 'ask') {
      card.appendChild(el('p', 'margin:0 0 26px;font-size:17px;color:#d6d3d1;max-width:320px', 'عشان توصلك الرسايل بصوت حتى والبرنامج مقفول.'));
      var enable = el('button', 'width:100%;max-width:340px;min-height:60px;border:0;border-radius:18px;background:#fff;color:#000;font-size:20px;font-weight:700;font-family:inherit', 'فعّل الإشعارات');
      enable.id = 'uo-card-enable';
      enable.addEventListener('click', onEnableTap);
      card.appendChild(enable);
      if (installEvent) card.appendChild(installButton());
    } else if (state === 'ios-install') {
      card.appendChild(el('p', 'margin:0 0 20px;font-size:16px;color:#d6d3d1;max-width:320px', 'الإشعارات على الآيفون بتشتغل بعد التثبيت:'));
      var steps = el('ol', 'list-style:none;padding:18px 16px 6px;margin:0 0 8px;width:100%;max-width:340px;box-sizing:border-box;background:#fff;color:#1c1917;border-radius:18px');
      steps.id = 'uo-card-steps';
      steps.appendChild(stepRow(1, 'افتح اللينك من Safari'));
      steps.appendChild(stepRow(2, 'دوس زرار المشاركة', SVG_SHARE));
      steps.appendChild(stepRow(3, 'اختار «إضافة إلى الشاشة الرئيسية»', SVG_ADD));
      steps.appendChild(stepRow(4, 'افتح من الأيقونة وفعّل الإشعارات'));
      card.appendChild(steps);
    } else {
      var how = el('ol', 'list-style:none;padding:18px 16px 6px;margin:0 0 8px;width:100%;max-width:340px;box-sizing:border-box;background:#fff;color:#1c1917;border-radius:18px');
      how.id = 'uo-card-unblock';
      if (isIOS) {
        how.appendChild(stepRow(1, 'افتح إعدادات الآيفون'));
        how.appendChild(stepRow(2, 'اختار «الإشعارات» ثم Unflagged'));
        how.appendChild(stepRow(3, 'شغّل «السماح بالإشعارات»'));
      } else if (standalone) {
        how.appendChild(stepRow(1, 'افتح إعدادات الموبايل ← التطبيقات'));
        how.appendChild(stepRow(2, 'اختار Unflagged ← الإشعارات'));
        how.appendChild(stepRow(3, 'شغّل الإشعارات'));
      } else {
        how.appendChild(stepRow(1, 'دوس على القفل 🔒 جنب اللينك'));
        how.appendChild(stepRow(2, 'اختار «الإشعارات» ← «سماح»'));
        how.appendChild(stepRow(3, 'ارجع هنا'));
      }
      card.appendChild(how);
    }

    var later = el('button', 'margin-top:14px;min-height:46px;padding:0 22px;border:0;border-radius:14px;background:transparent;color:#a8a29e;font-size:16px;font-family:inherit', state === 'denied' ? 'تمام' : 'بعدين');
    later.id = 'uo-card-later';
    later.addEventListener('click', function () {
      rememberLater();
      removeCard();
    });
    card.appendChild(later);
    document.body.appendChild(card);
  }

  function onEnableTap() {
    if (!pushSupported()) return renderCard();
    // This tap is on the top page itself, so the phone really shows its "Allow" question.
    Promise.resolve(Notification.requestPermission()).then(function () {
      var state = cardState();
      if (!state) tellAppPermissionChanged();
      renderCard();
    });
  }

  function tellAppPermissionChanged() {
    send({ type: 'status-changed' });
  }

  function installButton() {
    var button = el('button', 'width:100%;max-width:340px;min-height:52px;margin-top:12px;border:2px solid #fff;border-radius:16px;background:transparent;color:#fff;font-size:18px;font-weight:700;font-family:inherit', 'ثبّت التطبيق');
    button.id = 'uo-card-install';
    button.addEventListener('click', runInstall);
    return button;
  }

  function runInstall() {
    var ev = installEvent;
    if (!ev) return;
    installEvent = null;
    try {
      ev.prompt();
      Promise.resolve(ev.userChoice).then(function () { renderCard(); removeBar(); });
    } catch (e) {
      renderCard();
    }
  }

  // After the card (or when notifications were already allowed): a small "install" strip that goes away by itself.
  var bar = null;
  function removeBar() {
    if (bar) bar.remove();
    bar = null;
  }
  function installDismissed() {
    try { return Date.now() - Number(localStorage.getItem('uo_install_later') || 0) < 3 * 86400000; } catch (e) { return false; }
  }
  function showInstallBar() {
    if (!installEvent || standalone || bar || installDismissed() || cardState() === 'ask') return;
    bar = el('div', 'position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:15;background:#fff;color:#1c1917;border-radius:16px;padding:10px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif');
    bar.id = 'uo-install-bar';
    bar.appendChild(el('span', 'flex:1;font-size:16px;font-weight:700', 'تثبيت التطبيق'));
    var yes = el('button', 'min-height:40px;padding:0 18px;border:0;border-radius:12px;background:#78350f;color:#fff;font-size:16px;font-weight:700;font-family:inherit', 'ثبّت');
    yes.id = 'uo-install-yes';
    yes.addEventListener('click', runInstall);
    var no = el('button', 'min-height:40px;width:40px;border:0;background:transparent;color:#78716c;font-size:22px;font-family:inherit', '×');
    no.setAttribute('aria-label', 'إغلاق');
    no.addEventListener('click', function () {
      try { localStorage.setItem('uo_install_later', String(Date.now())); } catch (e) { /* shown again */ }
      removeBar();
    });
    bar.appendChild(yes);
    bar.appendChild(no);
    document.body.appendChild(bar);
    setTimeout(removeBar, 15000);
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installEvent = event;
    if (card && card.getAttribute('data-state') === 'ask') renderCard();
    else showInstallBar();
  });
  window.addEventListener('appinstalled', function () {
    installEvent = null;
    removeBar();
    renderCard();
  });

  // Coming back from the phone's settings: if it was allowed there, the card goes away by itself.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    var before = card && card.getAttribute('data-state');
    var now = cardState();
    if (before && !now) tellAppPermissionChanged();
    if (before !== now) renderCard();
  });

  if (document.body) renderCard();
  else document.addEventListener('DOMContentLoaded', renderCard);

  // A notification tapped while the app is already open.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (event) {
      var data = event.data;
      if (!data || data.uo !== 'open') return;
      var target = readOpen(JSON.stringify(data.target || null));
      if (!target) return;
      if (appWindow) send({ type: 'open', target: target });
      else pendingOpen = target;
    });
  }
})();
