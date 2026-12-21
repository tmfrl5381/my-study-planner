// My Study Planner (Web) – per-key Firebase Realtime Database sync.
// Every msp_* localStorage key is mirrored at  <root>/keys/<encoded key>.json
// A tiny <root>/meta.json file holds a version number per key so the 10-second
// poll only downloads data that actually changed (workbook covers are large).
(function () {
  "use strict";

  var cfg = window.MSP_CONFIG;
  if (!cfg) return;
  var ROOT_URL = cfg.ROOT_URL;
  var KEYS_BASE = ROOT_URL + "/keys/";
  var META_URL = cfg.META_URL;
  var META_BASE = ROOT_URL + "/meta/";
  var SNAPSHOT_KEY = cfg.SNAPSHOT_KEY;
  var canValue = cfg.canonValue;
  var canRaw = cfg.canonRaw;
  var remoteRaw = cfg.remoteRaw || function (v) { return typeof v === "string" ? v : JSON.stringify(v); };

  // Capture the native methods before we wrap them.
  var origGet = Storage.prototype.getItem;
  var origSet = Storage.prototype.setItem;
  var origRemove = Storage.prototype.removeItem;

  var applyingRemote = false;
  var dirty = new Set();          // keys whose local value still needs to be pushed
  var pushTimers = {};            // key -> debounce timer id
  var metaLocal = {};             // key -> last known remote version
  var snapshot = {};              // key -> canonical JSON of last synced value
  var pushedThisSession = false;  // whether we have written anything in this session

  var inFlight = 0;
  var pulling = null;
  var status = "syncing";         // syncing | synced | error | offline
  var lastSyncAt = null;
  var pendingRender = false;
  var started = false;
  var POLL_MS = 10000;

  function isMsp(k) { return typeof k === "string" && k.indexOf("msp_") === 0; }
  function noop() {}

  function localKeys() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (isMsp(k)) out.push(k);
    }
    return out;
  }

  // ---------- snapshot (survives reloads to detect offline edits) ----------
  function loadSnapshot() {
    try { snapshot = JSON.parse(origGet.call(localStorage, SNAPSHOT_KEY) || "{}") || {}; }
    catch (e) { snapshot = {}; }
  }
  function saveSnapshot() {
    try { origSet.call(localStorage, SNAPSHOT_KEY, JSON.stringify(snapshot)); } catch (e) {}
  }

  // ---------- status UI ----------
  function fmtTime(d) {
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }
  function effectiveStatus() {
    if (navigator.onLine === false) return "offline";
    return status;
  }
  function statusTitle() {
    var s = effectiveStatus();
    if (s === "offline") return "오프라인";
    if (s === "error") return "동기화 오류";
    if (s === "syncing") return "동기화 중";
    return "동기화됨";
  }
  function statusDesc() {
    var s = effectiveStatus();
    var t = lastSyncAt ? fmtTime(lastSyncAt) : "";
    if (s === "offline") return "오프라인 상태예요. 연결되면 자동으로 동기화돼요." + (t ? " (마지막 확인 " + t + ")" : "");
    if (s === "error") return "동기화에 문제가 생겼어요. 잠시 후 자동으로 다시 시도할게요." + (t ? " (마지막 성공 " + t + ")" : "");
    if (s === "syncing") return "동기화 중이에요…";
    return "실시간 동기화 켜짐" + (t ? " · 마지막 확인 " + t : "");
  }
  function updateStatusUI() {
    var dot = document.getElementById("syncDot");
    if (dot) {
      var s = effectiveStatus();
      dot.classList.remove("synced", "syncing", "error", "offline");
      dot.classList.add(s);
      dot.title = statusTitle();
      dot.setAttribute("aria-label", statusTitle());
    }
    var txt = document.getElementById("syncStatusText");
    if (txt) txt.textContent = statusDesc();
  }
  function setStatus(s) {
    status = s;
    updateStatusUI();
  }

  // ---------- local write hook ----------
  Storage.prototype.setItem = function (key, value) {
    var r = origSet.call(this, key, value);
    if (this === window.localStorage && !applyingRemote && isMsp(key)) schedulePush(key);
    return r;
  };
  Storage.prototype.removeItem = function (key) {
    var r = origRemove.call(this, key);
    if (this === window.localStorage && !applyingRemote && isMsp(key)) schedulePush(key);
    return r;
  };

  function schedulePush(key) {
    dirty.add(key);
    if (pushTimers[key]) clearTimeout(pushTimers[key]);
    pushTimers[key] = setTimeout(function () {
      delete pushTimers[key];
      pushKey(key).catch(noop);
    }, 250);
    setStatus("syncing");
  }

  // ---------- push one key ----------
  function nextVersion(key) {
    var prev = typeof metaLocal[key] === "number" ? metaLocal[key] : 0;
    return Math.max(Date.now(), prev + 1);
  }

  function pushKey(key) {
    var raw = origGet.call(localStorage, key);
    var url = KEYS_BASE + encodeURIComponent(key) + ".json";
    var metaUrl = META_BASE + encodeURIComponent(key) + ".json";
    var isDelete = raw === null;
    var version = nextVersion(key);
    var dataOpts;
    if (isDelete) {
      dataOpts = { method: "DELETE" };
    } else {
      dataOpts = { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(raw) };
    }
    inFlight++;
    pushedThisSession = true;
    setStatus("syncing");

    return fetch(url, dataOpts).then(function (res) {
      if (!res.ok) throw new Error("data HTTP " + res.status);
      var mOpts = isDelete
        ? { method: "DELETE" }
        : { method: "PUT", headers: { "Content-Type": "application/json" }, body: String(version) };
      return fetch(metaUrl + "?ts=" + Date.now(), mOpts);
    }).then(function (res) {
      if (!res.ok) throw new Error("meta HTTP " + res.status);
      // Success: update bookkeeping only if the local value has not changed meanwhile.
      var nowRaw = origGet.call(localStorage, key);
      if (isDelete) {
        if (nowRaw === null) {
          dirty.delete(key);
          delete snapshot[key];
          delete metaLocal[key];
        }
      } else {
        metaLocal[key] = version;
        if (nowRaw === raw) {
          dirty.delete(key);
          snapshot[key] = canRaw(raw);
        }
      }
      saveSnapshot();
      doneInFlight();
    }).catch(function (err) {
      doneInFlight();
      setStatus("error");
      throw err;
    });
  }

  function doneInFlight() {
    inFlight--;
    if (inFlight < 0) inFlight = 0;
    if (inFlight === 0 && dirty.size === 0 && Object.keys(pushTimers).length === 0) {
      lastSyncAt = new Date();
      setStatus("synced");
    } else {
      updateStatusUI();
    }
  }

  function flushDirty() {
    Array.from(dirty).forEach(function (key) {
      if (pushTimers[key]) { clearTimeout(pushTimers[key]); delete pushTimers[key]; }
      pushKey(key).catch(noop);
    });
  }

  // ---------- pull (metadata check + fetch only changed keys) ----------
  function fetchKeyData(key) {
    return fetch(KEYS_BASE + encodeURIComponent(key) + ".json?ts=" + Date.now(), { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("key HTTP " + res.status);
      return res.json();
    });
  }

  function applyRemoteKey(key, value) {
    var raw = origGet.call(localStorage, key);
    if (value === null || value === undefined) {
      if (raw !== null) {
        applyingRemote = true;
        try { origRemove.call(localStorage, key); } finally { applyingRemote = false; }
        snapshot[key] = null;
        delete snapshot[key];
        return true;
      }
      delete snapshot[key];
      return false;
    }
    var rc = canRaw(remoteRaw(value));
    if (canRaw(raw) !== rc) {
      applyingRemote = true;
      try { origSet.call(localStorage, key, remoteRaw(value)); } finally { applyingRemote = false; }
      snapshot[key] = rc;
      return true;
    }
    snapshot[key] = rc;
    return false;
  }

  function pull() {
    if (pulling) return pulling;
    pulling = fetch(META_URL + "?ts=" + Date.now(), { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("meta HTTP " + res.status);
      return res.json();
    }).then(function (meta) {
      if (meta === null || typeof meta !== "object" || Array.isArray(meta)) meta = {};
      var remoteKeys = Object.keys(meta).filter(isMsp);
      var changed = false;
      var toFetch = [];

      remoteKeys.forEach(function (key) {
        if (dirty.has(key) || pushTimers[key]) return;
        var v = meta[key];
        if (metaLocal[key] !== v) toFetch.push(key);
      });

      return Promise.all(toFetch.map(function (key) {
        return fetchKeyData(key).then(function (value) {
          if (dirty.has(key)) return;
          if (applyRemoteKey(key, value)) changed = true;
          metaLocal[key] = meta[key];
          return key;
        });
      })).then(function () {
        // Keys that exist locally (and were synced before) but are gone from remote -> remove.
        localKeys().forEach(function (key) {
          if (dirty.has(key) || pushTimers[key]) return;
          if (!Object.prototype.hasOwnProperty.call(meta, key) && Object.prototype.hasOwnProperty.call(metaLocal, key)) {
            applyingRemote = true;
            try { origRemove.call(localStorage, key); } finally { applyingRemote = false; }
            delete snapshot[key];
            delete metaLocal[key];
            changed = true;
          }
        });
        saveSnapshot();
        lastSyncAt = new Date();
        if (dirty.size) flushDirty();
        if (changed) requestRender();
        if (inFlight === 0 && dirty.size === 0 && !Object.keys(pushTimers).length) setStatus("synced");
        else updateStatusUI();
      });
    }).catch(function (err) {
      setStatus(navigator.onLine === false ? "offline" : "error");
      throw err;
    }).finally(function () {
      pulling = null;
    });
    return pulling;
  }

  // ---------- re-render ----------
  function canRenderNow() {
    var m = document.getElementById("modalBackdrop");
    if (m && m.classList.contains("open")) return false;
    var ae = document.activeElement;
    if (ae && ae !== document.body) {
      var tag = ae.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ae.isContentEditable) return false;
      // A confirmation dialog button or similar would also be inside the modal (checked above).
      if (ae.closest && ae.closest("#modalBackdrop")) return false;
    }
    return true;
  }
  function requestRender() {
    pendingRender = true;
    tryRender();
  }
  function tryRender() {
    if (!pendingRender) return;
    if (document.hidden) return;
    if (!canRenderNow()) return;
    pendingRender = false;
    if (window.MSP && typeof window.MSP.renderAll === "function") {
      window.MSP.renderAll();
    }
    updateStatusUI();
  }

  // ---------- public API ----------
  function syncNow(manual) {
    flushDirty();
    var p = pull();
    if (manual) {
      p.then(function () {
        if (window.MSP && typeof window.MSP.showToast === "function") {
          window.MSP.showToast(window.MSP_SYNC.status() === "synced" ? "동기화했어요" : "동기화는 연결되면 다시 시도돼요");
        }
        updateStatusUI();
      }).catch(function () {
        if (window.MSP && typeof window.MSP.showToast === "function") window.MSP.showToast("동기화하지 못했어요. 연결을 확인해 주세요.");
        updateStatusUI();
      });
    }
    return p.catch(noop);
  }

  function lock() {
    try { origRemove.call(localStorage, cfg.UNLOCK_KEY); } catch (e) {}
    location.reload();
  }

  function start() {
    if (started) return;
    started = true;

    loadSnapshot();

    if (cfg.initialMeta && typeof cfg.initialMeta === "object") {
      Object.keys(cfg.initialMeta).forEach(function (key) {
        if (isMsp(key)) metaLocal[key] = cfg.initialMeta[key];
      });
    }

    if (cfg.startedOffline) {
      // Opened from a cached copy without network: anything that differs from the
      // last synced snapshot is a pending local change.
      localKeys().forEach(function (key) {
        var c = canRaw(origGet.call(localStorage, key));
        if (snapshot[key] !== c) dirty.add(key);
      });
      Object.keys(snapshot).forEach(function (key) {
        if (origGet.call(localStorage, key) === null) dirty.add(key);
      });
      setStatus("offline");
    } else {
      // After a fresh hydrate the local copy matches remote.
      setStatus("synced");
    }

    lastSyncAt = new Date();
    updateStatusUI();

    if (dirty.size && navigator.onLine !== false) flushDirty();

    setInterval(function () {
      if (document.hidden) return;
      pull().catch(noop);
    }, POLL_MS);

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) {
        tryRender();
        pull().catch(noop);
      }
    });
    window.addEventListener("focus", function () { pull().catch(noop); });
    window.addEventListener("online", function () { pull().catch(noop); });
    window.addEventListener("offline", function () { setStatus("offline"); });

    // Retry a deferred re-render once the user closes a modal / leaves the field.
    setInterval(tryRender, 1000);

    // Initial check (no-op visually; repairs any meta entries missing on the server).
    pull().catch(noop);
  }

  window.MSP_SYNC = {
    start: start,
    lock: lock,
    pull: pull,
    syncNow: syncNow,
    flushDirty: flushDirty,
    updateStatusUI: updateStatusUI,
    status: effectiveStatus
  };
})();
