/* PromptCraft — أدوات الواجهة: نوافذ، تنبيهات، قائمة، تنقّل */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function addOption(select, value, label) {
    var opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    select.appendChild(opt);
    return opt;
  }

  function setText(node, text) {
    if (node) node.textContent = text == null ? "" : String(text);
  }

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "/" + p(d.getMonth() + 1) + "/" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function nowISO() { return new Date().toISOString(); }

  /* ================= التنبيه ================= */

  var toastTimer = null;

  function toast(message, kind) {
    var box = $("toast");
    if (!box) return;
    box.textContent = String(message == null ? "" : message);
    box.className = "toast" + (kind ? " " + kind : "");
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      box.hidden = true;
    }, kind === "err" ? 4200 : 2400);
  }

  function announce(message) {
    var region = $("liveRegion");
    if (!region) return;
    region.textContent = "";
    setTimeout(function () { region.textContent = String(message || ""); }, 30);
  }

  /* ================= النافذة ================= */

  var modalState = {
    open: false,
    lastFocus: null,
    onClose: null
  };

  function focusables(root) {
    var sel = "button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  }

  function trapFocus(event) {
    if (!modalState.open || event.key !== "Tab") return;
    var box = $("modalBox");
    var list = focusables(box);
    if (!list.length) return;
    var first = list[0];
    var last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /**
   * يفتح نافذة عامة.
   * @param {{title:string, body:Node|string, actions:Array, wide?:boolean, onClose?:Function}} opts
   */
  function modal(opts) {
    var o = opts || {};
    var backdrop = $("modal");
    var box = $("modalBox");
    var title = $("modalTitle");
    var body = $("modalBody");
    var foot = $("modalFoot");
    if (!backdrop || !box) return null;

    closeModal(true);
    modalState.lastFocus = document.activeElement;
    modalState.open = true;
    modalState.onClose = typeof o.onClose === "function" ? o.onClose : null;

    setText(title, o.title || "نافذة");
    clear(body);
    if (o.body && typeof o.body === "object") body.appendChild(o.body);
    else if (typeof o.body === "string") body.textContent = o.body;

    clear(foot);
    (o.actions || []).forEach(function (action) {
      if (action.sep) {
        foot.appendChild(el("span", "modal-sep"));
        return;
      }
      var btn = el("button", "btn " + (action.className || "ghost"), action.label || "");
      btn.type = "button";
      if (action.id) btn.id = action.id;
      if (action.disabled) btn.disabled = true;
      btn.addEventListener("click", function () {
        if (typeof action.onClick === "function") action.onClick();
      });
      foot.appendChild(btn);
    });
    if (!foot.childNodes.length) foot.hidden = true;
    else foot.hidden = false;

    box.classList.toggle("wide", !!o.wide);
    backdrop.hidden = false;
    document.body.classList.add("modal-open");
    setTimeout(function () {
      if (!modalState.open) return;
      var first = (o.initialFocus && typeof o.initialFocus.focus === "function")
        ? o.initialFocus
        : focusables(box)[0];
      if (first) first.focus();
    }, 30);
    return box;
  }

  function closeModal(silent) {
    var backdrop = $("modal");
    if (!backdrop || backdrop.hidden) return;
    var callback = modalState.onClose;
    var last = modalState.lastFocus;
    modalState.open = false;
    modalState.onClose = null;
    backdrop.hidden = true;
    document.body.classList.remove("modal-open");
    if (!silent && typeof callback === "function") {
      try { callback(); } catch (e) { /* تجاهل */ }
    }
    if (last && typeof last.focus === "function") {
      try { last.focus(); } catch (e2) { /* تجاهل */ }
    }
  }

  function isModalOpen() { return modalState.open; }

  /**
   * تأكيد داخل التطبيق (بدون window.confirm).
   * @returns {Promise<boolean>}
   */
  function confirmDialog(opts) {
    var o = opts || {};
    return new Promise(function (resolve) {
      var wrap = el("div");
      wrap.appendChild(el("p", "confirm-text", o.message || "هل أنت متأكد؟"));
      var done = false;

      function settle(value) {
        done = true;
        closeModal();
        resolve(value);
      }

      modal({
        title: o.title || "تأكيد",
        body: wrap,
        onClose: function () { if (!done) resolve(false); },
        actions: [
          { label: o.cancelLabel || "إلغاء", className: "ghost", onClick: function () { settle(false); } },
          {
            label: o.confirmLabel || "تأكيد",
            className: o.danger ? "danger-btn" : "primary",
            onClick: function () { settle(true); }
          }
        ]
      });
    });
  }

  /* ================= قائمة افتح في ================= */

  var menuState = { open: false, onSelect: null, anchor: null };

  function buildOpenMenu(onSelect) {
    var items = $("openMenuItems");
    if (!items) return;
    clear(items);
    PF.openIn.PROVIDERS.forEach(function (p) {
      var btn = el("button");
      btn.type = "button";
      btn.setAttribute("role", "menuitem");
      btn.appendChild(el("span", "", p.label));
      btn.appendChild(el("span", "ext", "↗"));
      btn.addEventListener("click", function () {
        closeMenu();
        if (typeof onSelect === "function") onSelect(p.id);
      });
      items.appendChild(btn);
    });
  }

  function openMenu(anchor, onSelect) {
    var menu = $("openMenu");
    if (!menu || !anchor) return;
    buildOpenMenu(onSelect);
    menu.hidden = false;
    menuState.open = true;
    menuState.onSelect = onSelect;
    menuState.anchor = anchor;
    anchor.setAttribute("aria-expanded", "true");

    var rect = anchor.getBoundingClientRect();
    var width = menu.offsetWidth || 220;
    var height = menu.offsetHeight || 200;
    var left = rect.left;
    var top = rect.bottom + 6;
    var maxLeft = window.innerWidth - width - 8;
    if (left > maxLeft) left = Math.max(8, maxLeft);
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 6);
    }
    menu.style.left = left + "px";
    menu.style.top = top + "px";
    menu.style.right = "auto";
    menu.style.bottom = "auto";

    var first = menu.querySelector("button");
    if (first) first.focus();
  }

  function closeMenu() {
    var menu = $("openMenu");
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menuState.open = false;
    menuState.onSelect = null;
    if (menuState.anchor) {
      menuState.anchor.setAttribute("aria-expanded", "false");
      menuState.anchor = null;
    }
  }

  function menuIsOpen() { return menuState.open; }

  /* ================= التنقّل ================= */

  function setView(view, settings, persist) {
    var name = view === "library" ? "library" : "forge";
    var forge = $("forgeView");
    var library = $("libraryView");
    var tabForge = $("tabForge");
    var tabLibrary = $("tabLibrary");
    if (!forge || !library) return;

    forge.hidden = name !== "forge";
    library.hidden = name !== "library";

    [[tabForge, name === "forge"], [tabLibrary, name === "library"]].forEach(function (pair) {
      var tab = pair[0];
      if (!tab) return;
      tab.classList.toggle("active", pair[1]);
      tab.setAttribute("aria-selected", pair[1] ? "true" : "false");
      tab.tabIndex = pair[1] ? 0 : -1;
    });

    if (settings) settings.lastView = name;
    if (persist) persist();
    announce(name === "library" ? "المكتبة" : "المولّد");
  }

  function bindViews(onChange) {
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".tab[data-view]"));
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        onChange(btn.getAttribute("data-view"));
      });
      btn.addEventListener("keydown", function (ev) {
        if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
        ev.preventDefault();
        var idx = buttons.indexOf(btn);
        var next = buttons[(idx + (ev.key === "ArrowLeft" ? 1 : -1) + buttons.length) % buttons.length];
        if (next) {
          next.focus();
          onChange(next.getAttribute("data-view"));
        }
      });
    });
  }

  function bindOpenMenuDismiss() {
    document.addEventListener("click", function (ev) {
      if (!menuState.open) return;
      var menu = $("openMenu");
      if (menu && menu.contains(ev.target)) return;
      if (ev.target && ev.target.closest && ev.target.closest("[aria-haspopup='menu']")) return;
      closeMenu();
    });
    window.addEventListener("resize", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
  }

  PF.ui = {
    $: $,
    el: el,
    clear: clear,
    addOption: addOption,
    setText: setText,
    formatDate: formatDate,
    nowISO: nowISO,
    toast: toast,
    announce: announce,
    modal: modal,
    closeModal: closeModal,
    isModalOpen: isModalOpen,
    trapFocus: trapFocus,
    confirm: confirmDialog,
    openMenu: openMenu,
    closeMenu: closeMenu,
    menuIsOpen: menuIsOpen,
    setView: setView,
    bindViews: bindViews,
    bindOpenMenuDismiss: bindOpenMenuDismiss
  };
})(typeof window !== "undefined" ? window : globalThis);
