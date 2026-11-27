/* PromptCraft — فاحص محلي بقواعد استدلالية (بلا API) */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var ACTION_VERBS = [
    "حلل", "حلّل", "اكتب", "صمم", "صمّم", "قارن", "لخص", "لخّص", "راجع",
    "افحص", "ابن", "ابنِ", "ضع", "أعد", "اعد", "حول", "حوّل", "ترجم",
    "اشرح", "خطط", "خطّط", "قيم", "قيّم", "اقترح", "حدد", "حدّد", "أنشئ",
    "انشئ", "اختبر", "دقق", "دقّق", "استخرج", "صنف", "صنّف", "رتب", "رتّب",
    "طور", "طوّر", "حسن", "حسّن", "اكتب", "قدّم", "قدم", "أوجد", "اوجد"
  ];

  var VAGUE_WORDS = [
    "شيء", "أشياء", "اشياء", "بعض", "جيد", "أفضل", "افضل", "مناسب",
    "تقريباً", "تقريبا", "ربما", "إلخ", "الخ", "جودة عالية", "حسب الحاجة",
    "ما تراه", "أي شكل", "اي شكل"
  ];

  var FILLER_WORDS = [
    "في الحقيقة", "في الواقع", "بشكل عام", "من الجدير بالذكر", "كما تعلم",
    "جداً", "للغاية", "بكل بساطة", "لا شك أن", "من المهم أن نلاحظ"
  ];

  var CONTRADICTIONS = [
    ["باختصار", "بالتفصيل"],
    ["لا تذكر", "اذكر"],
    ["بلا أمثلة", "أمثلة"],
    ["بلا مقدمات", "مقدمة طويلة"]
  ];

  var GENERIC_ROLES = ["مساعد", "خبير", "محلل", "معلّم", "معلم", "كاتب", "مصمم"];

  function includesAny(text, list) {
    var found = [];
    var s = String(text || "");
    list.forEach(function (word) {
      if (s.indexOf(word) !== -1) found.push(word);
    });
    return found;
  }

  function hasActionVerb(text) {
    var s = String(text || "");
    return ACTION_VERBS.some(function (v) { return s.indexOf(v) !== -1; });
  }

  function note(id, label, status, message, suggestion, fix) {
    return {
      id: id,
      label: label,
      status: status,
      message: message,
      suggestion: suggestion || "",
      fix: fix || null
    };
  }

  function countWords(text) {
    return String(text || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function analyze(input) {
    var data = input || {};
    var blocks = PF.composer.normalizeBlocks(data.blocks || {});
    var body = String(data.body == null ? "" : data.body);
    var tokens = PF.composer.estimateTokens(body);
    var notes = [];

    /* ١ — الدور */
    var role = blocks.role;
    if (!role) {
      notes.push(note(
        "role", "الدور", "fail",
        "لا يوجد دور واضح، وقد يخمّن النموذج المنظور المناسب.",
        "أضف دوراً يحدد الخبرة والمنظور، مثل: محلل استراتيجي خبير.",
        { block: "role", value: "محلل استراتيجي خبير" }
      ));
    } else if (role.length < 8) {
      notes.push(note(
        "role", "الدور", "warn",
        "الدور قصير وقد لا يوجّه النموذج بما يكفي.",
        "أضف تخصصاً أو خبرة: «مهندس برمجيات خبير في أنظمة الدفع».",
        null
      ));
    } else if (GENERIC_ROLES.indexOf(role.trim()) !== -1) {
      notes.push(note(
        "role", "الدور", "warn",
        "الدور عام جداً ولا يحدد مجال الخبرة.",
        "استبدله بدور مركّب: «خبير تسويق نمو في الشركات الناشئة».",
        { block: "role", value: role.trim() + " متخصص في " + "{{المجال}}" }
      ));
    } else {
      notes.push(note("role", "الدور", "pass", "الدور واضح ومحدد.", ""));
    }

    /* ٢ — المهمة */
    if (!blocks.goal) {
      notes.push(note(
        "goal", "المهمة", "fail",
        "لا توجد مهمة محددة، وهذا أكبر سبب لنتيجة عامة.",
        "اكتب مهمة تبدأ بفعل: حلّل، اكتب، صمّم، قارن…",
        { block: "goal", value: "حلّل {{الموضوع}} لجمهور {{الجمهور}} وقدّم توصيات قابلة للتنفيذ." }
      ));
    } else if (!hasActionVerb(blocks.goal)) {
      notes.push(note(
        "goal", "المهمة", "warn",
        "المهمة لا تبدأ بفعل واضح، وقد تُفهم كموضوع لا كطلب.",
        "أعد صياغتها بفعل: «حلّل…»، «اكتب…»، «قارن…».",
        null
      ));
    } else if (blocks.goal.length < 25) {
      notes.push(note(
        "goal", "المهمة", "warn",
        "المهمة قصيرة وقد تترك تفاصيل مهمة للنموذج.",
        "أضف الجمهور والهدف والسياق في جملة واحدة.",
        null
      ));
    } else {
      notes.push(note("goal", "المهمة", "pass", "المهمة قابلة للقياس وتبدأ بفعل.", ""));
    }

    /* ٣ — القيود */
    if (!blocks.constraints.length) {
      notes.push(note(
        "constraints", "القيود", "fail",
        "لا توجد قيود، لذا قد يخترع النموذج أرقاماً أو يتجاوز الحدود.",
        "أضف قيدين على الأقل: ما يجب فعله وما يجب تجنّبه.",
        { block: "constraints", value: ["اذكر الافتراضات صراحة", "لا تخترع أرقاماً أو مصادر"] }
      ));
    } else if (blocks.constraints.length === 1) {
      notes.push(note(
        "constraints", "القيود", "warn",
        "قيد واحد قد لا يكفي لضبط المخرجات.",
        "أضف قيداً ثانياً يتعلق بالمصادر أو الطول أو النبرة.",
        { block: "constraints", value: blocks.constraints.concat(["لا تخترع أرقاماً أو مصادر"]) }
      ));
    } else {
      notes.push(note("constraints", "القيود", "pass", "القيود موجودة وواضحة.", ""));
    }

    /* ٤ — شكل الإخراج */
    if (!blocks.format) {
      notes.push(note(
        "format", "شكل الإخراج", "fail",
        "لم تحدد شكل الإخراج، وقد تحصل على نص يصعب استخدامه.",
        "حدّد الشكل: جدول، نقاط، خطوات، أو قالب محدد.",
        { block: "format", value: "نقاط مرتبة + جدول مقارنة + توصية نهائية" }
      ));
    } else if (includesAny(blocks.format, ["حسب الحاجة", "ما تراه", "أي شكل", "اي شكل"]).length) {
      notes.push(note(
        "format", "شكل الإخراج", "warn",
        "شكل الإخراج غامض ويترك القرار للنموذج.",
        "استبدله بشكل محدد: «٣ أقسام + جدول + قائمة خطوات».",
        null
      ));
    } else {
      notes.push(note("format", "شكل الإخراج", "pass", "شكل الإخراج محدد.", ""));
    }

    /* ٥ — معايير النجاح */
    if (!blocks.success.length) {
      notes.push(note(
        "success", "معايير النجاح", "warn",
        "لا توجد معايير تحكم جودة النتيجة.",
        "أضف معيارين قابلين للفحص، مثل: كل توصية مرتبطة بدليل.",
        { block: "success", value: ["كل توصية مرتبطة بدليل", "٣ بدائل على الأقل"] }
      ));
    } else {
      notes.push(note("success", "معايير النجاح", "pass", "توجد معايير نجاح قابلة للفحص.", ""));
    }

    /* ٦ — النبرة */
    if (!blocks.tone) {
      notes.push(note(
        "tone", "النبرة", "warn",
        "النبرة غير محددة، وقد تختلف بين الأقسام.",
        "أضف نبرة واحدة: احترافية، ودودة، مباشرة…",
        { block: "tone", value: "احترافية، مباشرة" }
      ));
    } else {
      notes.push(note("tone", "النبرة", "pass", "النبرة محددة.", ""));
    }

    /* ٧ — الأمثلة */
    if (!blocks.examples.length) {
      notes.push(note(
        "examples", "الأمثلة", "info",
        "لا توجد أمثلة (Few-shot)؛ هذا اختياري لكنه يثبّت الشكل.",
        "أضف مثالاً واحداً على المخرج المطلوب إن كان الشكل غير معتاد.",
        null
      ));
    } else {
      notes.push(note("examples", "الأمثلة", "pass", "توجد أمثلة تدعم الشكل المطلوب.", ""));
    }

    /* ٨ — الغموض */
    var vague = includesAny(body, VAGUE_WORDS);
    if (vague.length) {
      notes.push(note(
        "ambiguity", "الغموض", "warn",
        "توجد كلمات غامضة: " + vague.slice(0, 5).join("، ") + ".",
        "استبدل كل كلمة غامضة بمعيار أو مثال محدد.",
        { rewrite: "clarity" }
      ));
    } else {
      notes.push(note("ambiguity", "الغموض", "pass", "لا توجد كلمات غامضة بارزة.", ""));
    }

    /* ٩ — الحشو */
    var filler = includesAny(body, FILLER_WORDS);
    if (filler.length) {
      notes.push(note(
        "filler", "الحشو", "warn",
        "توجد عبارات حشو: " + filler.slice(0, 5).join("، ") + ".",
        "احذفها؛ كل جملة يجب أن تحمل معلومة أو تعليمات.",
        { rewrite: "filler" }
      ));
    } else {
      notes.push(note("filler", "الحشو", "pass", "لا يوجد حشو واضح.", ""));
    }

    /* ١٠ — التعارض */
    var conflicts = [];
    CONTRADICTIONS.forEach(function (pair) {
      if (body.indexOf(pair[0]) !== -1 && body.indexOf(pair[1]) !== -1) {
        conflicts.push(pair[0] + " / " + pair[1]);
      }
    });
    if (conflicts.length) {
      notes.push(note(
        "contradiction", "التعارض", "warn",
        "قد يوجد تعارض بين تعليمات: " + conflicts.join("، ") + ".",
        "احسم التعليمات المتعارضة أو اشرح متى يُستخدم كل خيار.",
        null
      ));
    } else {
      notes.push(note("contradiction", "التعارض", "pass", "لا تعارض واضح بين التعليمات.", ""));
    }

    /* ١١ — الطول */
    if (tokens === 0) {
      notes.push(note("length", "الطول", "fail", "النص فارغ.", "اكتب مهمة واحدة على الأقل.", null));
    } else if (tokens < 45) {
      notes.push(note(
        "length", "الطول", "warn",
        "البرومبت قصير جداً (" + tokens + " رمزاً تقديرياً) وقد يترك تفاصيل حاسمة.",
        "أضف الجمهور والقيود وشكل الإخراج.",
        null
      ));
    } else if (tokens > 1200) {
      notes.push(note(
        "length", "الطول", "warn",
        "البرومبت طويل (" + tokens + " رمزاً تقديرياً) وقد يشتت النموذج.",
        "احذف التكرار ووحد الأقسام المتشابهة.",
        null
      ));
    } else {
      notes.push(note(
        "length", "الطول", "pass",
        "الطول مناسب (" + tokens + " رمزاً تقديرياً).",
        ""
      ));
    }

    /* ١٢ — المتغيرات */
    var varNames = PF.variables.names(body);
    if (varNames.length) {
      notes.push(note(
        "variables", "المتغيرات", "info",
        "يوجد " + varNames.length + " متغيراً يحتاج ملء: " + varNames.slice(0, 6).join("، ") + ".",
        "املأ المتغيرات قبل النسخ أو أرسلها كما هي ليعرف النموذج أنها حقول.",
        { action: "variables" }
      ));
    } else {
      notes.push(note("variables", "المتغيرات", "pass", "لا توجد متغيرات معلّقة.", ""));
    }

    var score = 100;
    notes.forEach(function (n) {
      if (n.status === "fail") score -= 18;
      else if (n.status === "warn") score -= 7;
    });
    if (!body.trim()) score = 0;
    score = Math.max(0, Math.min(100, score));

    var label = score >= 85 ? "جاهز تقريباً" :
      score >= 65 ? "جيد مع تحسينات" :
      score >= 40 ? "يحتاج تحسيناً" : "ضعيف";

    var warnings = notes.filter(function (n) { return n.status === "warn" || n.status === "fail"; }).length;

    /* نعرض أهم ٥ ملاحظات كحد أقصى، مع إبقاء الدرجة محسوبة على الجميع. */
    var rank = { fail: 0, warn: 1, info: 2, pass: 3 };
    var ranked = notes.slice().sort(function (a, b) { return rank[a.status] - rank[b.status]; });
    var top = ranked.slice(0, 5);

    return {
      score: score,
      label: label,
      warnings: warnings,
      notes: top,
      allNotes: ranked,
      shown: top.length,
      totalNotes: notes.length,
      tokens: tokens,
      wordCount: countWords(body)
    };
  }

  PF.linter = {
    analyze: analyze,
    ACTION_VERBS: ACTION_VERBS,
    VAGUE_WORDS: VAGUE_WORDS,
    FILLER_WORDS: FILLER_WORDS
  };
})(typeof window !== "undefined" ? window : globalThis);
