/*
 * ToolsCresta boot guard (plain script, no build step, served no-store).
 *
 * Why this exists: every page ships crawlable SEO fallback text inside
 * #root, and the React app replaces it on mount. If a returning visitor's
 * browser holds HTML from a previous deployment, that HTML points at
 * hashed JS/CSS chunks that no longer exist — the app never mounts and
 * the visitor is stuck looking at unstyled SEO text. The in-app stale
 * chunk guard cannot help there, because it lives inside the very bundle
 * that failed to load.
 *
 * This guard is a stable, unhashed file referenced by every page, so it
 * loads even when the hashed entry chunk 404s. If the app has not marked
 * itself mounted within a few seconds, it clears any stale service
 * worker / Cache Storage entries and reloads once with a cache-busting
 * parameter to pick up the current deployment.
 *
 * Loop safety: at most one recovery reload per 5 minutes per tab
 * (sessionStorage, with the URL parameter as fallback). If the fresh
 * page still fails, the fallback text stays instead of reloading forever.
 */
(function () {
  'use strict';
  var KEY = 'toolscresta:boot-recovery-at';
  var WINDOW_MS = 5 * 60 * 1000;
  var MOUNT_TIMEOUT_MS = 6000;

  function storageGet() {
    try { return window.sessionStorage.getItem(KEY); } catch (e) { return null; }
  }
  function storageSet(value) {
    try {
      window.sessionStorage.setItem(KEY, value);
      return window.sessionStorage.getItem(KEY) === value;
    } catch (e) { return false; }
  }
  function recentlyRecovered(now) {
    var last = Number(storageGet());
    if (Number.isFinite(last) && last > 0 && now - last < WINDOW_MS) return true;
    var marked = Number(new URL(window.location.href).searchParams.get('tc-boot'));
    return Number.isFinite(marked) && marked > 0 && now - marked < WINDOW_MS;
  }

  function clearStaleCaches() {
    var jobs = [];
    if ('serviceWorker' in navigator) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (reg) { return reg.unregister(); }));
      }).catch(function () {}));
    }
    if ('caches' in window) {
      jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (key) { return caches.delete(key); }));
      }).catch(function () {}));
    }
    return Promise.all(jobs);
  }

  function recover() {
    var now = Date.now();
    if (recentlyRecovered(now)) return;
    storageSet(String(now));
    clearStaleCaches().then(function () {
      var url = new URL(window.location.href);
      url.searchParams.set('tc-boot', String(now));
      window.location.replace(url.toString());
    });
  }

  // A controlling service worker should never exist on this site (none is
  // registered). If one from an old experiment controls the page, it can
  // serve stale HTML forever — remove it and reload once, even if the
  // (old) app managed to mount.
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    recover();
    return;
  }

  window.setTimeout(function () {
    if (document.documentElement.dataset.tcMounted === '1') return;
    recover();
  }, MOUNT_TIMEOUT_MS);
})();
