/* PromptCraft — محوّلات الإخراج حسب النموذج المستهدف */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var LIST = [
    {
      id: "markdown",
      label: "Markdown — ChatGPT",
      short: "Markdown",
      description: "عناوين ونقاط واضحة، الأنسب لـ ChatGPT ومعظم النماذج."
    },
    {
      id: "claude",
      label: "XML — Claude",
      short: "XML",
      description: "وسوم XML منظمة، الأنسب لـ Claude."
    },
    {
      id: "gemini",
      label: "Markdown غامق — Gemini",
      short: "Gemini",
      description: "عناوين غامقة ومقاطع قصيرة، الأنسب لـ Gemini."
    },
    {
      id: "plain",
      label: "نص عادي — Grok / DeepSeek",
      short: "نص عادي",
      description: "بلا تنسيق زائد، مناسب للنماذج التي تفضّل النص المباشر."
    }
  ];

  var BY_ID = {};
  LIST.forEach(function (a) { BY_ID[a.id] = a; });

  var CLAUDE_TAGS = {
    role: "role",
    audience: "audience",
    goal: "task",
    constraints: "constraints",
    format: "output_format",
    success: "success_criteria",
    examples: "examples",
    tone: "tone"
  };

  function escapeXml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function valueToText(section) {
    if (section.type === "list") {
      return (section.items || []).map(function (x) { return "- " + x; }).join("\n");
    }
    return String(section.value == null ? "" : section.value).trim();
  }

  function renderMarkdown(sections) {
    return sections.map(function (section) {
      return "## " + section.label + "\n" + valueToText(section);
    }).join("\n\n");
  }

  function renderGemini(sections) {
    return sections.map(function (section) {
      return "**" + section.label + "**\n" + valueToText(section);
    }).join("\n\n");
  }

  function renderPlain(sections) {
    return sections.map(function (section) {
      return section.label + ":\n" + valueToText(section);
    }).join("\n\n");
  }

  function renderClaude(sections) {
    var inner = sections.map(function (section) {
      var tag = CLAUDE_TAGS[section.key] || "section";
      return "<" + tag + ">\n" + escapeXml(valueToText(section)) + "\n</" + tag + ">";
    }).join("\n\n");
    return "<prompt>\n" + inner + "\n</prompt>";
  }

  function render(sections, adapterId) {
    var id = BY_ID[adapterId] ? adapterId : "markdown";
    if (!sections || !sections.length) return "";
    if (id === "claude") return renderClaude(sections);
    if (id === "gemini") return renderGemini(sections);
    if (id === "plain") return renderPlain(sections);
    return renderMarkdown(sections);
  }

  function forProvider(provider) {
    if (provider === "claude") return "claude";
    if (provider === "gemini") return "gemini";
    if (provider === "grok" || provider === "deepseek") return "plain";
    return "markdown";
  }

  PF.adapters = {
    list: LIST,
    byId: BY_ID,
    render: render,
    forProvider: forProvider,
    escapeXml: escapeXml
  };
})(typeof window !== "undefined" ? window : globalThis);
