/* PromptCraft — تحميل البذرة مرة واحدة وتخزينها بإصدار */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var cachePayload = null;

  function sanitizeCategories(raw) {
    var out = [];
    var seen = Object.create(null);
    (Array.isArray(raw) ? raw : []).forEach(function (c) {
      if (!c || typeof c !== "object") return;
      var id = String(c.id || "").trim();
      if (!id || seen[id]) return;
      seen[id] = true;
      out.push({
        id: id,
        label: String(c.label || id).trim(),
        icon: String(c.icon || "•").trim(),
        description: String(c.description || "").trim()
      });
    });
    if (!seen.custom) {
      out.push({ id: "custom", label: "مخصّص", icon: "✳", description: "برومبتات مخصصة" });
    }
    return out;
  }

  function sanitizeRecipes(raw, categories) {
    var catIds = Object.create(null);
    categories.forEach(function (c) { catIds[c.id] = true; });
    var out = [];
    var seen = Object.create(null);
    (Array.isArray(raw) ? raw : []).forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var id = String(r.id || "").trim();
      if (!id || seen[id]) return;
      seen[id] = true;
      var category = String(r.category || "custom").trim();
      if (!catIds[category]) category = "custom";
      var defaults = PF.composer.normalizeBlocks(r.defaults || {});
      out.push({
        id: id,
        label: String(r.label || id).trim(),
        icon: String(r.icon || "✳").trim(),
        category: category,
        description: String(r.description || "").trim(),
        defaults: defaults
      });
    });
    return out;
  }

  function getBundle() {
    if (global.PF_SEED_BUNDLE && Array.isArray(global.PF_SEED_BUNDLE.prompts)) {
      return Promise.resolve(global.PF_SEED_BUNDLE);
    }
    if (global.location && global.location.protocol === "file:") {
      return Promise.reject(new Error("ملف البذرة المدمج غير موجود. أعد توليد data/seed-embedded.js."));
    }
    return fetch("data/library.seed.json", { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("تعذّر تحميل data/library.seed.json (" + res.status + ")");
      return res.json();
    });
  }

  function load() {
    if (PF.seed && PF.seed.data) return Promise.resolve(PF.seed.data);
    if (PF.seed && PF.seed.loading) return PF.seed.loading;

    var promise = getBundle().then(function (bundle) {
      var version = Number(bundle.version) || 1;
      var categories = sanitizeCategories(bundle.categories);
      var recipes = sanitizeRecipes(bundle.recipes, categories);
      var cacheHit = false;

      function finish(rawPrompts, source) {
        var seenIds = Object.create(null);
        var prompts = [];
        (Array.isArray(rawPrompts) ? rawPrompts : []).forEach(function (raw) {
          var item = PF.storage.sanitizeItem(raw, categories, { existingIds: seenIds });
          if (!item) return;
          seenIds[item.id] = true;
          item.source = "seed";
          prompts.push(item);
        });
        var data = {
          version: version,
          generatedAt: bundle.generatedAt || "",
          categories: categories,
          recipes: recipes,
          prompts: prompts,
          count: prompts.length,
          source: source,
          cacheHit: cacheHit
        };
        PF.recipes.setData(categories, recipes);
        PF.seed.data = data;
        return data;
      }

      var cachedVersion = PF.storage.getSeedVersion();
      var cacheJob = null;
      if (cachedVersion === version) {
        cacheJob = PF.storage.getSeedCache(version).then(function (cached) {
          if (cached && Array.isArray(cached.prompts) && cached.prompts.length) {
            cacheHit = true;
            return finish(cached.prompts, "cache");
          }
          return null;
        });
      } else {
        cacheJob = Promise.resolve(null);
      }

      return cacheJob.then(function (result) {
        if (result) return result;
        return finish(bundle.prompts, "bundle-embedded");
      }).then(function (data) {
        if (cacheHit) return data;
        cachePayload = {
          version: version,
          savedAt: new Date().toISOString(),
          prompts: data.prompts
        };
        return PF.storage.setSeedCache(version, cachePayload).then(function (saved) {
          if (saved) PF.storage.setSeedVersion(version);
          return data;
        }).catch(function () {
          return data;
        });
      });
    });

    PF.seed = PF.seed || {};
    PF.seed.loading = promise;
    return promise.then(function (data) {
      PF.seed.loading = null;
      return data;
    }, function (err) {
      PF.seed.loading = null;
      throw err;
    });
  }

  PF.seed = {
    data: null,
    loading: null,
    load: load,
    getPrompt: function (id) {
      if (!PF.seed.data) return null;
      for (var i = 0; i < PF.seed.data.prompts.length; i++) {
        if (PF.seed.data.prompts[i].id === id) return PF.seed.data.prompts[i];
      }
      return null;
    },
    refresh: function () {
      var version = PF.seed.data ? PF.seed.data.version : 1;
      PF.seed.data = null;
      return PF.storage.clearSeedCache(version).then(function () {
        return load();
      });
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
