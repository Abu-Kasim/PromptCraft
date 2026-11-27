/* PromptCraft — نسخ وفتح في منصة محادثة (بلا API) */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var PROVIDERS = [
    { id: "chatgpt", label: "ChatGPT", url: "https://chatgpt.com/", adapter: "markdown" },
    { id: "claude", label: "Claude", url: "https://claude.ai/new", adapter: "claude" },
    { id: "gemini", label: "Gemini", url: "https://gemini.google.com/app", adapter: "gemini" },
    { id: "grok", label: "Grok", url: "https://grok.com/", adapter: "plain" },
    { id: "deepseek", label: "DeepSeek", url: "https://chat.deepseek.com/", adapter: "plain" }
  ];

  var BY_ID = {};
  PROVIDERS.forEach(function (p) { BY_ID[p.id] = p; });

  function provider(id) {
    return BY_ID[id] || BY_ID.chatgpt;
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = String(text == null ? "" : text);
    ta.setAttribute("readonly", "readonly");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.right = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    var value = String(text == null ? "" : text);
    if (global.navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(value).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(value);
      });
    }
    return Promise.resolve(legacyCopy(value));
  }

  /**
   * ينسخ أولاً في نفس إيماءة المستخدم ثم يفتح المنصة.
   * @returns {{copied:boolean, url:string, opened:boolean}}
   */
  function copyAndOpen(text, providerId) {
    var p = provider(providerId);
    var copied = legacyCopy(text);
    var win = null;
    try {
      win = global.open(p.url, "_blank");
      if (win) win.opener = null;
    } catch (e) {
      win = null;
    }
    if (!copied) {
      copyText(text).catch(function () { return false; });
    }
    return { copied: copied, url: p.url, opened: !!win, provider: p };
  }

  PF.openIn = {
    PROVIDERS: PROVIDERS,
    byId: BY_ID,
    provider: provider,
    legacyCopy: legacyCopy,
    copyText: copyText,
    copyAndOpen: copyAndOpen
  };
})(typeof window !== "undefined" ? window : globalThis);
