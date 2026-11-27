/* PromptCraft — التخزين والتطبيع والتحقق من المخطط
   يعمل محلياً بالكامل. لا شبكة ولا تتبّع. */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  /* ================= أدوات نصية ================= */

  var AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  var AR_PUNCT = /[^\p{L}\p{N}\s]/gu;

  function normalizeArabic(input) {
    var s = String(input == null ? "" : input);
    try {
      s = s.normalize("NFKC");
    } catch (e) {
      /* تجاهل */
    }
    s = s.replace(AR_DIACRITICS, "");
    s = s.replace(/[أإآٱ]/g, "ا");
    s = s.replace(/ى/g, "ي");
    s = s.replace(/ؤ/g, "و");
    s = s.replace(/ئ/g, "ي");
    s = s.replace(/ة/g, "ه");
    s = s.replace(AR_PUNCT, " ");
    s = s.replace(/\s+/g, " ").trim().toLowerCase();
    return s;
  }

  function escapeHtml(input) {
    return String(input == null ? "" : input)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function firstLine(input) {
    var s = String(input == null ? "" : input).trim();
    if (!s) return "";
    return s.split(/\r?\n/)[0].trim();
  }

  function truncate(input, max) {
    var s = String(input == null ? "" : input).replace(/\s+/g, " ").trim();
    var n = Number(max) || 120;
    return s.length > n ? s.slice(0, n - 1).replace(/[،؛\s]+$/, "") + "…" : s;
  }

  function toArray(value) {
    if (Array.isArray(value)) {
      return value.map(function (x) { return String(x == null ? "" : x).trim(); }).filter(Boolean);
    }
    if (typeof value === "string") {
      return value
        .split(/\r?\n|[,،;؛]+/)
        .map(function (x) { return x.trim(); })
        .filter(Boolean);
    }
    return [];
  }

  function unique(list) {
    var seen = Object.create(null);
    var out = [];
    (list || []).forEach(function (item) {
      var key = typeof item === "string" ? normalizeArabic(item) : String(item);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(item);
    });
    return out;
  }

  PF.text = {
    normalizeArabic: normalizeArabic,
    escapeHtml: escapeHtml,
    firstLine: firstLine,
    truncate: truncate,
    toArray: toArray,
    unique: unique
  };

  PF.normalizeArabic = normalizeArabic;

  /* ================= مفاتيح التخزين ================= */

  var KEYS = {
    library: "promptcraft.library.v1",
    settings: "promptcraft.settings.v1",
    seedVersion: "promptcraft.seed.version",
    assets: "promptcraft.assets",
    seedCache: "promptcraft.seed.cache.v1"
  };

  var storageAvailable = (function () {
    try {
      var k = "__pf_probe__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function readJSON(key, fallback) {
    if (!storageAvailable) return fallback;
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    if (!storageAvailable) return { ok: false, error: "storage-unavailable" };
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e && e.name ? e.name : "write-failed" };
    }
  }

  /* ================= IndexedDB ================= */

  var DB_NAME = "promptcraft.assets";
  var DB_STORE = "kv";
  var dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("indexeddb-unavailable"));
        return;
      }
      var req;
      try {
        req = indexedDB.open(DB_NAME, 1);
      } catch (e) {
        reject(e);
        return;
      }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("indexeddb-open-failed")); };
      req.onblocked = function () { reject(new Error("indexeddb-blocked")); };
    }).catch(function (err) {
      dbPromise = null;
      throw err;
    });
    return dbPromise;
  }

  function idbSet(key, value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error("indexeddb-write-failed")); };
        tx.onabort = function () { reject(tx.error || new Error("indexeddb-aborted")); };
      });
    });
  }

  function idbGet(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readonly");
        var req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result == null ? null : req.result); };
        req.onerror = function () { reject(req.error || new Error("indexeddb-read-failed")); };
      });
    });
  }

  function idbDel(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error("indexeddb-delete-failed")); };
      });
    });
  }

  /* ================= المعرّفات ================= */

  function makeId(prefix) {
    var p = prefix || "pf-u";
    var rand;
    try {
      if (global.crypto && typeof global.crypto.randomUUID === "function") {
        rand = global.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      }
    } catch (e) {
      rand = "";
    }
    if (!rand) {
      rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
    }
    return p + "-" + Date.now().toString(36) + "-" + rand;
  }

  /* ================= التحقق من عنصر ================= */

  var LEVELS = ["simple", "advanced", "expert"];
  var LANGUAGES = ["ar", "en", "mixed"];
  var BLOCK_KEYS = ["role", "audience", "goal", "constraints", "format", "success", "examples", "tone"];
  var LIST_BLOCKS = { constraints: true, success: true, examples: true };

  function safeString(value, max) {
    var s = typeof value === "string" ? value : value == null ? "" : String(value);
    s = s.trim();
    return max && s.length > max ? s.slice(0, max) : s;
  }

  function safeDate(value, fallback) {
    var s = typeof value === "string" ? value : "";
    if (s && !isNaN(Date.parse(s))) return s;
    return fallback;
  }

  function sanitizeBlocks(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    var out = {};
    BLOCK_KEYS.forEach(function (key) {
      if (LIST_BLOCKS[key]) {
        out[key] = unique(toArray(src[key]));
      } else {
        out[key] = safeString(src[key], 4000);
      }
    });
    return out;
  }

  function sanitizeSnapshots(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(function (s) { return s && typeof s === "object" && typeof s.body === "string" && s.body.trim(); })
      .slice(0, 20)
      .map(function (s) {
        return {
          id: typeof s.id === "string" && s.id ? s.id : makeId("pf-snap"),
          at: safeDate(s.at, new Date().toISOString()),
          label: safeString(s.label, 80),
          body: String(s.body),
          blocks: sanitizeBlocks(s.blocks),
          adapter: safeString(s.adapter, 20)
        };
      });
  }

  /**
   * يتحقق من عنصر ويحوله إلى مخطط PromptCraft.
   * @returns {object|null} null إذا لم يوجد body صالح.
   */
  function sanitizeItem(raw, categories, options) {
    var opts = options || {};
    if (!raw || typeof raw !== "object") return null;

    var body = typeof raw.body === "string" ? raw.body.trim() : "";
    if (!body) return null;

    var catIds = Object.create(null);
    (categories || []).forEach(function (c) { catIds[c.id] = true; });
    if (!catIds.custom) catIds.custom = true;

    var category = safeString(raw.category, 40);
    if (!catIds[category]) category = "custom";

    var level = safeString(raw.level, 20);
    if (LEVELS.indexOf(level) === -1) level = "advanced";

    var language = safeString(raw.language, 10);
    if (LANGUAGES.indexOf(language) === -1) language = "ar";

    var tags = unique(toArray(raw.tags)).slice(0, 12);
    var title = safeString(raw.title, 160) || truncate(firstLine(body), 90) || "برومبت بدون عنوان";

    var now = new Date().toISOString();
    var createdAt = safeDate(raw.createdAt, now);
    var updatedAt = safeDate(raw.updatedAt, createdAt);

    var id = safeString(raw.id, 120);
    var existing = opts.existingIds;
    function idTaken(value) {
      if (!existing) return false;
      return typeof existing.has === "function" ? existing.has(value) : !!existing[value];
    }
    if (!id || idTaken(id)) {
      id = makeId("pf-u");
      if (idTaken(id)) id = makeId("pf-u");
    }

    var source = raw.source === "seed" && !opts.forceUser ? "seed" : "user";

    var item = {
      id: id,
      title: title,
      category: category,
      tags: tags,
      language: language,
      level: level,
      variables: PF.variables ? PF.variables.extract(body) : extractVariablesFallback(body),
      blocks: sanitizeBlocks(raw.blocks),
      body: body,
      summary: safeString(raw.summary, 300),
      source: source,
      version: Number.isFinite(Number(raw.version)) && Number(raw.version) > 0 ? Math.floor(Number(raw.version)) : 1,
      variant: safeString(raw.variant, 20) || "standard",
      createdAt: createdAt,
      updatedAt: updatedAt,
      snapshots: sanitizeSnapshots(raw.snapshots)
    };

    return item;
  }

  function extractVariablesFallback(text) {
    var re = /\{\{\s*([^{}]+?)\s*\}\}/g;
    var out = [];
    var seen = Object.create(null);
    var m;
    while ((m = re.exec(String(text || ""))) !== null) {
      var name = m[1].trim();
      if (!name || seen[name]) continue;
      seen[name] = true;
      out.push("{{" + name + "}}");
    }
    return out;
  }

  /* ================= المستخدم ================= */

  function loadUserItems() {
    var parsed = readJSON(KEYS.library, []);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.items)) return parsed.items;
    return [];
  }

  function saveUserItems(items) {
    /* نحافظ على الشكل القديم: مصفوفة. هذا يضمن Migration-safe. */
    return writeJSON(KEYS.library, items || []);
  }

  /* ================= الإعدادات ================= */

  var DEFAULT_SETTINGS = {
    language: "ar",
    adapter: "markdown",
    provider: "chatgpt",
    copyMode: "fill",
    lastView: "forge",
    draft: null,
    snapshots: {},
    lastCategory: "all",
    lastLevel: "all",
    lastLanguage: "all",
    lastVariables: {},
    userSnapshots: true
  };

  function loadSettings() {
    var raw = readJSON(KEYS.settings, {});
    var out = {};
    Object.keys(DEFAULT_SETTINGS).forEach(function (k) { out[k] = DEFAULT_SETTINGS[k]; });
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        if (raw[k] !== undefined) out[k] = raw[k];
      });
    }
    if (typeof out.adapter !== "string" || !out.adapter) out.adapter = "markdown";
    if (out.copyMode !== "raw") out.copyMode = "fill";
    if (!out.snapshots || typeof out.snapshots !== "object") out.snapshots = {};
    if (!out.lastVariables || typeof out.lastVariables !== "object") out.lastVariables = {};
    return out;
  }

  function saveSettings(settings) {
    return writeJSON(KEYS.settings, settings || {});
  }

  /* ================= إصدار البذرة ================= */

  function getSeedVersion() {
    if (!storageAvailable) return null;
    try {
      var raw = localStorage.getItem(KEYS.seedVersion);
      if (!raw) return null;
      var n = Number(raw);
      return Number.isFinite(n) ? n : raw;
    } catch (e) {
      return null;
    }
  }

  function setSeedVersion(version) {
    if (!storageAvailable) return { ok: false, error: "storage-unavailable" };
    try {
      localStorage.setItem(KEYS.seedVersion, String(version));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "write-failed" };
    }
  }

  /* ================= ذاكرة البذرة ================= */

  function getSeedCache(version) {
    var key = "library.seed." + version;
    return idbGet(key).then(function (value) {
      if (value) return value;
      /* بديل احتياطي يعمل عندما يُحجب IndexedDB على file:// */
      var local = readJSON(KEYS.seedCache, null);
      if (local && Number(local.version) === Number(version) && Array.isArray(local.prompts)) {
        return local;
      }
      return null;
    }).catch(function () {
      var local = readJSON(KEYS.seedCache, null);
      if (local && Number(local.version) === Number(version) && Array.isArray(local.prompts)) {
        return local;
      }
      return null;
    });
  }

  function setSeedCache(version, payload) {
    var key = "library.seed." + version;
    return idbSet(key, payload).then(function () {
      return true;
    }).catch(function () {
      var result = writeJSON(KEYS.seedCache, payload);
      return result.ok;
    });
  }

  function clearSeedCache(version) {
    var key = "library.seed." + version;
    var jobs = [idbDel(key).catch(function () { return false; })];
    try { localStorage.removeItem(KEYS.seedCache); } catch (e) { /* تجاهل */ }
    if (storageAvailable) {
      try { localStorage.removeItem(KEYS.seedVersion); } catch (e2) { /* تجاهل */ }
    }
    return Promise.all(jobs);
  }

  PF.storage = {
    KEYS: KEYS,
    available: storageAvailable,
    readJSON: readJSON,
    writeJSON: writeJSON,
    loadUserItems: loadUserItems,
    saveUserItems: saveUserItems,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    getSeedVersion: getSeedVersion,
    setSeedVersion: setSeedVersion,
    getSeedCache: getSeedCache,
    setSeedCache: setSeedCache,
    clearSeedCache: clearSeedCache,
    idbGet: idbGet,
    idbSet: idbSet,
    idbDel: idbDel,
    makeId: makeId,
    sanitizeItem: sanitizeItem,
    sanitizeBlocks: sanitizeBlocks,
    extractVariables: extractVariablesFallback,
    LEVELS: LEVELS,
    LANGUAGES: LANGUAGES,
    BLOCK_KEYS: BLOCK_KEYS
  };

  /* ندعم الاستدعاء من Node للاختبارات */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = PF.storage;
  }
})(typeof window !== "undefined" ? window : globalThis);
