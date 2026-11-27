/* PromptCraft — استخراج المتغيرات {{var}} وملؤها */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var RE = /\{\{\s*([^{}]+?)\s*\}\}/g;

  function extract(text) {
    var out = [];
    var seen = Object.create(null);
    var m;
    RE.lastIndex = 0;
    while ((m = RE.exec(String(text || ""))) !== null) {
      var name = m[1].trim();
      if (!name || seen[name]) continue;
      seen[name] = true;
      out.push("{{" + name + "}}");
    }
    return out;
  }

  function names(text) {
    return extract(text).map(function (token) {
      return token.slice(2, -2).trim();
    });
  }

  function normalizeValues(values) {
    var out = Object.create(null);
    if (!values || typeof values !== "object") return out;
    Object.keys(values).forEach(function (key) {
      var clean = String(key || "").replace(/^\{\{\s*/, "").replace(/\s*\}\}$/, "").trim();
      if (clean) out[clean] = values[key] == null ? "" : String(values[key]);
    });
    return out;
  }

  function fill(text, values) {
    var map = normalizeValues(values);
    return String(text == null ? "" : text).replace(RE, function (whole, rawName) {
      var name = rawName.trim();
      if (Object.prototype.hasOwnProperty.call(map, name) && map[name] !== "") {
        return map[name];
      }
      return whole;
    });
  }

  function missing(text, values) {
    var map = normalizeValues(values);
    return names(text).filter(function (name) {
      return !map[name] || !String(map[name]).trim();
    });
  }

  function has(text) {
    return names(text).length > 0;
  }

  PF.variables = {
    extract: extract,
    names: names,
    fill: fill,
    missing: missing,
    has: has,
    normalizeValues: normalizeValues
  };
})(typeof window !== "undefined" ? window : globalThis);
