/* PromptCraft — واجهة المولّد: مكوّنات، معاينة، فحص، إعادة صياغة، مقارنة */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var ui = PF.ui;

  var api = null;
  var els = {};
  var built = false;
  var refreshTimer = null;
  var draftTimer = null;
  var rewriteDirty = false;

  function st() { return api.state.forge; }

  function cacheEls() {
    [
      "rawIdea", "ideaBtn", "recipeSelect", "adapterSelect", "resetForge", "blocks",
      "forgeCountBadge", "finalPreview", "previewNotice", "forgeVars", "manualBody",
      "regenBtn", "forgeHint", "forgeBadge", "forgeTokens", "forgeOpenBtn",
      "forgeSaveBtn", "forgeSnapshotBtn", "forgeCopyBtn", "lintScore", "lintLabel",
      "lintSummary", "lintNotes", "rewriteText", "rewriteChanges", "rewriteReset",
      "rewriteApply", "snapshotBtn", "snapshotSelect", "compareBtn", "diffSummary",
      "diffView"
    ].forEach(function (id) { els[id] = document.getElementById(id); });
  }

  /* ================= المكوّنات ================= */

  function buildBlocks() {
    if (built || !els.blocks) return;
    ui.clear(els.blocks);
    PF.composer.BLOCK_META.forEach(function (meta) {
      var card = ui.el("div", "block-card");
      card.setAttribute("data-key", meta.key);

      var head = ui.el("div", "block-head");
      var sw = ui.el("label", "switch");
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      cb.setAttribute("data-toggle", meta.key);
      cb.setAttribute("aria-label", "تفعيل مكوّن " + meta.label);
      var slider = ui.el("span", "slider");
      sw.appendChild(cb);
      sw.appendChild(slider);

      var text = ui.el("div", "block-head-text");
      text.appendChild(ui.el("b", "", meta.label));
      text.appendChild(ui.el("span", "", meta.hint));
      head.appendChild(sw);
      head.appendChild(text);
      head.appendChild(ui.el("span", "block-kind", meta.type === "list" ? "قائمة" : "نص"));

      var body = ui.el("div", "block-body");
      var input = document.createElement("textarea");
      input.setAttribute("data-block", meta.key);
      input.placeholder = meta.placeholder || "";
      input.rows = meta.key === "goal" ? 3 : 2;
      input.spellcheck = true;
      body.appendChild(input);

      card.appendChild(head);
      card.appendChild(body);
      els.blocks.appendChild(card);
    });

    els.blocks.addEventListener("input", function (ev) {
      var target = ev.target;
      var key = target && target.getAttribute("data-block");
      if (!key) return;
      var meta = PF.composer.META_BY_KEY[key];
      st().blocks[key] = meta && PF.composer.LIST_KEYS[key]
        ? PF.text.toArray(target.value)
        : target.value;
      if (!st().enabled[key] && !PF.composer.isBlank(st().blocks[key])) {
        st().enabled[key] = true;
        syncToggles();
      }
      st().recipeId = "";
      if (els.recipeSelect) els.recipeSelect.value = "";
      scheduleRefresh();
      scheduleDraft();
    });

    els.blocks.addEventListener("change", function (ev) {
      var target = ev.target;
      var key = target && target.getAttribute("data-toggle");
      if (!key) return;
      st().enabled[key] = !!target.checked;
      target.closest(".block-card").classList.toggle("off", !target.checked);
      scheduleRefresh();
      scheduleDraft();
    });

    els.blocks.addEventListener("click", function (ev) {
      var head = ev.target.closest && ev.target.closest(".block-head");
      if (!head) return;
      if (ev.target.closest(".switch")) return;
      var card = head.closest(".block-card");
      var area = card && card.querySelector("textarea");
      if (area) area.focus();
    });

    built = true;
  }

  function syncToggles() {
    if (!els.blocks) return;
    PF.composer.BLOCK_META.forEach(function (meta) {
      var card = els.blocks.querySelector('[data-key="' + meta.key + '"]');
      if (!card) return;
      var cb = card.querySelector("input[data-toggle]");
      if (cb) cb.checked = !!st().enabled[meta.key];
      card.classList.toggle("off", !st().enabled[meta.key]);
    });
  }

  function fillBlockInputs() {
    if (!els.blocks) return;
    PF.composer.BLOCK_META.forEach(function (meta) {
      var input = els.blocks.querySelector('[data-block="' + meta.key + '"]');
      if (!input) return;
      var value = st().blocks[meta.key];
      input.value = PF.composer.LIST_KEYS[meta.key] ? (value || []).join("\n") : (value || "");
    });
    syncToggles();
  }

  /* ================= المعاينة ================= */

  function currentBody() {
    if (st().manualBody != null) return st().manualBody;
    return PF.composer.compose(st().blocks, st().enabled, st().adapter);
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 110);
  }

  function variablesOf(text) {
    return PF.variables.extract(text);
  }

  function renderVars(body) {
    if (!els.forgeVars) return;
    ui.clear(els.forgeVars);
    var names = PF.variables.names(body);
    if (!names.length) {
      els.forgeVars.hidden = true;
      return;
    }
    els.forgeVars.hidden = false;
    var last = api.state.settings.lastVariables || {};
    names.forEach(function (name) {
      var chip = ui.el("span", "var-chip" + (String(last[name] || "").trim() ? " filled" : ""), "{{" + name + "}}");
      chip.title = last[name] ? "القيمة: " + last[name] : "متغير غير مملوء";
      els.forgeVars.appendChild(chip);
    });
  }

  function refresh() {
    var body = currentBody();
    var blocks = st().blocks;

    if (els.finalPreview) els.finalPreview.textContent = body || "";
    if (els.forgeTokens) els.forgeTokens.textContent = String(PF.composer.estimateTokens(body));
    renderVars(body);

    var active = 0;
    var total = 0;
    PF.composer.BLOCK_META.forEach(function (meta) {
      total++;
      if (st().enabled[meta.key] && !PF.composer.isBlank(blocks[meta.key])) active++;
    });
    if (els.forgeCountBadge) els.forgeCountBadge.textContent = active + "/" + total;

    if (els.previewNotice) {
      if (st().manualBody != null) {
        els.previewNotice.hidden = false;
        els.previewNotice.textContent = "النص النهائي محرّر يدوياً؛ تعديلات المكوّنات لا تنعكس حتى تضغط «إعادة التوليد».";
      } else if (!body.trim()) {
        els.previewNotice.hidden = false;
        els.previewNotice.textContent = "ابدأ بتفعيل مكوّن وكتابة محتواه، أو اختر وصفة جاهزة.";
      } else {
        els.previewNotice.hidden = true;
        els.previewNotice.textContent = "";
      }
    }

    if (els.manualBody && document.activeElement !== els.manualBody && st().manualBody == null) {
      els.manualBody.value = body;
    }

    if (els.rewriteText && !rewriteDirty) els.rewriteText.value = body;

    var lint = PF.linter.analyze({ blocks: blocks, body: body });
    api.state.lint = lint;
    renderLint(lint);

    if (els.forgeBadge) {
      els.forgeBadge.textContent = body.trim() ? "الجودة " + lint.score + "/100" : "—";
    }
    if (els.forgeHint) {
      els.forgeHint.textContent = body.trim()
        ? PF.composer.estimateTokens(body) + " رمزاً تقديرياً · " + PF.variables.names(body).length + " متغيراً"
        : "معاينة حية + فاحص محلي";
    }

    renderSnapshotOptions();
  }

  /* ================= الفاحص ================= */

  var STATUS_LABEL = { pass: "سليم", warn: "تحسين", fail: "مشكلة", info: "ملاحظة" };

  function renderLint(lint) {
    if (!els.lintNotes) return;
    ui.clear(els.lintNotes);

    if (els.lintScore) {
      els.lintScore.textContent = String(lint.score);
      els.lintScore.className = "score " + (lint.score >= 85 ? "good" : lint.score >= 65 ? "ok" : "bad");
    }
    if (els.lintLabel) els.lintLabel.textContent = lint.label;
    if (els.lintSummary) {
      els.lintSummary.textContent = lint.notes.length + " من " + (lint.totalNotes || lint.notes.length) +
        " ملاحظة · " + lint.warnings + " تحتاج انتباهاً";
    }

    lint.notes.forEach(function (note) {
      var item = ui.el("div", "lint-item " + note.status);
      var head = ui.el("div", "lint-item-head");
      head.appendChild(ui.el("b", "", note.label));
      head.appendChild(ui.el("span", "lint-status", STATUS_LABEL[note.status] || note.status));
      item.appendChild(head);
      item.appendChild(ui.el("p", "", note.message));
      if (note.suggestion) item.appendChild(ui.el("p", "suggestion", note.suggestion));

      if (note.fix) {
        var fix = note.fix;
        var canApply = fix.block || fix.rewrite || fix.action;
        if (canApply) {
          var btn = ui.el("button", "btn ghost small lint-apply", fix.rewrite ? "طبّق الإصلاح" : "أضف إصلاحاً");
          btn.type = "button";
          btn.addEventListener("click", function () {
            if (fix.block) applyBlockFix(fix.block, fix.value);
            else if (fix.rewrite) {
              switchWorkbench("rewrite");
              runRewrite(fix.rewrite);
            } else if (fix.action === "variables") {
              openVariables();
            }
          });
          item.appendChild(btn);
        }
      }
      els.lintNotes.appendChild(item);
    });
  }

  function applyBlockFix(key, value) {
    var meta = PF.composer.META_BY_KEY[key];
    if (!meta) return;
    st().blocks[key] = PF.composer.LIST_KEYS[key] ? PF.text.toArray(value) : String(value || "");
    st().enabled[key] = true;
    st().manualBody = null;
    fillBlockInputs();
    refresh();
    scheduleDraft();
    api.toast("أُضيف إصلاح لمكوّن «" + meta.label + "»", "info");
  }

  /* ================= الورشة ================= */

  function switchWorkbench(name) {
    var panels = { preview: "wbPreview", lint: "wbLint", rewrite: "wbRewrite", diff: "wbDiff" };
    Object.keys(panels).forEach(function (key) {
      var panel = document.getElementById(panels[key]);
      if (panel) panel.hidden = key !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".wb-tab"), function (tab) {
      var on = tab.getAttribute("data-wb") === name;
      tab.classList.toggle("active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (name === "rewrite") {
      if (!rewriteDirty && els.rewriteText) els.rewriteText.value = currentBody();
    }
    if (name === "diff") renderSnapshotOptions();
  }

  /* ================= إعادة الصياغة ================= */

  function showChanges(changes) {
    if (!els.rewriteChanges) return;
    ui.clear(els.rewriteChanges);
    if (!changes.length) {
      els.rewriteChanges.appendChild(ui.el("span", "dim", "لا تغييرات في هذا الوضع."));
      return;
    }
    changes.forEach(function (c) {
      els.rewriteChanges.appendChild(ui.el("span", "change-chip", c.label + " · " + c.count));
    });
  }

  function runRewrite(mode) {
    if (!els.rewriteText) return;
    var source = els.rewriteText.value;
    var result = PF.rewrite.apply(source, [mode]);
    els.rewriteText.value = result.text;
    rewriteDirty = result.text !== currentBody();
    showChanges(result.changes.length ? result.changes : [{ label: PF.rewrite.labelFor(mode), count: 0 }]);
    if (result.text === source) api.toast("لا يوجد ما يُعدّل في هذا الوضع.", "info");
  }

  /* ================= المقارنة ================= */

  function forgeSnapshots() {
    var settings = api.state.settings;
    if (!settings.snapshots || typeof settings.snapshots !== "object") settings.snapshots = {};
    if (!Array.isArray(settings.snapshots.forge)) settings.snapshots.forge = [];
    return settings.snapshots.forge;
  }

  function saveSnapshot() {
    var body = currentBody();
    if (!body.trim()) {
      api.toast("لا يوجد نص لحفظه.", "err");
      return null;
    }
    var list = forgeSnapshots();
    var snap = {
      id: PF.storage.makeId("pf-snap"),
      at: ui.nowISO(),
      label: "لقطة " + (list.length + 1),
      body: body,
      adapter: st().adapter
    };
    list.unshift(snap);
    if (list.length > 10) list.length = 10;
    api.persistSettings(true);
    renderSnapshotOptions();
    api.toast("حُفظت اللقطة.", "info");
    return snap;
  }

  function renderSnapshotOptions() {
    if (!els.snapshotSelect) return;
    var current = els.snapshotSelect.value;
    var list = forgeSnapshots();
    ui.clear(els.snapshotSelect);
    if (!list.length) {
      ui.addOption(els.snapshotSelect, "", "لا توجد لقطات");
      els.snapshotSelect.disabled = true;
      if (els.compareBtn) els.compareBtn.disabled = true;
      return;
    }
    els.snapshotSelect.disabled = false;
    if (els.compareBtn) els.compareBtn.disabled = false;
    list.forEach(function (snap) {
      ui.addOption(els.snapshotSelect, snap.id, snap.label + " — " + ui.formatDate(snap.at));
    });
    if (list.some(function (s) { return s.id === current; })) els.snapshotSelect.value = current;
  }

  function compareSnapshot() {
    var list = forgeSnapshots();
    var id = els.snapshotSelect ? els.snapshotSelect.value : "";
    var snap = list.filter(function (s) { return s.id === id; })[0];
    if (!snap) {
      api.toast("اختر لقطة أولاً.", "err");
      return;
    }
    var result = PF.diff.compare(snap.body, currentBody());
    if (els.diffView) els.diffView.innerHTML = PF.diff.toHtml(result);
    if (els.diffSummary) {
      els.diffSummary.textContent = "مقارنة «" + snap.label + "» بالنص الحالي: +" +
        result.stats.added + " / −" + result.stats.removed + " / =" + result.stats.same;
    }
  }

  /* ================= المتغيرات والنسخ ================= */

  function copyText(text, message) {
    return PF.openIn.copyText(text).then(function (ok) {
      api.toast(ok ? (message || "تم النسخ إلى الحافظة.") : "تعذّر الوصول إلى الحافظة؛ حدّد النص وانسخه يدوياً.", ok ? null : "err");
      if (ok) api.announce("تم النسخ");
      return ok;
    });
  }

  function openVariables() {
    var body = currentBody();
    var names = PF.variables.names(body);
    if (!names.length) {
      copyText(body, "تم نسخ البرومبت (بلا متغيرات).");
      return;
    }
    var wrap = ui.el("div", "variable-grid");
    var intro = ui.el("p", "modal-hint", "املأ المتغيرات لتُستبدل في النسخة المنسوخة فقط. يمكنك تركها فارغة لإرسالها كما هي.");
    wrap.appendChild(intro);
    var inputs = {};
    var last = api.state.settings.lastVariables || {};

    names.forEach(function (name) {
      var row = ui.el("div", "variable-row");
      var label = ui.el("label", "", "{{" + name + "}}");
      label.setAttribute("for", "var-" + name.replace(/[^\w\u0600-\u06FF-]/g, "_"));
      var input = document.createElement("input");
      input.type = "text";
      input.id = label.getAttribute("for");
      input.value = last[name] || "";
      input.placeholder = "قيمة " + name;
      input.setAttribute("dir", "auto");
      row.appendChild(label);
      row.appendChild(input);
      inputs[name] = input;
      wrap.appendChild(row);
    });

    function collect() {
      var values = {};
      names.forEach(function (name) {
        values[name] = inputs[name].value.trim();
      });
      return values;
    }

    function doCopy() {
      var values = collect();
      var settings = api.state.settings;
      settings.lastVariables = settings.lastVariables || {};
      names.forEach(function (name) {
        if (values[name]) settings.lastVariables[name] = values[name];
        else delete settings.lastVariables[name];
      });
      api.persistSettings(true);
      ui.closeModal();
      var filled = PF.variables.fill(body, values);
      copyText(filled, "تم نسخ البرومبت مع القيم.");
      refresh();
    }

    ui.modal({
      title: "ملء المتغيرات",
      body: wrap,
      wide: names.length > 6,
      actions: [
        { label: "إلغاء", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: "نسخ بلا قيم", className: "ghost", onClick: function () { ui.closeModal(); copyText(body); } },
        { label: "نسخ مع القيم", className: "primary", onClick: doCopy }
      ]
    });
  }

  function copyCurrent() {
    var body = currentBody();
    if (!body.trim()) {
      api.toast("لا يوجد نص للنسخ.", "err");
      return;
    }
    if (api.state.settings.copyMode === "fill" && PF.variables.has(body)) openVariables();
    else copyText(body);
  }

  /* ================= الحفظ في المكتبة ================= */

  function categoryOptions(selected) {
    var select = document.createElement("select");
    api.state.categories.forEach(function (c) {
      var opt = ui.addOption(select, c.id, c.icon + " " + c.label);
      if (c.id === selected) opt.selected = true;
    });
    return select;
  }

  function levelOptions(selected) {
    var select = document.createElement("select");
    [["simple", "بسيط"], ["advanced", "متقدم"], ["expert", "خبير"]].forEach(function (pair) {
      var opt = ui.addOption(select, pair[0], pair[1]);
      if (pair[0] === selected) opt.selected = true;
    });
    return select;
  }

  function openSaveDialog() {
    var body = currentBody();
    if (!body.trim()) {
      api.toast("اكتب أو ولّد نصاً قبل الحفظ.", "err");
      return;
    }
    var wrap = ui.el("div", "form-grid");
    var title = document.createElement("input");
    title.type = "text";
    title.value = PF.text.truncate(st().blocks.goal || body, 80);
    title.placeholder = "عنوان البرومبت";

    var cat = categoryOptions(st().blocks.role ? "custom" : "custom");
    var level = levelOptions("advanced");
    var language = document.createElement("select");
    [["ar", "العربية"], ["en", "English"], ["mixed", "مختلط"]].forEach(function (pair) {
      var opt = ui.addOption(language, pair[0], pair[1]);
      if (pair[0] === "ar") opt.selected = true;
    });
    var tags = document.createElement("input");
    tags.type = "text";
    tags.placeholder = "وسوم مفصولة بفاصلة (اختياري)";

    function addField(label, node, full) {
      var field = ui.el("div", "field" + (full ? " full" : ""));
      field.appendChild(ui.el("label", "", label));
      field.appendChild(node);
      wrap.appendChild(field);
      return field;
    }

    addField("العنوان", title, true);
    addField("التصنيف", cat);
    addField("المستوى", level);
    addField("اللغة", language);
    addField("الوسوم", tags);

    var preview = ui.el("pre", "save-preview", PF.text.truncate(body, 600));
    var previewWrap = ui.el("div", "field full");
    previewWrap.appendChild(ui.el("label", "", "معاينة النص"));
    previewWrap.appendChild(preview);
    wrap.appendChild(previewWrap);

    function save() {
      var raw = {
        title: title.value.trim(),
        category: cat.value,
        level: level.value,
        language: language.value,
        tags: tags.value,
        blocks: st().blocks,
        body: body,
        source: "user",
        createdAt: ui.nowISO(),
        updatedAt: ui.nowISO()
      };
      var item = PF.storage.sanitizeItem(raw, api.state.categories, {
        existingIds: api.existingIdSet(),
        forceUser: true
      });
      if (!item) {
        api.toast("تعذّر الحفظ: النص فارغ.", "err");
        return;
      }
      item.source = "user";
      api.addUserItem(item);
      ui.closeModal();
      api.toast("حُفظ البرومبت في المكتبة.", null);
      api.refreshLibrary();
    }

    ui.modal({
      title: "حفظ البرومبت",
      body: wrap,
      wide: true,
      initialFocus: title,
      actions: [
        { label: "إلغاء", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: "حفظ", className: "primary", onClick: save }
      ]
    });
    title.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); save(); }
    });
  }

  /* ================= الوصفات ================= */

  function fillRecipeSelect() {
    if (!els.recipeSelect) return;
    ui.clear(els.recipeSelect);
    ui.addOption(els.recipeSelect, "", "— بدون وصفة —");
    PF.recipes.grouped().forEach(function (group) {
      var optgroup = document.createElement("optgroup");
      optgroup.label = group.category.icon + " " + group.category.label;
      group.recipes.forEach(function (recipe) {
        ui.addOption(optgroup, recipe.id, recipe.icon + " " + recipe.label);
      });
      els.recipeSelect.appendChild(optgroup);
    });
  }

  function applyRecipe(id) {
    if (!id) return;
    var result = PF.recipes.apply(id, st().blocks);
    if (!result) return;
    st().blocks = result.blocks;
    st().enabled = result.enabled;
    st().manualBody = null;
    st().recipeId = id;
    fillBlockInputs();
    refresh();
    scheduleDraft();
    api.toast("طُبّقت وصفة «" + result.recipe.label + "».", "info");
  }

  /* ================= التهيئة ================= */

  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      api.saveDraft({
        blocks: st().blocks,
        enabled: st().enabled,
        adapter: st().adapter,
        recipeId: st().recipeId,
        manualBody: st().manualBody
      });
    }, 500);
  }

  function loadPrompt(item) {
    if (!item) return;
    var hasBlocks = item.blocks && PF.composer.BLOCK_META.some(function (meta) {
      return !PF.composer.isBlank(item.blocks[meta.key]);
    });
    if (hasBlocks) {
      st().blocks = PF.composer.normalizeBlocks(item.blocks);
      st().enabled = PF.composer.enabledFromPrompt(item);
      st().manualBody = null;
    } else {
      st().blocks = PF.composer.emptyBlocks();
      st().enabled = PF.composer.allEnabled(false);
      st().manualBody = item.body || "";
    }
    st().recipeId = "";
    if (els.recipeSelect) els.recipeSelect.value = "";
    fillBlockInputs();
    if (els.manualBody) els.manualBody.value = st().manualBody != null ? st().manualBody : "";
    rewriteDirty = false;
    refresh();
    scheduleDraft();
    api.setView("forge");
    if (els.finalPreview) els.finalPreview.focus();
    api.toast("نُقل البرومبت إلى المولّد.", "info");
  }

  function loadBody(text) {
    st().blocks = PF.composer.emptyBlocks();
    st().enabled = PF.composer.allEnabled(false);
    st().manualBody = String(text || "");
    st().recipeId = "";
    if (els.recipeSelect) els.recipeSelect.value = "";
    fillBlockInputs();
    if (els.manualBody) els.manualBody.value = st().manualBody;
    rewriteDirty = false;
    refresh();
    scheduleDraft();
  }

  function restoreDraft(draft) {
    if (!draft || typeof draft !== "object") return false;
    st().blocks = PF.composer.normalizeBlocks(draft.blocks || {});
    st().enabled = PF.composer.normalizeEnabled(draft.enabled || {});
    st().adapter = PF.adapters.byId[draft.adapter] ? draft.adapter : api.state.settings.adapter;
    st().recipeId = typeof draft.recipeId === "string" ? draft.recipeId : "";
    st().manualBody = typeof draft.manualBody === "string" ? draft.manualBody : null;
    fillBlockInputs();
    if (els.recipeSelect) els.recipeSelect.value = st().recipeId || "";
    if (els.manualBody) els.manualBody.value = st().manualBody != null ? st().manualBody : "";
    return true;
  }

  function init(appApi) {
    api = appApi;
    cacheEls();
    buildBlocks();

    st().adapter = api.state.settings.adapter || "markdown";

    if (els.adapterSelect) {
      ui.clear(els.adapterSelect);
      PF.adapters.list.forEach(function (a) {
        var opt = ui.addOption(els.adapterSelect, a.id, a.short + " — " + a.label.split("—")[0].trim());
        if (a.id === st().adapter) opt.selected = true;
      });
      els.adapterSelect.addEventListener("change", function () {
        st().adapter = els.adapterSelect.value;
        api.state.settings.adapter = st().adapter;
        api.persistSettings(true);
        st().manualBody = null;
        refresh();
        scheduleDraft();
      });
    }

    fillRecipeSelect();
    if (els.recipeSelect) {
      els.recipeSelect.addEventListener("change", function () {
        applyRecipe(els.recipeSelect.value);
      });
    }

    if (!restoreDraft(api.state.settings.draft)) {
      st().blocks = PF.composer.emptyBlocks();
      st().enabled = PF.composer.allEnabled(true);
      st().manualBody = null;
      fillBlockInputs();
    }

    if (els.adapterSelect) els.adapterSelect.value = st().adapter;

    if (els.rawIdea) {
      els.rawIdea.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          if (els.ideaBtn) els.ideaBtn.click();
        }
      });
    }
    if (els.ideaBtn) {
      els.ideaBtn.addEventListener("click", function () {
        var idea = els.rawIdea ? els.rawIdea.value.trim() : "";
        if (!idea) {
          api.toast("اكتب فكرة أولاً.", "err");
          if (els.rawIdea) els.rawIdea.focus();
          return;
        }
        var goal = "حلّل الفكرة التالية وطوّرها إلى خطة قابلة للتنفيذ: " + idea;
        st().blocks.goal = goal;
        st().enabled.goal = true;
        st().manualBody = null;
        fillBlockInputs();
        refresh();
        scheduleDraft();
        api.toast("حُوّلت الفكرة إلى مهمة؛ أكمل بقية المكوّنات.", "info");
      });
    }

    if (els.resetForge) {
      els.resetForge.addEventListener("click", function () {
        ui.confirm({
          title: "تفريغ المولّد",
          message: "سيُمسح كل ما كتبته في المكوّنات والنص النهائي. هل تريد المتابعة؟",
          confirmLabel: "تفريغ",
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          st().blocks = PF.composer.emptyBlocks();
          st().enabled = PF.composer.allEnabled(true);
          st().manualBody = null;
          st().recipeId = "";
          if (els.recipeSelect) els.recipeSelect.value = "";
          if (els.rawIdea) els.rawIdea.value = "";
          fillBlockInputs();
          if (els.manualBody) els.manualBody.value = "";
          refresh();
          api.saveDraft(null);
          api.toast("تم التفريغ.", "info");
        });
      });
    }

    if (els.manualBody) {
      els.manualBody.addEventListener("input", function () {
        st().manualBody = els.manualBody.value;
        scheduleRefresh();
        scheduleDraft();
      });
    }
    if (els.regenBtn) {
      els.regenBtn.addEventListener("click", function () {
        st().manualBody = null;
        els.manualBody.value = "";
        refresh();
        scheduleDraft();
        api.toast("أُعيد التوليد من المكوّنات.", "info");
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll(".wb-tab"), function (tab) {
      tab.addEventListener("click", function () {
        switchWorkbench(tab.getAttribute("data-wb"));
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll("[data-rewrite]"), function (btn) {
      btn.addEventListener("click", function () { runRewrite(btn.getAttribute("data-rewrite")); });
    });
    if (els.rewriteReset) {
      els.rewriteReset.addEventListener("click", function () {
        els.rewriteText.value = currentBody();
        rewriteDirty = false;
        ui.clear(els.rewriteChanges);
      });
    }
    if (els.rewriteApply) {
      els.rewriteApply.addEventListener("click", function () {
        st().manualBody = els.rewriteText.value;
        rewriteDirty = false;
        refresh();
        scheduleDraft();
        api.toast("طُبّقت إعادة الصياغة على النص النهائي.", null);
      });
    }
    if (els.rewriteText) {
      els.rewriteText.addEventListener("input", function () {
        rewriteDirty = els.rewriteText.value !== currentBody();
      });
    }

    if (els.forgeCopyBtn) els.forgeCopyBtn.addEventListener("click", copyCurrent);
    if (els.forgeSaveBtn) els.forgeSaveBtn.addEventListener("click", openSaveDialog);
    if (els.forgeOpenBtn) {
      els.forgeOpenBtn.addEventListener("click", function () {
        var body = currentBody();
        if (!body.trim()) {
          api.toast("لا يوجد نص لفتحه.", "err");
          return;
        }
        ui.openMenu(els.forgeOpenBtn, function (providerId) {
          var result = PF.openIn.copyAndOpen(body, providerId);
          var name = result.provider.label;
          if (result.copied) api.toast("نُسخ النص. الصقه في " + name + ".", null);
          else api.toast("تعذّر النسخ التلقائي؛ انسخ النص ثم الصقه في " + name + ".", "warn");
        });
      });
    }

    if (els.forgeSnapshotBtn) els.forgeSnapshotBtn.addEventListener("click", saveSnapshot);
    if (els.snapshotBtn) els.snapshotBtn.addEventListener("click", saveSnapshot);
    if (els.compareBtn) els.compareBtn.addEventListener("click", compareSnapshot);

    function focusSearch() {
      var target = (els && els.rawIdea) ? els.rawIdea : document.getElementById("rawIdea");
      if (target && typeof target.focus === "function") {
        target.focus();
        if (typeof target.select === "function") target.select();
      }
    }

    function quickPrompt() {
      focusSearch();
      switchWorkbench("preview");
    }

    refresh();
    return { refresh: refresh, currentBody: currentBody, copyCurrent: copyCurrent, loadPrompt: loadPrompt, loadBody: loadBody, switchWorkbench: switchWorkbench, focusSearch: focusSearch, quickPrompt: quickPrompt };
  }

  PF.forgeView = {
    init: init,
    refresh: function () { if (api) refresh(); },
    currentBody: function () { return api ? currentBody() : ""; },
    copyCurrent: function () { if (api) copyCurrent(); },
    loadPrompt: function (item) { if (api) loadPrompt(item); },
    loadBody: function (text) { if (api) loadBody(text); },
    switchWorkbench: function (name) { if (api) switchWorkbench(name); },
    saveSnapshot: function () { return api ? saveSnapshot() : null; },
    saveDialog: function () { if (api) openSaveDialog(); },
    focusSearch: function () { if (api) focusSearch(); else { var t = document.getElementById("rawIdea"); if (t) { t.focus(); if (t.select) t.select(); } } },
    quickPrompt: function () { if (api) quickPrompt(); else { var t = document.getElementById("rawIdea"); if (t) { t.focus(); if (t.select) t.select(); } } }
  };
})(typeof window !== "undefined" ? window : globalThis);
