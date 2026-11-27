/* PromptCraft — منطق المكتبة: بحث عربي، تصفية، فرز، إحصاء */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var LEVEL_LABELS = { simple: "بسيط", advanced: "متقدم", expert: "خبير" };
  var LANGUAGE_LABELS = { ar: "العربية", en: "English", mixed: "مختلط" };

  function levelLabel(level) {
    return LEVEL_LABELS[level] || LEVEL_LABELS.advanced;
  }

  function languageLabel(lang) {
    return LANGUAGE_LABELS[lang] || LANGUAGE_LABELS.ar;
  }

  function categoryLabel(id) {
    return PF.categories ? PF.categories.label(id) : id;
  }

  function haystack(item) {
    var parts = [
      item.title,
      item.summary,
      item.body,
      categoryLabel(item.category),
      levelLabel(item.level),
      languageLabel(item.language),
      item.id
    ];
    (item.tags || []).forEach(function (t) { parts.push(t); });
    (item.variables || []).forEach(function (v) { parts.push(v); });
    return PF.normalizeArabic(parts.filter(Boolean).join(" "));
  }

  function matches(item, query) {
    var q = PF.normalizeArabic(query);
    if (!q) return true;
    var hay = haystack(item);
    return q.split(" ").every(function (token) {
      return hay.indexOf(token) !== -1;
    });
  }

  function filter(items, options) {
    var opts = options || {};
    var query = opts.query || "";
    var category = opts.category || "all";
    var level = opts.level || "all";
    var language = opts.language || "all";
    var source = opts.source || "all";
    return (items || []).filter(function (item) {
      if (category !== "all" && item.category !== category) return false;
      if (level !== "all" && item.level !== level) return false;
      if (language !== "all" && item.language !== language) return false;
      if (source !== "all" && item.source !== source) return false;
      return matches(item, query);
    });
  }

  function sort(items, mode) {
    var list = (items || []).slice();
    if (mode === "title") {
      return list.sort(function (a, b) {
        return String(a.title).localeCompare(String(b.title), "ar");
      });
    }
    if (mode === "newest") {
      return list.sort(function (a, b) {
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
    }
    if (mode === "level") {
      var rank = { expert: 0, advanced: 1, simple: 2 };
      return list.sort(function (a, b) {
        return (rank[a.level] || 1) - (rank[b.level] || 1);
      });
    }
    /* الافتراضي: المخصّص أولاً ثم ترتيب البذرة */
    return list.sort(function (a, b) {
      if (a.source !== b.source) return a.source === "user" ? -1 : 1;
      return 0;
    });
  }

  function stats(items) {
    var out = {
      total: items.length,
      seed: 0,
      user: 0,
      categories: Object.create(null),
      levels: { simple: 0, advanced: 0, expert: 0 },
      variables: 0
    };
    items.forEach(function (item) {
      if (item.source === "user") out.user++;
      else out.seed++;
      out.categories[item.category] = (out.categories[item.category] || 0) + 1;
      out.levels[item.level] = (out.levels[item.level] || 0) + 1;
      out.variables += (item.variables || []).length;
    });
    return out;
  }

  function dedupe(items) {
    var seenIds = Object.create(null);
    var seenBodies = Object.create(null);
    var out = [];
    (items || []).forEach(function (item) {
      var bodyKey = PF.normalizeArabic(item.body);
      if (!bodyKey || seenBodies[bodyKey]) return;
      seenBodies[bodyKey] = true;
      if (!seenIds[item.id]) {
        seenIds[item.id] = true;
        out.push(item);
      }
    });
    return out;
  }

  function snippet(item, max) {
    return PF.text.truncate(item.summary || item.body, max || 140);
  }

  function variables(item) {
    return PF.variables.extract(item && item.body ? item.body : "");
  }

  PF.library = {
    LEVEL_LABELS: LEVEL_LABELS,
    LANGUAGE_LABELS: LANGUAGE_LABELS,
    levelLabel: levelLabel,
    languageLabel: languageLabel,
    categoryLabel: categoryLabel,
    haystack: haystack,
    matches: matches,
    filter: filter,
    sort: sort,
    stats: stats,
    dedupe: dedupe,
    snippet: snippet,
    variables: variables
  };
})(typeof window !== "undefined" ? window : globalThis);
