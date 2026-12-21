// My Study Planner (Web) – 4-digit PIN lock gate, Firebase hydration & app loader.
// The plaintext PIN is NOT stored here. Only its SHA-256 hash is embedded, and the
// Firebase base path is derived from the first 16 hex characters of that hash.
(function () {
  "use strict";

  var FB_URL = "https://study-planner-4c9a1-default-rtdb.firebaseio.com";
  var PIN_HASH = "5b761850c1f3fe504690f0b458cd5e1e7167def6f19deb7de7571a00652f5fc5";
  var BASE_PATH = "planner_" + PIN_HASH.slice(0, 16);
  var ROOT_URL = FB_URL + "/" + BASE_PATH;
  var KEYS_URL = ROOT_URL + "/keys.json";
  var META_URL = ROOT_URL + "/meta.json";

  var UNLOCK_KEY = "mspweb_unlocked";
  var HYDRATED_KEY = "mspweb_hydrated";
  var SNAPSHOT_KEY = "mspweb_snapshot";

  // ---------- canonical JSON helpers (shared with sync.js) ----------
  function stable(v) {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    return "{" + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ":" + stable(v[k]);
    }).join(",") + "}";
  }
  function canonValue(v) {
    try { return stable(JSON.parse(JSON.stringify(v))); } catch (e) { return "RAW:" + String(v); }
  }
  function canonRaw(raw) {
    if (raw === null || raw === undefined) return null;
    try { return stable(JSON.parse(raw)); } catch (e) { return "RAW:" + raw; }
  }
  // Each value is stored in Firebase as the exact localStorage string (JSON-encoded),
  // so empty arrays/objects ("[]", "{}") that RTDB would otherwise drop survive a round trip.
  function remoteRaw(v) {
    return typeof v === "string" ? v : JSON.stringify(v);
  }

  window.MSP_CONFIG = {
    FB_URL: FB_URL,
    PIN_HASH: PIN_HASH,
    BASE_PATH: BASE_PATH,
    ROOT_URL: ROOT_URL,
    KEYS_URL: KEYS_URL,
    META_URL: META_URL,
    UNLOCK_KEY: UNLOCK_KEY,
    HYDRATED_KEY: HYDRATED_KEY,
    SNAPSHOT_KEY: SNAPSHOT_KEY,
    startedOffline: false,
    stable: stable,
    canonValue: canonValue,
    canonRaw: canonRaw,
    remoteRaw: remoteRaw
  };

  // ---------- elements ----------
  var html = document.documentElement;
  var card = document.getElementById("lockCard");
  var stagePin = document.getElementById("lockStagePin");
  var stageLoad = document.getElementById("lockStageLoad");
  var dots = Array.prototype.slice.call(document.querySelectorAll("#lockDots .lock-dot"));
  var pad = document.getElementById("lockPad");
  var msg = document.getElementById("lockMsg");
  var sub = document.getElementById("lockSub");
  var loadText = document.getElementById("lockLoadText");
  var spinner = document.getElementById("lockSpinner");
  var retryBtn = document.getElementById("lockRetryBtn");

  var pin = "";
  var busy = false;
  var launched = false;

  // ---------- SHA-256 ----------
  function sha256Hex(str) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error("subtle_unavailable"));
    }
    var data = new TextEncoder().encode(str);
    return window.crypto.subtle.digest("SHA-256", data).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var out = "";
      for (var i = 0; i < bytes.length; i++) out += ("0" + bytes[i].toString(16)).slice(-2);
      return out;
    });
  }

  // ---------- lock UI ----------
  function showStage(which) {
    stagePin.hidden = which !== "pin";
    stageLoad.hidden = which !== "load";
  }
  function updateDots() {
    dots.forEach(function (d, i) { d.classList.toggle("filled", i < pin.length); });
  }
  function setMsg(t) { msg.textContent = t || ""; }

  function shake() {
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
    setTimeout(function () { card.classList.remove("shake"); }, 420);
  }

  function flashKey(k) {
    var b = pad.querySelector('[data-key="' + k + '"]');
    if (!b) return;
    b.classList.add("pressed");
    setTimeout(function () { b.classList.remove("pressed"); }, 110);
  }

  function pressKey(k) {
    if (busy || html.classList.contains("msp-locked") === false) return;
    if (stagePin.hidden) return;
    if (k === "del") {
      if (!pin.length) return;
      pin = pin.slice(0, -1);
      setMsg("");
      updateDots();
      return;
    }
    if (!/^[0-9]$/.test(k)) return;
    if (pin.length >= 4) return;
    pin += k;
    setMsg("");
    updateDots();
    if (pin.length === 4) {
      busy = true;
      setTimeout(submitPin, 130);
    }
  }

  function submitPin() {
    var entered = pin;
    sha256Hex(entered).then(function (h) {
      if (h !== PIN_HASH) {
        shake();
        setMsg("비밀번호가 맞지 않아요. 다시 입력해 주세요.");
        pin = "";
        updateDots();
        busy = false;
        return;
      }
      try { localStorage.setItem(UNLOCK_KEY, "1"); } catch (e) {}
      enterApp();
    }).catch(function () {
      setMsg("이 브라우저에서는 잠금을 확인할 수 없어요. 보안 연결(https)로 열어 주세요.");
      pin = "";
      updateDots();
      busy = false;
    });
  }

  // ---------- Firebase hydration ----------
  function localMspKeys() {
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf("msp_") === 0) keys.push(k);
    }
    return keys;
  }

  function hydrateFromRemote() {
    return fetch(KEYS_URL + "?ts=" + Date.now(), { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      if (data === null || typeof data !== "object" || Array.isArray(data)) data = {};
      var snap = {};
      // Remove local keys that no longer exist remotely, then apply every remote key.
      localMspKeys().forEach(function (k) {
        if (!Object.prototype.hasOwnProperty.call(data, k) || data[k] === null || data[k] === undefined) {
          localStorage.removeItem(k);
        }
      });
      Object.keys(data).forEach(function (k) {
        if (k.indexOf("msp_") !== 0) return;
        var v = data[k];
        if (v === null || v === undefined) return;
        var r = remoteRaw(v);
        localStorage.setItem(k, r);
        snap[k] = canonRaw(r);
      });
      try {
        localStorage.setItem(HYDRATED_KEY, "1");
        localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
      } catch (e) {}
      // Also read the lightweight per-key version map so the sync layer can skip
      // re-downloading unchanged keys right after load.
      return fetch(META_URL + "?ts=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (meta) {
          if (meta === null || typeof meta !== "object" || Array.isArray(meta)) return true;
          var metaClean = {};
          Object.keys(meta).forEach(function (k) {
            if (k.indexOf("msp_") === 0 && meta[k] !== null && meta[k] !== undefined) metaClean[k] = meta[k];
          });
          var missing = Object.keys(data).filter(function (k) {
            return k.indexOf("msp_") === 0 && data[k] !== null && data[k] !== undefined && !(k in metaClean);
          });
          window.MSP_CONFIG.initialMeta = metaClean;
          if (!missing.length) return true;
          var repairs = missing.map(function (k, i) {
            var v = Date.now() + i;
            metaClean[k] = v;
            return fetch(ROOT_URL + "/meta/" + encodeURIComponent(k) + ".json", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: String(v)
            }).catch(function () {});
          });
          return Promise.all(repairs).then(function () {
            window.MSP_CONFIG.initialMeta = metaClean;
            return true;
          });
        });
    }).catch(function () { return false; });
  }

  function showLoadState(text, isError) {
    showStage("load");
    sub.textContent = "My Study Planner";
    loadText.textContent = text;
    spinner.style.display = isError ? "none" : "block";
    retryBtn.hidden = !isError;
  }

  function enterApp() {
    busy = true;
    showLoadState("플래너를 불러오는 중이에요…", false);
    hydrateFromRemote().then(function (ok) {
      if (ok) { launchApp(); return; }
      var cached = false;
      try { cached = localStorage.getItem(HYDRATED_KEY) === "1"; } catch (e) {}
      if (cached) {
        // Network unavailable but we have a previously synced cache: open the app offline.
        window.MSP_CONFIG.startedOffline = true;
        launchApp();
        return;
      }
      showLoadState("인터넷 연결을 확인한 뒤 다시 시도해 주세요.\n처음 불러올 때는 연결이 필요해요.", true);
      busy = false;
    });
  }

  // ---------- App loader ----------
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("script load failed: " + src)); };
      document.body.appendChild(s);
    });
  }

  function launchApp() {
    if (launched) return;
    launched = true;
    loadScript("data.js")
      .then(function () { return loadScript("sync.js"); })
      .then(function () { return loadScript("app.js"); })
      .then(function () {
        html.classList.remove("msp-locked");
        try { document.body.focus(); } catch (e) {}
        if (window.MSP_SYNC && typeof window.MSP_SYNC.start === "function") window.MSP_SYNC.start();
      })
      .catch(function () {
        launched = false;
        showLoadState("앱 파일을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.", true);
        busy = false;
      });
  }

  // ---------- events ----------
  pad.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest(".lock-key") : null;
    if (!btn) return;
    pressKey(btn.dataset.key);
  });

  document.addEventListener("keydown", function (e) {
    if (html.classList.contains("msp-locked") === false) return;
    if (stagePin.hidden) return;
    if (e.key === "Backspace") { e.preventDefault(); flashKey("del"); pressKey("del"); return; }
    if (e.key === "Enter") {
      if (!busy && pin.length === 4) { busy = true; submitPin(); }
      return;
    }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); flashKey(e.key); pressKey(e.key); }
  });

  retryBtn.addEventListener("click", function () {
    if (busy) return;
    enterApp();
  });

  // ---------- boot ----------
  var unlocked = false;
  try { unlocked = localStorage.getItem(UNLOCK_KEY) === "1"; } catch (e) {}

  if (unlocked) {
    busy = true;
    showLoadState("플래너를 불러오는 중이에요…", false);
    enterApp();
  } else {
    showStage("pin");
    updateDots();
  }
})();
