/* PromptCraft — إعادة صياغة محلية بقواعد (بلا API) */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var FILLERS = [
    "في الحقيقة", "في الواقع", "بشكل عام", "من الجدير بالذكر", "كما تعلم",
    "بكل بساطة", "لا شك أن", "من المهم أن نلاحظ", "جداً", "للغاية"
  ];

  var TONE_RULES = [
    [/أريد أن /g, "المطلوب "],
    [/أريد /g, "المطلوب "],
    [/أرجو أن /g, ""],
    [/أرجو /g, ""],
    [/من فضلك[،,]?\s*/g, ""],
    [/لو سمحت[،,]?\s*/g, ""],
    [/هل يمكنك /g, ""],
    [/سأكون ممتناً لو /g, ""],
    [/أحتاج منك أن /g, ""],
    [/برجاء[،,]?\s*/g, ""]
  ];

  var CLARITY_RULES = [
    [/أشياء/g, "{{العناصر}}"],
    [/شيء/g, "{{العنصر}}"],
    [/بعض/g, "{{عدد}}"],
    [/جيدة/g, "محددة"],
    [/جيد/g, "محدد"],
    [/أفضل/g, "الأنسب وفق المعايير"],
    [/مناسب/g, "مطابق للمعايير"],
    [/تقريباً/g, "ضمن هامش محدد"],
    [/تقريبا/g, "ضمن هامش محدد"],
    [/ربما/g, "إذا تحققت الشروط"],
    [/حسب الحاجة/g, "وفق المعايير المذكورة"]
  ];

  var SHORTEN_RULES = [
    [/بالإضافة إلى ذلك[،,]?\s*/g, ""],
    [/علاوة على ذلك[،,]?\s*/g, ""],
    [/من أجل أن /g, "لـ"],
    [/من أجل /g, "لـ"],
    [/على الرغم من أن /g, "رغم أن "],
    [/في حالة ما إذا /g, "إذا "],
    [/كما أن /g, ""],
    [/حيث أن /g, ""],
    [/والتي /g, "التي "],
    [/والذي /g, "الذي "]
  ];

  function tidy(text) {
    return String(text || "")
      .replace(/[ \t]+/g, " ")
      .replace(/[ \t]*([،؛:.!?])[ \t]*/g, "$1 ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/^[ \t]+|[ \t]+$/gm, "")
      .trim();
  }

  function applyRules(text, rules, changes, label) {
    var out = String(text || "");
    var total = 0;
    rules.forEach(function (pair) {
      var before = out;
      out = out.replace(pair[0], pair[1]);
      if (out !== before) {
        total++;
      }
    });
    if (total) changes.push({ label: label, count: total });
    return out;
  }

  function removeFiller(text) {
    var out = String(text || "");
    var removed = 0;
    FILLERS.forEach(function (word) {
      var re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[،,]?\\s*", "g");
      var before = out;
      out = out.replace(re, "");
      if (out !== before) removed++;
    });
    return { text: tidy(out), count: removed };
  }

  function unifyTone(text) {
    var changes = [];
    var out = applyRules(text, TONE_RULES, changes, "توحيد النبرة");
    return { text: tidy(out), count: changes.reduce(function (n, c) { return n + c.count; }, 0) };
  }

  function clarity(text) {
    var changes = [];
    var out = applyRules(text, CLARITY_RULES, changes, "توضيح الغامض");
    return { text: tidy(out), count: changes.reduce(function (n, c) { return n + c.count; }, 0) };
  }

  function shorten(text) {
    var changes = [];
    var out = applyRules(text, SHORTEN_RULES, changes, "تقصير الجمل");
    var lines = out.split(/\r?\n/);
    var splitCount = 0;
    out = lines.map(function (line) {
      if (line.length > 190 && !/^\s*[-*•\d]/.test(line)) {
        var idx = Math.floor(line.length / 2);
        var cut = line.indexOf("، ", idx);
        if (cut === -1) cut = line.indexOf("، ");
        if (cut > 40) {
          splitCount++;
          return line.slice(0, cut + 1) + "\n" + line.slice(cut + 1).replace(/^\s*و?/, "");
        }
      }
      return line;
    }).join("\n");
    if (splitCount) changes.push({ label: "تقسيم الجمل الطويلة", count: splitCount });
    return { text: tidy(out), count: changes.reduce(function (n, c) { return n + c.count; }, 0) };
  }

  function apply(text, modes) {
    var out = String(text == null ? "" : text);
    var changes = [];
    var order = modes && modes.length ? modes : ["filler"];
    order.forEach(function (mode) {
      var result;
      if (mode === "filler") result = removeFiller(out);
      else if (mode === "tone") result = unifyTone(out);
      else if (mode === "clarity") result = clarity(out);
      else if (mode === "shorten") result = shorten(out);
      else return;
      if (result.text !== out) {
        changes.push({ label: labelFor(mode), count: result.count || 1 });
      }
      out = result.text;
    });
    return { text: out, changes: changes };
  }

  function labelFor(mode) {
    if (mode === "filler") return "حذف الحشو";
    if (mode === "tone") return "توحيد النبرة";
    if (mode === "clarity") return "توضيح الغامض";
    if (mode === "shorten") return "تقصير الجمل";
    return mode;
  }

  PF.rewrite = {
    apply: apply,
    removeFiller: function (t) { return removeFiller(t).text; },
    unifyTone: function (t) { return unifyTone(t).text; },
    clarity: function (t) { return clarity(t).text; },
    shorten: function (t) { return shorten(t).text; },
    labelFor: labelFor,
    FILLERS: FILLERS
  };
})(typeof window !== "undefined" ? window : globalThis);
