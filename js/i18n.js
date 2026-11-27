/* PromptCraft — البنية التحتية للدعم متعدد اللغات (i18n)
   يدعم العربية الافتراضية، مع إمكانيات 확장 لإضافة لغات أخرى.
   يتم تحميل الملفات من localStorage أو من بيانات default. */

(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var ui = PF.ui;

  /* ================= إعدادات اللغة ================= */

  PF.i18n = {
    // لغات افتراضية مخزنة في التطبيق
    defaults: {
      // keys Arabic
      appName: "PromptCraft",
      welcome: "PromptCraft — مساحة عمل البرومبتات",
      // keys English (يمكن إضافتها لاحقاً)
      // appNameEn: "PromptCraft",
      // welcomeEn: "PromptCraft — Prompt Workspace"
    },

    // اللغة الحالية (من إعدادات المستخدم)
    current: "ar",

    // تحميل ملف اللغات
    loadLanguage: function (langCode) {
      this.current = langCode || "ar";
      // في التطبيق الفعلي، would load from locale files
      // للآن، نستخدم القواميس المدمجة
      this.updateTexts();
    },

    // نصوص التطبيق (Arabic default)
    texts: {
      // main interface
      appName: "PromptCraft",
      welcome: "PromptCraft — مساحة عمل البرومبتات",

      // toolbar
      skipLink: "تخطَّ إلى المحتوى",
      brandName: "PromptCraft",
      brandSubtitle: "مساحة عمل محلية للبرومبتات",

      // tabs
      tabForge: "المولّد",
      tabLibrary: "المكتبة",

      // status
      seedBadge: "البذرة",

      // common
      save: "حفظ",
      cancel: "إلغاء",
      delete: "حذف",
      edit: "تعديل",
      copy: "نسخ",
      paste: "لصق",
      import: "استيراد",
      export: "تصدير",

      // blocks
      role: "الدور",
      audience: "الجمهور",
      goal: "المهمة",
      constraints: "القيود",
      format: "شكل الإخراج",
      success: "معايير النجاح",
      examples: "أمثلة",
      tone: "النبرة",

      // linter
      lint: "فحص",
      score: "الدرجة",
      warnings: "تحذيرات",

      // shortcuts
      ctrlS: "Ctrl+S للحفظ",
      ctrlShiftC: "Ctrl+Shift+C للنسخ",
      esc: "Esc للإغلاق",

      // stats
      total: "إجمالي",
      seed: "بذرة",
      user: "مخصّص",

      // library
      searchPlaceholder: "ابحث بالعنوان أو الوسط أو المحتوى…",
      noResults: "لا نتائج مطابقة. جرّب كلمات أقل أو أزل عوامل التصفية.",
      filterCategory: "التصنيف",
      filterLevel: "المستوى",
      filterLanguage: "اللغة",
      filterSort: "التنسيق",

      // forge
      ideaPlaceholder: "مثال: أريد تحليل خطة تسويقية لمكتبة صغيرة",
      ideaBtn: "حوّلها",
      recipeSelect: "وصفة جاهزة",
      adapterSelect: "محوّل الإخراج",
      resetForge: "تفريغ كل المكوّنات",

      // common buttons
      add: "إضافة",
      new: "جديد",
      saveBtn: "حفظ",
      cancelBtn: "إلغاء",
      deleteBtn: "حذف",
      editBtn: "تعديل",
      copyBtn: "نسخ",
      openBtn: "افتح في",
      viewSource: "مصدر",

      // modal
      modalTitle: "نافذة",
      confirmTitle: "تأكيد",
      confirmMessage: "هل أنت متأكد?",
      yes: "نعم",
      no: "لا",

      // footer
      loading: "جارٍ التحميل...",
      ready: "جاهز"
    },

    // update the UI with current language texts
    updateTexts: function () {
      // تطبيق النصوص على العناصر الحالية في الصفحة
      // هذا سيُستدعى عند تغيير اللغة
      var elements = document.querySelectorAll('[data-i18n]');
      elements.forEach(function (el) {
        var key = el.getAttribute('data-i18n');
        if (this.texts[key]) {
          el.textContent = this.texts[key];
        }
      }.bind(this));
    },

    // إضافة مفتاح ترجمة جديد
    addText: function (key, textAr, textEn) {
      this.texts[key] = textAr; // Arabic is default
      // textEn would be used if language is 'en'
    }
  };

  //initialize with Arabic
  PF.i18n.loadLanguage("ar");

  //make available globally for data attributes
  if (typeof window !== "undefined") {
    window.PF_i18n = PF.i18n;
  }

})(typeof window !== "undefined" ? window : globalThis);