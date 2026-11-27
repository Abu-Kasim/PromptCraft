/* PromptCraft — محرك تركيب المكوّنات (Blocks) إلى برومبت */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var BLOCK_META = [
    {
      key: "role",
      label: "الدور",
      hint: "من يتكلم؟",
      type: "text",
      placeholder: "محلل استراتيجي خبير"
    },
    {
      key: "audience",
      label: "الجمهور",
      hint: "لمن يكتب؟",
      type: "text",
      placeholder: "مؤسس شركة ناشئة"
    },
    {
      key: "goal",
      label: "المهمة",
      hint: "المطلوب الأساسي",
      type: "textarea",
      placeholder: "حلّل سوق {{السوق}} لجمهور {{الجمهور}} وحدّد الفرص."
    },
    {
      key: "constraints",
      label: "القيود",
      hint: "سطر لكل قيد",
      type: "list",
      placeholder: "لا تخترع أرقاماً\nاذكر المصادر"
    },
    {
      key: "format",
      label: "شكل الإخراج",
      hint: "كيف تُعرض النتيجة؟",
      type: "text",
      placeholder: "نقاط + جدول مقارنة"
    },
    {
      key: "success",
      label: "معايير النجاح",
      hint: "سطر لكل معيار",
      type: "list",
      placeholder: "كل توصية مرتبطة بدليل\n٣ بدائل على الأقل"
    },
    {
      key: "examples",
      label: "أمثلة",
      hint: "سطر لكل مثال (اختياري)",
      type: "list",
      placeholder: "مثال: …"
    },
    {
      key: "tone",
      label: "النبرة",
      hint: "أسلوب الخطاب",
      type: "text",
      placeholder: "احترافية، مباشرة"
    }
  ];

  var META_BY_KEY = {};
  BLOCK_META.forEach(function (m) { META_BY_KEY[m.key] = m; });

  var LIST_KEYS = { constraints: true, success: true, examples: true };

  function emptyBlocks() {
    var out = {};
    BLOCK_META.forEach(function (meta) {
      out[meta.key] = LIST_KEYS[meta.key] ? [] : "";
    });
    return out;
  }

  function allEnabled(value) {
    var out = {};
    BLOCK_META.forEach(function (meta) { out[meta.key] = value !== false; });
    return out;
  }

  function normalizeBlocks(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    var out = emptyBlocks();
    BLOCK_META.forEach(function (meta) {
      if (LIST_KEYS[meta.key]) {
        out[meta.key] = PF.text.unique(PF.text.toArray(src[meta.key]));
      } else if (typeof src[meta.key] === "string") {
        out[meta.key] = src[meta.key].trim();
      }
    });
    return out;
  }

  function normalizeEnabled(raw) {
    var out = allEnabled(true);
    if (raw && typeof raw === "object") {
      BLOCK_META.forEach(function (meta) {
        if (typeof raw[meta.key] === "boolean") out[meta.key] = raw[meta.key];
      });
    }
    return out;
  }

  function isBlank(value) {
    if (Array.isArray(value)) return value.length === 0;
    return !String(value == null ? "" : value).trim();
  }

  function roleText(value) {
    var v = String(value || "").trim();
    if (!v) return "";
    if (/^أنت\b/.test(v) || /^you are\b/i.test(v)) return v;
    return "أنت " + v;
  }

  function sections(blocks, enabled) {
    var b = normalizeBlocks(blocks);
    var e = normalizeEnabled(enabled);
    var out = [];
    BLOCK_META.forEach(function (meta) {
      if (!e[meta.key]) return;
      var value = b[meta.key];
      if (isBlank(value)) return;
      if (LIST_KEYS[meta.key]) {
        out.push({
          key: meta.key,
          label: meta.label,
          type: "list",
          items: value.slice()
        });
      } else {
        var text = meta.key === "role" ? roleText(value) : value;
        out.push({ key: meta.key, label: meta.label, type: "text", value: text });
      }
    });
    return out;
  }

  function compose(blocks, enabled, adapterId) {
    var list = sections(blocks, enabled);
    if (!list.length) return "";
    return PF.adapters.render(list, adapterId || "markdown");
  }

  function estimateTokens(text) {
    var s = String(text == null ? "" : text);
    if (!s.trim()) return 0;
    var arabic = (s.match(/[\u0600-\u06FF]/g) || []).length;
    var other = s.length - arabic;
    return Math.max(1, Math.ceil(arabic / 2.2 + other / 3.8));
  }

  function fromPrompt(item) {
    if (!item) return emptyBlocks();
    return normalizeBlocks(item.blocks || {});
  }

  function enabledFromPrompt(item) {
    var enabled = allEnabled(true);
    if (!item || !item.blocks) return enabled;
    BLOCK_META.forEach(function (meta) {
      var value = item.blocks[meta.key];
      if (isBlank(value)) enabled[meta.key] = false;
    });
    return enabled;
  }

  function blockValue(blocks, key) {
    var b = normalizeBlocks(blocks);
    return b[key];
  }

  PF.composer = {
    BLOCK_META: BLOCK_META,
    META_BY_KEY: META_BY_KEY,
    LIST_KEYS: LIST_KEYS,
    emptyBlocks: emptyBlocks,
    allEnabled: allEnabled,
    normalizeBlocks: normalizeBlocks,
    normalizeEnabled: normalizeEnabled,
    sections: sections,
    compose: compose,
    estimateTokens: estimateTokens,
    fromPrompt: fromPrompt,
    enabledFromPrompt: enabledFromPrompt,
    isBlank: isBlank,
    roleText: roleText
  };
})(typeof window !== "undefined" ? window : globalThis);
