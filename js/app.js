/* PromptCraft — التهيئة، الحالة، التخزين، التنقّل، والاختصارات
   كل المنطق محلي. لا شبكة، لا API، لا تتبّع. */
(function (global) {
  "use strict";

  var PF = global.PF;
  var ui = PF.ui;

  var PAGE = 40;

  var state = {
    seed: null,
    categories: [],
    recipes: [],
    base: [],
    user: [],
    settings: null,
    filtered: [],
    lint: null,
    loading: true,
    loadError: null,
    forge: {
      blocks: null,
      enabled: null,
      adapter: "markdown",
      recipeId: "",
      manualBody: null
    },
    lib: {
      query: "",
      category: "all",
      level: "all",
      language: "all",
      sort: "default",
      selectedId: null,
      limit: PAGE
    }
  };

  var sys = { view: "forge", storageWarned: false, ready: false };
  var settingsTimer = null;

  /* ================= الحالة والوصول ================= */

  function allItems() {
    return state.user.concat(state.base);
  }

  function findItem(id) {
    if (!id) return null;
    for (var i = 0; i < state.user.length; i++) if (state.user[i].id === id) return state.user[i];
    for (var j = 0; j < state.base.length; j++) if (state.base[j].id === id) return state.base[j];
    return null;
  }

  function existingIdSet() {
    var set = Object.create(null);
    allItems().forEach(function (item) { set[item.id] = true; });
    return set;
  }

  function userIndex(id) {
    for (var i = 0; i < state.user.length; i++) if (state.user[i].id === id) return i;
    return -1;
  }

  function addUserItem(item) {
    if (!item) return;
    state.user.unshift(item);
    persistUser();
  }

  function updateUserItem(item) {
    var idx = userIndex(item.id);
    if (idx === -1) {
      state.user.unshift(item);
    } else {
      state.user[idx] = item;
    }
    persistUser();
  }

  function removeUserItem(id) {
    var idx = userIndex(id);
    if (idx === -1) return;
    state.user.splice(idx, 1);
    persistUser();
  }

  function persistUser() {
    var result = PF.storage.saveUserItems(state.user);
    if (!result.ok) toastStorageProblem(result.error);
    return result;
  }

  function persistSettings(immediate) {
    clearTimeout(settingsTimer);
    function flush() {
      var result = PF.storage.saveSettings(state.settings);
      if (!result.ok) toastStorageProblem(result.error);
    }
    if (immediate) flush();
    else settingsTimer = setTimeout(flush, 450);
  }

  function toastStorageProblem(error) {
    if (sys.storageWarned) return;
    sys.storageWarned = true;
    var message = error === "QuotaExceededError" || error === "QUOTA_EXCEEDED_ERR"
      ? "امتلأت مساحة التخزين المحلي؛ لن تُحفظ التغييرات الجديدة."
      : "تعذّر حفظ البيانات محلياً (قد يكون التخزين معطّلاً في هذا السياق).";
    ui.toast(message, "err");
    ui.announce(message);
  }

  function saveDraft(draft) {
    state.settings.draft = draft;
    persistSettings(false);
  }

  function setView(view) {
    sys.view = view === "library" ? "library" : "forge";
    ui.setView(sys.view, state.settings, function () { persistSettings(false); });
    if (sys.view === "library") {
      PF.libraryView.refresh();
    } else {
      PF.forgeView.refresh();
    }
  }

  function refreshLibrary() {
    PF.libraryView.refresh();
    var total = allItems().length;
    var badge = document.getElementById("libTotal");
    if (badge) badge.textContent = String(total);
  }

  /* ================= الإعدادات ================= */

  function sanitizeSettings(raw) {
    var s = raw && typeof raw === "object" ? raw : {};
    var out = {
      language: "ar",
      adapter: PF.adapters.byId[s.adapter] ? s.adapter : "markdown",
      provider: PF.openIn.byId[s.provider] ? s.provider : "chatgpt",
      copyMode: s.copyMode === "raw" ? "raw" : "fill",
      lastView: s.lastView === "library" ? "library" : "forge",
      draft: s.draft && typeof s.draft === "object" ? s.draft : null,
      snapshots: s.snapshots && typeof s.snapshots === "object" ? s.snapshots : {},
      lastCategory: typeof s.lastCategory === "string" ? s.lastCategory : "all",
      lastLevel: typeof s.lastLevel === "string" ? s.lastLevel : "all",
      lastLanguage: typeof s.lastLanguage === "string" ? s.lastLanguage : "all",
      lastVariables: s.lastVariables && typeof s.lastVariables === "object" ? s.lastVariables : {},
      userSnapshots: s.userSnapshots !== false,
      userPresets: (function () {
        var stored = s.userPresets;
        if (Array.isArray(stored)) return stored;
        return [];
      })()
    };
    return out;
  }

  function openAbout() {
    var wrap = ui.el("div", "about-wrap");

    var title = ui.el("p", "about-title", "👤 المطور والتواصل");
    wrap.appendChild(title);

    var list = ui.el("div", "about-list");
    var items = [
      { icon: "👤", label: "تطوير", value: "Abu Kasim" },
      { icon: "🐙", label: "جيت هاب", value: "https://github.com/Abu-Kasim", href: "https://github.com/Abu-Kasim" },
      { icon: "📢", label: "قناة التليجرام", value: "t.me/programs_edditing", href: "https://t.me/programs_edditing" },
      { icon: "🌐", label: "المدونة الرسمية", value: "filefreesy.blogspot.com", href: "https://filefreesy.blogspot.com" },
      { icon: "🔗", label: "كافة الروابط", value: "linktr.ee/abukasim", href: "https://linktr.ee/abukasim" },
      { icon: "💬", label: "للتواصل المباشر", value: "@Abu_Kasim", href: "https://t.me/Abu_Kasim" }
    ];

    items.forEach(function (item) {
      var row = ui.el("div", "about-row");
      var label = ui.el("span", "about-label", item.icon + " " + item.label);
      var val;
      if (item.href) {
        val = document.createElement("a");
        val.className = "about-link";
        val.href = item.href;
        val.target = "_blank";
        val.rel = "noopener noreferrer";
        val.textContent = item.value;
      } else {
        val = ui.el("span", "about-value", item.value);
      }
      row.appendChild(label);
      row.appendChild(val);
      list.appendChild(row);
    });
    wrap.appendChild(list);

    var note = ui.el("p", "about-note", "⭐ نجمة على المستودع تدعم استمرار التطوير");
    wrap.appendChild(note);

    ui.modal({
      title: "حول المطور",
      body: wrap,
      actions: [
        { label: "إغلاق", className: "primary", onClick: function () { ui.closeModal(); } }
      ]
    });
  }

  function openSettings() {
    var wrap = ui.el("div", "form-grid");

    function addField(label, node, full) {
      var field = ui.el("div", "field" + (full ? " full" : ""));
      field.appendChild(ui.el("label", "", label));
      field.appendChild(node);
      wrap.appendChild(field);
    }

    var adapter = document.createElement("select");
    PF.adapters.list.forEach(function (a) {
      var opt = ui.addOption(adapter, a.id, a.label);
      if (a.id === state.settings.adapter) opt.selected = true;
    });

    var provider = document.createElement("select");
    PF.openIn.PROVIDERS.forEach(function (p) {
      var opt = ui.addOption(provider, p.id, p.label);
      if (p.id === state.settings.provider) opt.selected = true;
    });

    var copyMode = document.createElement("select");
    [["fill", "ملء المتغيرات قبل النسخ"], ["raw", "نسخ النص كما هو"]].forEach(function (pair) {
      var opt = ui.addOption(copyMode, pair[0], pair[1]);
      if (pair[0] === state.settings.copyMode) opt.selected = true;
    });

    addField("المحوّل الافتراضي", adapter);
    addField("المنصة الافتراضية", provider);
    addField("سلوك النسخ", copyMode, true);

    var info = ui.el("div", "settings-info");
    var seedVersion = PF.storage.getSeedVersion();
    info.appendChild(ui.el("p", "", "التصنيفات: " + state.categories.length +
      " · الوصفات: " + state.recipes.length + " · البذرة: " + state.base.length + " برومبت"));
    info.appendChild(ui.el("p", "", "مكتبتك: " + state.user.length + " برومبت · إصدار البذرة المخزّن: " +
      (seedVersion == null ? "غير محدد" : seedVersion)));
    info.appendChild(ui.el("p", "", "التخزين المحلي: " + (PF.storage.available ? "متاح" : "غير متاح") +
      " · IndexedDB: " + (global.indexedDB ? "متاح" : "غير متاح")));
    info.appendChild(ui.el("p", "modal-hint", "لا يوجد اتصال بالشبكة ولا مفاتيح API ولا حسابات. كل شيء يعمل داخل هذا الملف."));
    wrap.appendChild(info);

    function adopt() {
      state.settings.adapter = adapter.value;
      state.settings.provider = provider.value;
      state.settings.copyMode = copyMode.value;
      state.settings.lastVariables = state.settings.lastVariables || {};
      // Save presets array (keep existing + any new ones from UI interactions)
      persistSettings(true);
      ui.closeModal();
      ui.toast("حُفظت الإعدادات.", "info");
    }

    /* ------ presets ----- */
    var presetsDiv = ui.el("div", "field full");
    presetsDiv.appendChild(ui.el("label", "", "الحافظات المخصصة"));
    var presetList = ui.el("div", "preset-list");
    presetsDiv.appendChild(presetList);

    function renderPresets() {
      ui.clear(presetList);
      var presets = state.settings.userPresets || [];
      if (!presets.length) {
        presetList.appendChild(ui.el("span", "dim", "لا توجد حافظات محفوظة"));
        return;
      }
      presets.forEach(function (p) {
        var btn = ui.el("button", "btn ghost small preset-item", p.name || "حافظة");
        btn.type = "button";
        btn.addEventListener("click", function () {
          if (p.blocks) {
            var goal = p.blocks.goal || "";
            PF.forgeView.loadBody(PF.text.truncate(PF.variables.fill(goal, {}), 500));
            ui.toast("تم تطبيق الحافظة.", "info");
          }
        });
        presetList.appendChild(btn);
      });
    }

    function saveCurrentPreset() {
      var name = prompt("اسم الحافظة الجديدة:");
      if (!name) return;
      var goal = typeof PF.forgeView.currentBody === "function" ? PF.forgeView.currentBody() : "";
      var preset = {
        name: name,
        blocks: { role: null, goal: goal },
        createdAt: new Date().toISOString()
      };
      state.settings.userPresets = state.settings.userPresets || [];
      var found = false;
      for (var i = 0; i < state.settings.userPresets.length; i++) {
        if (state.settings.userPresets[i].name === name) {
          state.settings.userPresets[i] = preset;
          found = true;
          break;
        }
      }
      if (!found) state.settings.userPresets.push(preset);
      if (state.settings.userPresets.length > 10) {
        state.settings.userPresets = state.settings.userPresets.slice(-10);
      }
      persistSettings(true);
      renderPresets();
      ui.toast("حُفظت الحافظة '" + name + "'.", "info");
    }

    var savePresetBtn = ui.el("button", "btn ghost small", "حفظ الحالية");
    savePresetBtn.type = "button";
    savePresetBtn.addEventListener("click", saveCurrentPreset);
    presetsDiv.appendChild(savePresetBtn);
    wrap.insertBefore(presetsDiv, info);
    renderPresets();

    function refreshSeed() {
      ui.confirm({
        title: "تحديث البذرة",
        message: "سيُعاد تحميل بذرة المكتبة من الملف المحلي. برومبتاتك المخصّصة لن تتأثر.",
        confirmLabel: "تحديث"
      }).then(function (ok) {
        if (!ok) return;
        ui.closeModal();
        PF.seed.refresh().then(function (data) {
          state.base = data.prompts;
          state.categories = data.categories;
          state.recipes = data.recipes;
          updateSeedBadge();
          refreshLibrary();
          PF.forgeView.refresh();
          ui.toast("حُدّثت البذرة: " + data.count + " برومبت.", "info");
        }).catch(function (err) {
          ui.toast("تعذّر تحديث البذرة: " + (err && err.message ? err.message : "خطأ غير معروف"), "err");
        });
      });
    }

    function exportAll() {
      if (!state.user.length) {
        ui.toast("لا توجد بيانات مخصّصة للتصدير.", "warn");
        return;
      }
      var payload = PF.exporter.buildExport(state.user, state.settings);
      PF.exporter.download(PF.exporter.safeFileName("promptcraft-backup"), JSON.stringify(payload, null, 2));
      ui.toast("تم تصدير نسخة احتياطية.", null);
    }

    function clearUser() {
      ui.confirm({
        title: "مسح بيانات المستخدم",
        message: "سيُحذف كل ما أضفته أو عدّلته (" + state.user.length + " برومبت). البذرة الأصلية تبقى. لا يمكن التراجع.",
        confirmLabel: "مسح نهائي",
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        state.user = [];
        state.settings.draft = null;
        state.settings.snapshots = {};
        state.settings.lastVariables = {};
        state.lib.selectedId = null;
        persistUser();
        persistSettings(true);
        refreshLibrary();
        PF.forgeView.refresh();
        ui.closeModal();
        ui.toast("مُسحت بيانات المستخدم.", "info");
      });
    }

    ui.modal({
      title: "الإعدادات",
      body: wrap,
      wide: true,
      actions: [
        { label: "مسح بياناتي", className: "danger-btn", onClick: clearUser },
        { label: "تصدير نسخة", className: "ghost", onClick: exportAll },
        { label: "تحديث البذرة", className: "ghost", onClick: refreshSeed },
        { label: "إغلاق", className: "ghost", onClick: function () { ui.closeModal(); } },
        { label: "حفظ", className: "primary", onClick: adopt }
      ]
    });
  }

  /* ================= البذرة ================= */

  function updateSeedBadge() {
    var badge = document.getElementById("seedBadge");
    if (!badge) return;
    if (state.loadError) {
      badge.textContent = "البذرة: خطأ";
      badge.className = "status-badge err";
      badge.title = state.loadError;
      return;
    }
    badge.textContent = "البذرة: " + state.base.length;
    badge.className = "status-badge ok";
    badge.title = "إصدار " + (state.seed ? state.seed.version : "?") +
      " · " + state.categories.length + " تصنيفاً · " + state.recipes.length + " وصفة";
  }

  function sanitizeUserItems(rawList, categories) {
    var existing = Object.create(null);
    var seenBodies = Object.create(null);
    var out = [];
    (Array.isArray(rawList) ? rawList : []).forEach(function (raw) {
      var bodyKey = PF.normalizeArabic(raw && raw.body ? raw.body : "");
      if (!bodyKey || seenBodies[bodyKey]) return;
      var item = PF.storage.sanitizeItem(raw, categories, {
        existingIds: existing,
        forceUser: true
      });
      if (!item) return;
      item.source = "user";
      seenBodies[bodyKey] = true;
      existing[item.id] = true;
      out.push(item);
    });
    return out;
  }

  function bootSeed() {
    PF.seed.load().then(function (data) {
      state.seed = data;
      state.categories = data.categories;
      state.recipes = data.recipes;
      state.base = data.prompts;
      state.loadError = null;

      var rawUser = PF.storage.loadUserItems();
      state.user = sanitizeUserItems(rawUser, state.categories);
      if (state.user.length !== rawUser.length) persistUser();

      if (state.categories.some(function (c) { return c.id === state.settings.lastCategory; })) {
        state.lib.category = state.settings.lastCategory;
      }
      state.lib.level = state.settings.lastLevel || "all";
      state.lib.language = state.settings.lastLanguage || "all";

      updateSeedBadge();
      finishBoot();
    }).catch(function (err) {
      state.loadError = err && err.message ? err.message : "تعذّر تحميل البذرة.";
      updateSeedBadge();
      finishBoot();
      ui.toast("تعذّر تحميل بذرة المكتبة: " + state.loadError, "err");
    });
  }

  function finishBoot() {
    if (sys.ready) {
      refreshLibrary();
      return;
    }
    sys.ready = true;
    state.loading = false;

    PF.forgeView.init(api);
    PF.libraryView.init(api);

    ui.bindViews(function (view) { setView(view); });
    ui.bindOpenMenuDismiss();

    var aboutBtn = document.getElementById("aboutBtn");
    if (aboutBtn) aboutBtn.addEventListener("click", openAbout);
    var settingsBtn = document.getElementById("settingsBtn");
    if (settingsBtn) settingsBtn.addEventListener("click", openSettings);

    document.addEventListener("keydown", onKeydown);
    document.addEventListener("keydown", ui.trapFocus);

    var closeBtn = document.getElementById("modalClose");
    if (closeBtn) closeBtn.addEventListener("click", function () { ui.closeModal(); });
    var backdrop = document.getElementById("modal");
    if (backdrop) {
      backdrop.addEventListener("mousedown", function (ev) {
        if (ev.target === backdrop) ui.closeModal();
      });
    }

    setView(state.settings.lastView || "forge");
    refreshLibrary();
    updateSeedBadge();
    ui.announce("PromptCraft جاهز. " + state.base.length + " برومبت في المكتبة.");
  }

  /* ================= الاختصارات ================= */

  function onKeydown(ev) {
    if (ev.key === "Escape") {
      if (ui.menuIsOpen()) {
        ev.preventDefault();
        ui.closeMenu();
        return;
      }
      if (ui.isModalOpen()) {
        ev.preventDefault();
        ui.closeModal();
      }
      return;
    }

    var ctrl = ev.ctrlKey || ev.metaKey;
    if (!ctrl || ev.altKey) return;

    if (ev.key === "s" || ev.key === "S") {
      if (ev.shiftKey) return;
      ev.preventDefault();
      if (sys.view === "library") {
        PF.libraryView.editSelected();
      } else {
        PF.forgeView.saveDialog();
      }
      return;
    }

    if (ev.shiftKey && (ev.key === "c" || ev.key === "C")) {
      ev.preventDefault();
      if (typeof window.getSelection === "function") {
        var sel = window.getSelection();
        if (sel && String(sel).length > 3) return;
      }
      if (sys.view === "library") PF.libraryView.copySelected();
      else PF.forgeView.copyCurrent();
    }

    // Ctrl+K: focus library search
    if (ev.ctrlKey && ev.key === "k") {
      ev.preventDefault();
      if (sys.view === "library") {
        PF.libraryView.focusSearch();
      } else {
        PF.forgeView.focusSearch();
      }
      return;
    }

    // Ctrl+Shift+P: quick prompt
    if (ev.ctrlKey && ev.shiftKey && (ev.key === "p" || ev.key === "P")) {
      ev.preventDefault();
      if (sys.view === "library") {
        PF.libraryView.quickPrompt();
      } else {
        PF.forgeView.quickPrompt();
      }
    }
  }

  /* ================= تشغيل ================= */

  function boot() {
    state.settings = sanitizeSettings(PF.storage.loadSettings());
    state.settings.lastView = state.settings.lastView || "forge";

    if (!PF.storage.available) {
      ui.toast("التخزين المحلي غير متاح؛ ستعمل الجلسة الحالية دون حفظ.", "warn");
    }
    if (!PF.openIn || !PF.adapters || !PF.composer) {
      var badge = document.getElementById("seedBadge");
      if (badge) {
        badge.textContent = "تعذّر التحميل";
        badge.className = "status-badge err";
      }
      return;
    }
    bootSeed();
  }

  var api = {
    state: state,
    allItems: allItems,
    findItem: findItem,
    existingIdSet: existingIdSet,
    addUserItem: addUserItem,
    updateUserItem: updateUserItem,
    removeUserItem: removeUserItem,
    persistUser: persistUser,
    persistSettings: persistSettings,
    saveDraft: saveDraft,
    setView: setView,
    refreshLibrary: refreshLibrary,
    toast: ui.toast,
    announce: ui.announce,
    categories: null
  };

  PF.app = api;
  PF.app.getAllItems = allItems;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(typeof window !== "undefined" ? window : globalThis);
