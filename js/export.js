/* PromptCraft — تصدير واستيراد JSON مع منع التكرار */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  function buildExport(items, settings) {
    return {
      app: "PromptCraft",
      schema: 1,
      exportedAt: new Date().toISOString(),
      count: (items || []).length,
      settings: settings ? {
        adapter: settings.adapter,
        provider: settings.provider,
        copyMode: settings.copyMode
      } : undefined,
      items: (items || []).map(function (item) {
        return {
          id: item.id,
          title: item.title,
          category: item.category,
          tags: item.tags,
          language: item.language,
          level: item.level,
          variables: item.variables,
          blocks: item.blocks,
          body: item.body,
          summary: item.summary,
          source: "user",
          version: item.version,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          snapshots: item.snapshots || []
        };
      })
    };
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function stamp() {
    var d = new Date();
    function pad(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes());
  }

  function extractList(parsed) {
    if (Array.isArray(parsed)) return parsed;
    if (!parsed || typeof parsed !== "object") return [];
    if (Array.isArray(parsed.items)) return parsed.items;
    if (Array.isArray(parsed.prompts)) return parsed.prompts;
    if (Array.isArray(parsed.library)) return parsed.library;
    if (parsed.data) {
      if (Array.isArray(parsed.data.items)) return parsed.data.items;
      if (Array.isArray(parsed.data.prompts)) return parsed.data.prompts;
    }
    return [];
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(reader.error || new Error("read-failed")); };
      reader.readAsText(file, "utf-8");
    });
  }

  function parseImport(text, options) {
    var opts = options || {};
    var categories = opts.categories || [];
    var existing = opts.existing || [];
    var parsed;
    try {
      parsed = JSON.parse(String(text || ""));
    } catch (e) {
      return { ok: false, error: "ملف JSON غير صالح.", items: [], total: 0, rejected: 0, duplicates: 0 };
    }

    var list = extractList(parsed);
    if (!list.length) {
      return { ok: false, error: "لم أجد أي برومبتات في الملف.", items: [], total: 0, rejected: 0, duplicates: 0 };
    }

    var existingIds = Object.create(null);
    var existingBodies = Object.create(null);
    existing.forEach(function (item) {
      existingIds[item.id] = true;
      existingBodies[PF.normalizeArabic(item.body)] = true;
    });

    var incoming = [];
    var rejected = 0;
    var duplicates = 0;

    list.forEach(function (raw) {
      if (!raw || typeof raw !== "object" || typeof raw.body !== "string" || !raw.body.trim()) {
        rejected++;
        return;
      }
      var bodyKey = PF.normalizeArabic(raw.body);
      if (!bodyKey || existingBodies[bodyKey]) {
        duplicates++;
        return;
      }
      var item = PF.storage.sanitizeItem(raw, categories, {
        existingIds: existingIds,
        forceUser: true
      });
      if (!item) {
        rejected++;
        return;
      }
      if (existingBodies[PF.normalizeArabic(item.body)]) {
        duplicates++;
        return;
      }
      existingBodies[PF.normalizeArabic(item.body)] = true;
      existingIds[item.id] = true;
      item.source = "user";
      incoming.push(item);
    });

    return {
      ok: true,
      items: incoming,
      total: list.length,
      rejected: rejected,
      duplicates: duplicates
    };
  }

  function merge(existing, incoming) {
    var seenBodies = Object.create(null);
    var seenIds = Object.create(null);
    var out = [];
    (existing || []).concat(incoming || []).forEach(function (item) {
      var bodyKey = PF.normalizeArabic(item.body);
      if (!bodyKey || seenBodies[bodyKey]) return;
      seenBodies[bodyKey] = true;
      if (seenIds[item.id]) {
        item.id = PF.storage.makeId("pf-u");
      }
      seenIds[item.id] = true;
      out.push(item);
    });
    return out;
  }

  function safeFileName(prefix) {
    return (prefix || "promptcraft") + "-" + stamp() + ".json";
  }

  PF.exporter = {
    buildExport: buildExport,
    download: download,
    readFile: readFile,
    parseImport: parseImport,
    merge: merge,
    safeFileName: safeFileName,
    stamp: stamp
  };
})(typeof window !== "undefined" ? window : globalThis);
