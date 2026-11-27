/* PromptCraft — واجهة المكتبة: بحث عربي، تصفية، معاينة، إدارة */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var ui = PF.ui;

  var api = null;
  var els = {};
  var searchTimer = null;
  var PAGE = 40;

  function st() { return api.state.lib; }

  function cacheEls() {
    [
      "libTotal", "libStatsHint", "newBtn", "pasteBtn", "importBtn", "exportBtn",
      "importFile", "libSearch", "searchHint", "filterCategory", "filterLevel",
      "filterLanguage", "filterSort", "activeFilters", "libList", "libMore",
      "loadMoreBtn", "libPreviewBody", "libPreviewHint", "libBadge", "libTokens",
      "libDeleteBtn", "libEditBtn", "libOpenBtn", "libSnapshotBtn", "libCopyBtn"
    ].forEach(function (id) { els[id] = document.getElementById(id); });
  }

  /* ================= القائمة ================= */

  function buildCategoryFilter() {
    if (!els.filterCategory) return;
    ui.clear(els.filterCategory);
    ui.addOption(els.filterCategory, "all", "كل التصنيفات");
    api.state.categories.forEach(function (c) {
      ui.addOption(els.filterCategory, c.id, c.icon + " " + c.label);
    });
  }

  function metaChip(text, cls) {
    return ui.el("span", "meta-chip" + (cls ? " " + cls : ""), text);
  }

  function renderCard(item) {
    var card = ui.el("button", "prompt-card");
    card.type = "button";
    card.setAttribute("data-id", item.id);
    card.setAttribute("aria-pressed", st().selectedId === item.id ? "true" : "false");
    if (st().selectedId === item.id) card.classList.add("selected");

    var top = ui.el("div", "prompt-card-top");
    top.appendChild(ui.el("span", "prompt-card-title", item.title));
    card.appendChild(top);
    card.appendChild(ui.el("div", "prompt-card-snippet", PF.library.snippet(item, 130)));

    var meta = ui.el("div", "prompt-card-meta");
    meta.appendChild(metaChip(PF.library.categoryLabel(item.category), "cat"));
    meta.appendChild(metaChip(PF.library.levelLabel(item.level)));
    if (item.source === "user") meta.appendChild(metaChip("مخصّص", "custom"));
    var vars = (item.variables || []).length;
    if (vars) meta.appendChild(metaChip(vars + " متغير", "var"));
    card.appendChild(meta);

    card.addEventListener("click", function () {
      st().selectedId = item.id;
      renderList();
      renderPreview();
      if (els.libPreviewBody) els.libPreviewBody.scrollTop = 0;
    });
    return card;
  }

  function currentFiltered() {
    var all = api.allItems();
    var list = PF.library.filter(all, {
      query: st().query,
      category: st().category,
      level: st().level,
      language: st().language,
      source: "all"
    });
    return PF.library.sort(list, st().sort);
  }

  function renderList() {
    if (!els.libList) return;
    var filtered = currentFiltered();
    api.state.filtered = filtered;

    ui.clear(els.libList);
    if (!filtered.length) {
      var empty = ui.el("div", "empty-note", "لا نتائج مطابقة. جرّب كلمات أقل أو أزل عوامل التصفية.");
      els.libList.appendChild(empty);
      if (els.libMore) els.libMore.hidden = true;
      updateStats(filtered);
      renderActiveFilters();
      return;
    }

    var limit = Math.min(st().limit, filtered.length);
    for (var i = 0; i < limit; i++) {
      els.libList.appendChild(renderCard(filtered[i]));
    }
    if (els.libMore) els.libMore.hidden = limit >= filtered.length;

    if (st().selectedId && !filtered.some(function (x) { return x.id === st().selectedId; })) {
      st().selectedId = null;
    }
    updateStats(filtered);
    renderActiveFilters();
  }

  function updateStats(filtered) {
    var total = api.allItems().length;
    if (els.libTotal) els.libTotal.textContent = String(total);
    if (els.libStatsHint) {
      var userCount = api.state.user.length;
      els.libStatsHint.textContent = total + " برومبت · " + userCount + " مخصّص · معروض " +
        Math.min(st().limit, filtered.length) + " من " + filtered.length;
    }
    if (els.searchHint) {
      els.searchHint.textContent = st().query ? "تطبيع عربي" : "";
    }
  }

  function filterChip(label, onRemove) {
    var chip = ui.el("span", "filter-chip");
    chip.appendChild(document.createTextNode(label));
    var btn = ui.el("button", "", "✕");
    btn.type = "button";
    btn.setAttribute("aria-label", "إزالة التصفية " + label);
    btn.addEventListener("click", onRemove);
    chip.appendChild(btn);
    return chip;
  }

  function renderActiveFilters() {
    if (!els.activeFilters) return;
    ui.clear(els.activeFilters);
    if (st().query) {
      els.activeFilters.appendChild(filterChip("بحث: " + st().query, function () {
        st().query = "";
        if (els.libSearch) els.libSearch.value = "";
        st().limit = PAGE;
        renderList();
      }));
    }
    if (st().category !== "all") {
      els.activeFilters.appendChild(filterChip("تصنيف: " + PF.library.categoryLabel(st().category), function () {
        st().category = "all";
        if (els.filterCategory) els.filterCategory.value = "all";
        st().limit = PAGE;
        renderList();
      }));
    }
    if (st().level !== "all") {
      els.activeFilters.appendChild(filterChip("مستوى: " + PF.library.levelLabel(st().level), function () {
        st().level = "all";
        if (els.filterLevel) els.filterLevel.value = "all";
        st().limit = PAGE;
        renderList();
      }));
    }
    if (st().language !== "all") {
      els.activeFilters.appendChild(filterChip("لغة: " + PF.library.languageLabel(st().language), function () {
        st().language = "all";
        if (els.filterLanguage) els.filterLanguage.value = "all";
        st().limit = PAGE;
        renderList();
      }));
    }
  }

  /* ================= المعاينة ================= */

  function selectedItem() {
    return st().selectedId ? api.findItem(st().selectedId) : null;
  }

  function setActionsEnabled(item) {
    var has = !!item;
    if (els.libCopyBtn) els.libCopyBtn.disabled = !has;
    if (els.libOpenBtn) els.libOpenBtn.disabled = !has;
    if (els.libSnapshotBtn) els.libSnapshotBtn.disabled = !has;
    if (els.libDeleteBtn) els.libDeleteBtn.disabled = !has || item.source !== "user";
    if (els.libEditBtn) {
      els.libEditBtn.disabled = !has;
      els.libEditBtn.textContent = has && item.source === "seed" ? "نسخة قابلة للتعديل" : "تعديل";
    }
  }

  function renderPreview() {
    var item = selectedItem();
    setActionsEnabled(item);
    if (!els.libPreviewBody) return;

    if (!item) {
      ui.clear(els.libPreviewBody);
      var empty = ui.el("div", "empty-state");
      empty.appendChild(ui.el("span", "", "📚"));
      empty.appendChild(ui.el("b", "", "ابدأ من القائمة"));
      empty.appendChild(ui.el("p", "", "اختر برومبتاً لعرضه، نسخه، فتحه في محادثة، أو إضافة نسخة مخصّصة."));
      els.libPreviewBody.appendChild(empty);
      if (els.libBadge) els.libBadge.textContent = "—";
      if (els.libTokens) els.libTokens.textContent = "0";
      if (els.libPreviewHint) els.libPreviewHint.textContent = "اختر برومبتاً من القائمة";
      return;
    }

    ui.clear(els.libPreviewBody);

    var head = ui.el("div");
    head.appendChild(ui.el("h3", "lib-title", item.title));

    var meta = ui.el("div", "lib-meta");
    meta.appendChild(metaChip(PF.library.categoryLabel(item.category), "cat"));
    meta.appendChild(metaChip(PF.library.levelLabel(item.level)));
    meta.appendChild(metaChip(PF.library.languageLabel(item.language)));
    if (item.source === "user") meta.appendChild(metaChip("مخصّص", "custom"));
    else meta.appendChild(metaChip("من البذرة"));
    var vars = (item.variables || []).length;
    if (vars) meta.appendChild(metaChip(vars + " متغير", "var"));
    head.appendChild(meta);
    els.libPreviewBody.appendChild(head);

    if (item.summary) els.libPreviewBody.appendChild(ui.el("p", "lib-summary", item.summary));

    if ((item.tags || []).length) {
      var tags = ui.el("div", "lib-tags");
      item.tags.forEach(function (tag) { tags.appendChild(ui.el("span", "tag", tag)); });
      els.libPreviewBody.appendChild(tags);
    }

    var box = ui.el("div", "lib-body");
    box.appendChild(ui.el("pre", "", item.body));
    els.libPreviewBody.appendChild(box);

    if ((item.snapshots || []).length) {
      var snaps = ui.el("div", "lib-tags");
      snaps.appendChild(ui.el("span", "hint", "لقطات:"));
      item.snapshots.slice(0, 6).forEach(function (snap) {
        var chip = ui.el("button", "tag snap-chip", snap.label + " — " + ui.formatDate(snap.at));
        chip.type = "button";
        chip.addEventListener("click", function () { showSnapshotDiff(item, snap); });
        snaps.appendChild(chip);
      });
      els.libPreviewBody.appendChild(snaps);
    }

    if (els.libTokens) els.libTokens.textContent = String(PF.composer.estimateTokens(item.body));
    if (els.libBadge) els.libBadge.textContent = "الجودة " + PF.linter.analyze({ blocks: item.blocks, body: item.body }).score + "/100";
    if (els.libPreviewHint) {
      els.libPreviewHint.textContent = ui.formatDate(item.updatedAt) + (item.source === "user" ? " · مخصّص" : " · بذرة أولية");
    }
  }

  function showSnapshotDiff(item, snap) {
    var result = PF.diff.compare(snap.body, item.body);
    var wrap = ui.el("div");
    wrap.appendChild(ui.el("p", "modal-hint", "اللقطة: " + snap.label + " — " + ui.formatDate(snap.at)));
    var view = ui.el("div", "diff-view");
    view.innerHTML = PF.diff.toHtml(result);
    wrap.appendChild(view);
    ui.modal({
      title: "مقارنة لقطة",
      body: wrap,
      wide: true,
      actions: [{ label: "إغلاق", className: "ghost", onClick: function () { ui.closeModal(); } }]
    });
  }

  /* ================= النسخ ================= */

  function copyText(text, message) {
    return PF.openIn.copyText(text).then(function (ok) {
      api.toast(ok ? (message || "تم النسخ.") : "تعذّر النسخ؛ حدّد النص يدوياً.", ok ? null : "err");
      return ok;
    });
  }

  function variablesModal(item) {
    var names = PF.variables.names(item.body);
    var wrap = ui.el("div", "variable-grid");
    wrap.appendChild(ui.el("p", "modal-hint", "املأ القيم لتُستبدل في النسخة المنسوخة فقط. اتركها فارغة لإرسال المتغيرات كما هي."));
    var inputs = {};
    var last = api.state.settings.lastVariables || {};
    names.forEach(function (name) {
      var row = ui.el("div", "variable-row");
      var label = ui.el("label", "", "{{" + name + "}}");
      label.setAttribute("for", "lib-var-" + name.replace(/[^\w\u0600-\u06FF-]/g, "_"));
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

    function copyFilled() {
      var values = {};
      names.forEach(function (name) {
        values[name] = inputs[name].value.trim();
        if (values[name]) api.state.settings.lastVariables[name] = values[name];
      });
      api.persistSettings(true);
      ui.closeModal();
      copyText(PF.variables.fill(item.body, values), "تم نسخ البرومبت مع القيم.");
    }

    ui.modal({
      title: "ملء المتغيرات — " + item.title,
      body: wrap,
      wide: names.length > 6,
      actions: [
        { label: "إلغاء", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: "نسخ بلا قيم", className: "ghost", onClick: function () { ui.closeModal(); copyText(item.body); } },
        { label: "نسخ مع القيم", className: "primary", onClick: copyFilled }
      ]
    });
  }

  function copySelected(fill) {
    var item = selectedItem();
    if (!item) return;
    if (fill !== false && api.state.settings.copyMode === "fill" && PF.variables.has(item.body)) variablesModal(item);
    else copyText(item.body);
  }

  /* ================= المحرر ================= */

  function makeSelect(options, selected) {
    var select = document.createElement("select");
    options.forEach(function (pair) {
      var opt = ui.addOption(select, pair[0], pair[1]);
      if (pair[0] === selected) opt.selected = true;
    });
    return select;
  }

  function openEditor(item, options) {
    var opts = options || {};
    var isNew = !item;
    var source = item || {
      id: "",
      title: "",
      category: "custom",
      level: "advanced",
      language: "ar",
      tags: [],
      body: "",
      source: "user"
    };

    var wrap = ui.el("div", "form-grid");
    var title = document.createElement("input");
    title.type = "text";
    title.value = source.title || "";
    title.placeholder = "عنوان واضح";

    var cat = makeSelect(api.state.categories.map(function (c) {
      return [c.id, c.icon + " " + c.label];
    }), source.category);

    var level = makeSelect([
      ["simple", "بسيط"], ["advanced", "متقدم"], ["expert", "خبير"]
    ], source.level);

    var language = makeSelect([
      ["ar", "العربية"], ["en", "English"], ["mixed", "مختلط"]
    ], source.language);

    var tags = document.createElement("input");
    tags.type = "text";
    tags.value = (source.tags || []).join("، ");
    tags.placeholder = "وسوم مفصولة بفاصلة";

    var body = document.createElement("textarea");
    body.className = "manual-body";
    body.value = source.body || "";
    body.spellcheck = true;
    body.placeholder = "نص البرومبت… استخدم {{متغير}} للحقول المتغيرة.";

    function addField(label, node, full) {
      var field = ui.el("div", "field" + (full ? " full" : ""));
      field.appendChild(ui.el("label", "", label));
      field.appendChild(node);
      wrap.appendChild(field);
    }

    addField("العنوان", title, true);
    addField("التصنيف", cat);
    addField("المستوى", level);
    addField("اللغة", language);
    addField("الوسوم", tags);
    addField("النص", body, true);

    var varHint = ui.el("p", "modal-hint", "");
    wrap.appendChild(varHint);

    function updateVarHint() {
      var names = PF.variables.names(body.value);
      var tokens = PF.composer.estimateTokens(body.value);
      varHint.textContent = "المتغيرات: " + (names.length ? names.join("، ") : "لا يوجد") +
        " · الرموز التقديرية: " + tokens;
    }
    body.addEventListener("input", updateVarHint);
    updateVarHint();

    function save() {
      var raw = {
        id: source.id || "",
        title: title.value.trim(),
        category: cat.value,
        level: level.value,
        language: language.value,
        tags: tags.value,
        blocks: source.blocks || {},
        body: body.value,
        summary: source.summary || "",
        createdAt: source.createdAt,
        updatedAt: ui.nowISO(),
        snapshots: source.snapshots || []
      };
      var excluded = Object.create(null);
      api.allItems().forEach(function (x) {
        if (x.id !== source.id) excluded[x.id] = true;
      });
      var clean = PF.storage.sanitizeItem(raw, api.state.categories, {
        existingIds: excluded,
        forceUser: true
      });
      if (!clean) {
        api.toast("النص فارغ؛ لا يمكن الحفظ.", "err");
        return;
      }
      clean.source = "user";
      clean.id = source.id || clean.id;

      if (isNew || !source.id || opts.forceNew) {
        api.addUserItem(clean);
        st().selectedId = clean.id;
        api.toast("أُضيف برومبت جديد.", null);
      } else {
        api.updateUserItem(clean);
        api.toast("حُدّث البرومبت.", null);
      }
      ui.closeModal();
      api.refreshLibrary();
    }

    ui.modal({
      title: isNew ? "برومبت جديد" : "تعديل البرومبت",
      body: wrap,
      wide: true,
      initialFocus: title,
      actions: [
        { label: "إلغاء", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: isNew ? "إضافة" : "حفظ التعديل", className: "primary", onClick: save }
      ]
    });
  }

  function duplicateForEdit(item) {
    var copy = JSON.parse(JSON.stringify(item));
    copy.id = PF.storage.makeId("pf-u");
    copy.title = item.title + " — نسخة";
    copy.source = "user";
    copy.createdAt = ui.nowISO();
    copy.updatedAt = copy.createdAt;
    copy.snapshots = [];
    openEditor(copy, { forceNew: true });
  }

  /* ================= إضافة / استيراد / تصدير ================= */

  function openPasteDialog() {
    var wrap = ui.el("div");
    wrap.appendChild(ui.el("p", "modal-hint", "الصق JSON من PromptCraft، أو نص برومبت خام لإضافته كعنصر جديد."));
    var area = document.createElement("textarea");
    area.className = "manual-body";
    area.placeholder = "{\"items\": [...]} أو نص البرومبت…";
    area.spellcheck = false;
    wrap.appendChild(area);

    function submit() {
      var text = area.value.trim();
      if (!text) {
        api.toast("الحافظة فارغة.", "err");
        return;
      }
      var looksJson = text.charAt(0) === "{" || text.charAt(0) === "[";
      if (looksJson) {
        var result = PF.exporter.parseImport(text, {
          categories: api.state.categories,
          existing: api.allItems()
        });
        if (!result.ok) {
          api.toast(result.error, "err");
          return;
        }
        finishImport(result);
      } else {
        ui.closeModal();
        openEditor({
          id: "",
          title: PF.text.truncate(PF.text.firstLine(text), 80),
          category: "custom",
          level: "advanced",
          language: "ar",
          tags: [],
          body: text,
          source: "user"
        });
      }
    }

    ui.modal({
      title: "إضافة من الحافظة",
      body: wrap,
      wide: true,
      actions: [
        { label: "إلغاء", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: "إضافة", className: "primary", onClick: submit }
      ]
    });
  }

  function finishImport(result) {
    if (!result.items.length) {
      api.toast("لم تُضف عناصر جديدة (المكرر: " + result.duplicates + "، المرفوض: " + result.rejected + ").", "warn");
      return;
    }
    var merged = PF.exporter.merge(api.state.user, result.items);
    var added = merged.length - api.state.user.length;
    api.state.user = merged;
    api.persistUser();
    api.refreshLibrary();
    ui.closeModal();
    api.toast("أُضيف " + added + " برومبت. تجاهلت " + result.duplicates + " مكرراً و" + result.rejected + " مرفوضاً.", null);
  }

  function handleImportFile(file) {
    if (!file) return;
    PF.exporter.readFile(file).then(function (text) {
      var result = PF.exporter.parseImport(text, {
        categories: api.state.categories,
        existing: api.allItems()
      });
      if (!result.ok) {
        api.toast(result.error, "err");
        return;
      }
      finishImport(result);
    }).catch(function () {
      api.toast("تعذّر قراءة الملف.", "err");
    });
  }

  function doExport() {
    if (!api.state.user.length) {
      api.toast("لا توجد برومبتات مخصّصة للتصدير بعد.", "warn");
      return;
    }
    var payload = PF.exporter.buildExport(api.state.user, api.state.settings);
    PF.exporter.download(PF.exporter.safeFileName("promptcraft"), JSON.stringify(payload, null, 2));
    api.toast("تم تصدير " + api.state.user.length + " برومبت.", null);
  }

  /* ================= الحذف ================= */

  function deleteSelected() {
    var item = selectedItem();
    if (!item || item.source !== "user") return;
    ui.confirm({
      title: "حذف البرومبت",
      message: "سيُحذف «" + item.title + "» نهائياً من مكتبتك المحلية. لا يمكن التراجع.",
      confirmLabel: "حذف نهائي",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      api.removeUserItem(item.id);
      st().selectedId = null;
      api.refreshLibrary();
      api.toast("حُذف البرومبت.", "info");
    });
  }

  /* ================= ربط الأحداث ================= */

  function refresh() {
    renderList();
    renderPreview();
  }

  function init(appApi) {
    api = appApi;
    cacheEls();
    buildCategoryFilter();

    if (els.filterCategory) {
      els.filterCategory.value = st().category;
      els.filterCategory.addEventListener("change", function () {
        st().category = els.filterCategory.value;
        st().limit = PAGE;
        renderList();
      });
    }
    if (els.filterLevel) {
      els.filterLevel.value = st().level;
      els.filterLevel.addEventListener("change", function () {
        st().level = els.filterLevel.value;
        st().limit = PAGE;
        renderList();
      });
    }
    if (els.filterLanguage) {
      els.filterLanguage.value = st().language;
      els.filterLanguage.addEventListener("change", function () {
        st().language = els.filterLanguage.value;
        st().limit = PAGE;
        renderList();
      });
    }
    if (els.filterSort) {
      els.filterSort.value = st().sort;
      els.filterSort.addEventListener("change", function () {
        st().sort = els.filterSort.value;
        renderList();
      });
    }
    if (els.libSearch) {
      els.libSearch.value = st().query;
      els.libSearch.addEventListener("input", function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          st().query = els.libSearch.value;
          st().limit = PAGE;
          renderList();
        }, 120);
      });
    }
    if (els.loadMoreBtn) {
      els.loadMoreBtn.addEventListener("click", function () {
        st().limit += PAGE;
        renderList();
      });
    }

    if (els.newBtn) {
      els.newBtn.addEventListener("click", function () {
        openEditor(null);
      });
    }
    if (els.pasteBtn) els.pasteBtn.addEventListener("click", openPasteDialog);
    if (els.importBtn && els.importFile) {
      els.importBtn.addEventListener("click", function () { els.importFile.click(); });
      els.importFile.addEventListener("change", function () {
        var file = els.importFile.files && els.importFile.files[0];
        handleImportFile(file);
        els.importFile.value = "";
      });
    }
    if (els.exportBtn) els.exportBtn.addEventListener("click", doExport);

    if (els.libCopyBtn) els.libCopyBtn.addEventListener("click", function () { copySelected(true); });
    if (els.libDeleteBtn) els.libDeleteBtn.addEventListener("click", deleteSelected);
    if (els.libEditBtn) {
      els.libEditBtn.addEventListener("click", function () {
        var item = selectedItem();
        if (!item) return;
        if (item.source === "seed") duplicateForEdit(item);
        else openEditor(item);
      });
    }
    if (els.libOpenBtn) {
      els.libOpenBtn.addEventListener("click", function () {
        var item = selectedItem();
        if (!item) return;
        ui.openMenu(els.libOpenBtn, function (providerId) {
          var result = PF.openIn.copyAndOpen(item.body, providerId);
          if (result.copied) api.toast("نُسخ النص. الصقه في " + result.provider.label + ".", null);
          else api.toast("تعذّر النسخ التلقائي؛ انسخ النص ثم الصقه في " + result.provider.label + ".", "warn");
        });
      });
    }
    if (els.libSnapshotBtn) {
      els.libSnapshotBtn.addEventListener("click", function () {
        var item = selectedItem();
        if (!item) return;
        var snap = {
          id: PF.storage.makeId("pf-snap"),
          at: ui.nowISO(),
          label: "لقطة " + ((item.snapshots || []).length + 1),
          body: item.body,
          blocks: item.blocks,
          adapter: api.state.settings.adapter
        };
        if (item.source === "seed") {
          api.toast("نسخ البذرة غير قابلة للتعديل؛ أنشئ نسخة مخصّصة أولاً.", "warn");
          return;
        }
        item.snapshots = [snap].concat(item.snapshots || []).slice(0, 10);
        item.updatedAt = ui.nowISO();
        api.updateUserItem(item);
        renderPreview();
        api.toast("حُفظت اللقطة.", "info");
      });
    }

    renderList();
    renderPreview();
  }

  PF.libraryView = {
    init: init,
    refresh: function () { if (api) refresh(); },
    renderList: function () { if (api) renderList(); },
    copySelected: function () { if (api) copySelected(true); },
    openEditor: function (item) { if (api) openEditor(item); },
    editSelected: function () {
      if (!api) return;
      var item = selectedItem();
      if (!item) { openEditor(null); return; }
      if (item.source === "seed") duplicateForEdit(item);
      else openEditor(item);
    },
    focusSearch: function () {
      if (els.libSearch) { els.libSearch.focus(); els.libSearch.select(); }
    },
    quickPrompt: function () {
      if (els.libSearch) { els.libSearch.focus(); els.libSearch.select(); }
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
