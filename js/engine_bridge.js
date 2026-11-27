/* PromptCraft — جسر التوافق مع محرك Rust (engine.rs)
   يعرّف الهياكل وأنواع المطابقة لـ future WebAssembly integration.
   يعمل حالياً كتنفيذ JavaScript محض (Pure JS) لضمان عمل التطبيق
   المحلي بالكامل من دون إنترنت أو تبعيات خارجية.
   عند توفّر rustc/cargo وتُركّب المكتبة إلى wasm، يُصبح الجسر قادراً على
   استدعاء関数ات المحرك مباشرة.
*/

(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  /* ================= الأنواع enums المطابقة لـ Rust ================= */

  /// أنواع الميزات المتوافقة مع Rust engine Feature enum
  PF.bridge.Feature = {
    Prompt: "prompt",
    Image: "image",
    Video: "video",
    Check: "check",
    Rewrite: "rewrite"
  };

  /// التحقق منFeature القيمة
  PF.bridge.isFeature = function (value) {
    return Object.values(PF.bridge.Feature).includes(value);
  };

  /// مستويات العمق المتوافقة مع Rust engine Level enum
  PF.bridge.Level = {
    Simple: "simple",
    Advanced: "advanced",
    Expert: "expert"
  };

  /// التحقق منLevel القيمة
  PF.bridge.isLevel = function (value) {
    return Object.values(PF.bridge.Level).includes(value);
  };

  /// تسميات الميزات للعرض (متطابقة مع Rust labels)
  PF.bridge.featureLabels = {
    prompt: "برومبت عام",
    image: "برومبت صورة",
    video: "برومبت فيديو",
    check: "فحص برومبت",
    rewrite: "إعادة صياغة"
  };

  /// تسميات المستويات للعرض (متطابقة مع Rust labels)
  PF.bridge.levelLabels = {
    simple: "بسيط",
    advanced: "متقدم",
    expert: "خبير"
  };

  /* ================= مدخلات Rust PromptInput ================= */

  /// هيكل'entrée المتوافق مع rust::PromptInput
  PF.bridge.PromptInput = function (raw_idea, feature, mode, level, model) {
    this.raw_idea = String(raw_idea || "").trim();
    this.feature = String(feature || "prompt");
    this.mode = String(mode || "analytical");
    this.level = String(level || "advanced");
    this.model = String(model || "generic");

    /// التحقق من الصحة (validation)
    if (!this.raw_idea) {
      throw new Error("raw_idea is required");
    }
    if (!PF.bridge.isFeature(this.feature)) {
      console.warn("Unknown feature: " + this.feature + ", defaulting to 'prompt'");
      this.feature = "prompt";
    }
    if (!/^simple|advanced|expert$/.test(this.level)) {
      console.warn("Unknown level: " + this.level + ", defaulting to 'advanced'");
      this.level = "advanced";
    }
    /// النماذج المدعومة (يمكن توسيعها)
    var supportedModels = ["generic", "chatgpt", "claude", "gemini", "grok"];
    if (!supportedModels.includes(this.model.toLowerCase())) {
      console.warn("Unsupported model: " + this.model + ", defaulting to 'generic'");
      this.model = "generic";
    }
  };

  /// تحويل كائن JS إلى formato Rust PromptInput
  PF.bridge.PromptInput.fromJS = function (obj) {
    return new PF.bridge.PromptInput(
      obj.raw_idea,
      obj.feature,
      obj.mode,
      obj.level,
      obj.model
    );
  };

  /// تحويل من formato Rust إلى JS object
  PF.bridge.PromptInput.toJS = function (rustInput) {
    if (!rustInput) return {};
    return {
      raw_idea: rustInput.raw_idea,
      feature: rustInput.feature,
      mode: rustInput.mode,
      level: rustInput.level,
      model: rustInput.model
    };
  };

  /* ================= مخرجات Rust PromptOutput ================= */

  ///struktur salida المتوافق مع rust::PromptOutput
  PF.bridge.PromptOutput = function (formatted_prompt, estimated_tokens, feature_label, level_label, model_label) {
    this.formatted_prompt = String(formatted_prompt || "");
    this.estimated_tokens = Number(estimated_tokens) || 0;
    this.feature_label = String(feature_label || PF.bridge.featureLabels.prompt);
    this.level_label = String(level_label || PF.bridge.levelLabels.advanced);
    this.model_label = String(model_label || "generic");
  };

  /// تحويل من JS إلى formato Rust PromptOutput
  PF.bridge.PromptOutput.fromJS = function (jsOutput) {
    if (!jsOutput) {
      return new PF.bridge.PromptOutput("", 0, "", "", "");
    }
    return new PF.bridge.PromptOutput(
      jsOutput.formatted_prompt,
      jsOutput.estimated_tokens,
      jsOutput.feature_label,
      jsOutput.level_label,
      jsOutput.model_label
    );
  };

  /// تحويل من formato Rust إلى JS object
  PF.bridge.PromptOutput.toJS = function (rustOutput) {
    if (!rustOutput) return {};
    return {
      formatted_prompt: rustOutput.formatted_prompt,
      estimated_tokens: rustOutput.estimated_tokens,
      feature_label: rustOutput.feature_label,
      level_label: rustOutput.level_label,
      model_label: rustOutput.model_label
    };
  };

  /* ================= دالة generate_prompt المطابقة لـ Rust ================= */

  /// generate_prompt(input) مطابق لـ rust::generate_prompt(input: PromptInput) -> PromptOutput
  /// يعمل حالياً بتنفيذ JS محض؛ يمكن استبداله باستدعاء wasm لاحقاً.
  PF.bridge.generate_prompt = function (input) {
    // تحويل المدخلات إلى format داخلي
    var jsInput = PF.bridge.PromptInput.toJS(input);
    var rawIdea = jsInput.raw_idea;
    var feature = jsInput.feature;
    var mode = jsInput.mode;
    var level = jsInput.level;
    var model = jsInput.model;

    // استخدام المحرك JS الحالي إذا كان متاحاً
    var output = {};

    if (!rawIdea || !rawIdea.trim()) {
      output = new PF.bridge.PromptOutput("", 0, "", "", "");
      return output;
    }

    // ---- البدء في تشكيل البرومبت (matching Rust build_sections/logic) ----

    var featureLower = feature.toLowerCase();
    var levelLower = level.toLowerCase();
    var modeLower = mode.toLowerCase();
    var modelLower = model.toLowerCase();

    // déterminer le type de sortie بناءً على الميزة
    var sections = [];

    if (featureLower === PF.bridge.Feature.Image) {
      // Image feature generation
      var imageStyle = "";
      if (modeLower === "code") {
        imageStyle = "رسم تقني نظيف بخطوط حادة وخلفية داكنة وألوان محدودة";
      } else if (modeLower === "marketing") {
        imageStyle = "تصوير منتجات تجاري بإضاءة استوديو ناعمة وخلفية نظيفة وألوان دافئة";
      } else if (modeLower === "creative") {
        imageStyle = "تصوير سينمائي فني بإضاءة درامية وعمق ميداني ضحل وألوان غنية";
      } else if (modeLower === "educational") {
        imageStyle = "رسم توضيحي تعليمي مسطح بألوان هادئة وتباين واضح وتسميات مقروءة";
      } else {
        imageStyle = "تصوير وثائقي واقعي بإضاءة طبيعية متوازنة وتفاصيل دقيقة";
      }

      sections = [
        { key: "role", title: "الدور", body: "أنت مصمم بصري خبير ومهندس برومبتات صور، تحوّل الفكرة إلى وصف بصري دقيق وقابل للتنفيذ." },
        { key: "task", title: "الموضوع", body: rawIdea }
      ];

      if (levelLower === PF.bridge.Level.Simple) {
        sections.push({
          key: "style", title: "الأسلوب", body: imageStyle
        });
        sections.push({
          key: "format", title: "الإطار", body: "نسبة 16:9، جودة عالية، بدون نص أو علامات مائية."
        });
      } else {
        // Advanced/Expert
        sections.push({
          key: "style", title: "الأسلوب البصري", body: [
            imageStyle,
            "الإضاءة: إضاءة ناعمة موجهة مع ظلال محسوبة.",
            "التكوين: قاعدة الأثلاث، نقطة تركيز واحدة واضحة.",
            "الكاميرا: عدسة 50mm بفتحة f/1.8 وعمق ميداني ضحل."
          ].join("\n")
        });

        sections.push({
          key: "negative", title: "عناصر مستبعدة", body: "ضبابية، تشويه الوجوه، أطراف زائدة، نص غير مقروء، علامة مائية، شعارات، ضوضاء بصرية."
        });

        sections.push({
          key: "format", title: "الإطار", body: "نسبة 16:9، دقة عالية، تفاصيل واقعية، بدون إطارات أو حدود."
        });

        if (levelLower === PF.bridge.Level.Expert) {
          var moodLine = "لوحة ألوان: متسقة مع مزاج " + (PF.bridge.mode_mood || mode_mood(modeLower));
          sections.push({
            key: "mood", title: "المزاج والألوان", body: [
              moodLine,
              "التدرّج اللوني: تصحيح لوني موحّد بين بداية اللقطة ونهايتها.",
              "العمق: مقدمة ومتوسطة وخلفية واضحة في كل لقطة."
            ].join("\n")
          });

          sections.push({
            key: "quality", title: "معايير الجودة", body: [
              "تفاصيل حادة في نقطة التركيز وتدرّج ناعم خارجها.",
              "تباين كافٍ ليبقى العنصر الرئيسي مقروءاً في نسخة مصغّرة.",
              "لا عناصر مشتّتة على حواف الإطار.",
              "الوصف بصري بالكامل: بلا أفعال أو تعليمات مجرّدة."
            ].join("\n")
          });
        }
      }
    } else if (featureLower === PF.bridge.Feature.Video) {
      // Video feature generation
      var videoStyle = "";
      if (modeLower === "code") {
        videoStyle = "عرض تقني منظّم بانتقالات حادة ولقطات شاشة";
      } else if (modeLower === "marketing") {
        videoStyle = "إعلان قصير سريع الإيقاع بلقطات منتج مقرّبة وانتقالات سلسة";
      } else if (modeLower === "creative") {
        videoStyle = "سرد سينمائي بحركة كاميرا انسيابية وإضاءة درامية";
      } else if (modeLower === "educational") {
        videoStyle = "شرح تعليمي واضح بلقطات ثابتة ورسوم متحركة بسيطة";
      } else {
        videoStyle = "لقطات توثيقية هادئة مع حركة كاميرا بطيئة";
      }

      sections = [
        { key: "role", title: "الدور", body: "أنت مخرج سينمائي ومهندس برومبتات فيديو، تحوّل الفكرة إلى مشهد قابل للتصوير بوصف دقيق للحركة والكاميرا." },
        { key: "task", title: "المشهد", body: rawIdea }
      ];

      if (levelLower === PF.bridge.Level.Simple) {
        sections.push({
          key: "style", title: "الأسلوب", body: videoStyle
        });
        sections.push({
          key: "format", title: "الإطار", body: "مدة 5–8 ثوانٍ، نسبة 16:9، 24 إطاراً في الثانية."
        });
      } else {
        sections.push({
          key: "style", title: "الأسلوب والحركة", body: [
            videoStyle,
            "الإضاءة: إضاءة طبيعية متسقة عبر اللقطات.",
            "حركة الكاميرا: حركة واحدة واضحة فقط (تتبع أو تقريب بطيء).",
            "الإيقاع: تصاعد هادئ ينتهي بلقطة ثابتة."
          ].join("\n")
        });

        sections.push({
          key: "negative", title: "عناصر مستبعدة", body: "اهتزاز الكاميرا، تغيّر ملامح الوجه، أطراف زائدة، نص على الشاشة، علامة مائية، انتقالات مقطوعة."
        });

        sections.push({
          key: "format", title: "الإطار", body: "مدة 5–8 ثوانٍ، نسبة 16:9، 24 إطاراً في الثانية، بلا صوت أو بموسيقى خافتة."
        });

        if (levelLower === PF.bridge.Level.Expert) {
          var moodLine = "لوحة ألوان: متسقة مع مزاج " + (PF.bridge.mode_mood || mode_mood(modeLower));
          sections.push({
            key: "mood", title: "المزاج والألوان", body: [
              moodLine,
              "التدرّج اللوني: تصحيح لوني موحّد بين بداية اللقطة ونهايتها.",
              "العمق: مقدمة ومتوسطة وخلفية واضحة في كل لقطة."
            ].join("\n")
          });

          sections.push({
            key: "quality", title: "معايير الجودة", body: [
              "استمرارية بصرية: لا قفزات في الإضاءة أو الملابس أو الموقع.",
              "حركة واحدة مفهومة بدل حركات متعددة متزاحمة.",
              "لا نص مولّد داخل الصورة؛ النص يُضاف في المونتاج.",
              "لقطة أولى تحمل المعنى كاملاً حتى بدون صوت."
            ].join("\n")
          });
        }
      }
    } else if (featureLower === PF.bridge.Feature.Check) {
      // Check/Review feature
      var roleText = "أنت خبير في هندسة الأوامر ومراجعة البرومبتات، ومتخصص في " + (modeDomain(modeLower) || mode_domain(modeLower) || "هندسة البرمجيات") + ". مهمتك تقييم البرومبت لا تنفيذه.";

      sections = [
        { key: "role", title: "الدور", body: roleText },
        { key: "task", title: "البرومبت المراد فحصه", body: rawIdea }
      ];

      if (levelLower === PF.bridge.Level.Simple) {
        sections.push({
          key: "format", title: "تنسيق التقرير", body: "اذكر أهم ثلاث نقاط قوة، ثم ثلاث نقاط ضعف، ثم ثلاثة تعديلات جاهزة للنسخ."
        });
      } else {
        sections.push({
          key: "constraints", title: "القيود", body: [
            "لا تنفّذ البرومبت ولا تجب عنه؛ افحصه فقط.",
            "كن Specific: أشر إلى الجملة موضع الملاحظة.",
            "رتّب الملاحظات من الأكثر تأثيراً إلى الأقل.",
            "لا تخترع معلومات غير موجودة في البرومبت."
          ].join("\n")
        });

        sections.push({
          key: "format", title: "تنسيق التقرير", body: [
            "قسم نقاط القوة، ثم قسم نقاط الضعف.",
            "لكل ضعف: السبب + التعديل الجاهز للنسخ.",
            "اختم بأهم ثلاثة تعديلات مرتبة بالأثر."
          ].join("\n")
        });

        if (levelLower === PF.bridge.Level.Expert) {
          sections.push({
            key: "quality", title: "معايير التقييم", body: [
              "وضوح الدور: هل يحدد البرومنت من يتكلم ومن يخاطب؟",
              "تحديد المهمة: هل المطلوب واحد وقابل للقياس؟",
              "القيود: هل تمنع المخرجات غير المرغوبة صراحةً؟",
              "التنسيق: هل شكل الإخراج محدد بلا لبس؟",
              "اكتمال السياق: هل كل ما يحتاجه المنفّذ موجود؟"
            ].join("\n")
          });

          sections.push({
            key: "notes", title: "الإخراج الإضافي", body: [
              "أعطِ درجة من 10 لكل معيار ثم درجة كلية.",
              "أعد كتابة البرومنت المحسّن كاملاً داخل كتلة نصية في نهاية التقرير.",
              "اذكر أهم سؤال واحد يحتاج صاحب البرومنت إجابته."
            ].join("\n")
          });
        }
      }
    } else if (featureLower === PF.bridge.Feature.Rewrite) {
      // Rewrite feature
      var rewriteRole = "أنت محرر لغوي محترف، ومتخصص في " + (modeDomain(modeLower) || mode_domain(modeLower) || "هندسة البرمجيات") + ". تحافظ على المعنى وتزيل الحشو وتوضح الفكرة.";

      sections = [
        { key: "role", title: "الدور", body: rewriteRole },
        { key: "task", title: "النص الأصلي", body: rawIdea }
      ];

      sections.push({
        key: "constraints", title: "القيود", body: [
          "حافظ على المعنى والأرقام والأسماء كما هي.",
          "لا تضف معلومات أو ادعاءات غير موجودة.",
          "احذف الحشو والتكرار.",
          "اجعل الجملة الأولى تحمل الفكرة الأساسية."
        ].join("\n")
      });

      if (levelLower === PF.bridge.Level.Simple) {
        sections.push({
          key: "format", title: "تنسيق الإخراج", body: "اكتب النسخة المحسّنة فقط، دون شرح."
        });
      } else {
        sections.push({
          key: "format", title: "تنسيق الإخراج", body: [
            "النسخة المحسّنة أولاً.",
            "ثم قائمة قصيرة بأهم التغييرات ولماذا."
          ].join("\n")
        });

        if (levelLower === PF.bridge.Level.Expert) {
          var toneLine = "نبرة موحّدة تناسب " + (modeDomain(modeLower) || mode_domain(modeLower) || "هندسة البرمجيات");
          sections.push({
            key: "quality", title: "معايير الجودة", body: [
              "نفس المعنى بنسبة 100% وبعدد كلمات أقل أو مساوٍ.",
              toneLine,
              "لا جملة تتجاوز 20 كلمة بلا ضرورة.",
              "كل مصطلح تقني مستخدم بدقة أو مُعرّف."
            ].join("\n")
          });

          sections.push({
            key: "notes", title: "الإخراج الإضافي", body: [
              "قدّم نسختين: رسمية مختصرة، وودّية مبسّطة.",
              "اذكر ما حُذف ولماذا في نقاط قصيرة.",
              "لا تتجاوز 20% زيادة في الطول عن الأصل."
            ].join("\n")
          });
        }
      }
    } else {
      // Default: Prompt feature (the main/common case)
      sections = promptFeatureSections(rawIdea, modeLower, levelLower);
    }

    // Render sections to formatted prompt (matching Rust render_sections logic)
    var formattedPrompt = sections.map(function (s) {
      return "### " + s.title + "\n" + s.body;
    }).join("\n\n");

    // تقدير الرموز (matching Rust estimate_tokens logic: ~3.5 chars per token for mixed Arabic/English)
    var tokens = 0;
    if (formattedPrompt.trim()) {
      // Arabic chars count toward half the rate of Latin chars
      var arabicChars = (formattedPrompt.match(/[\u0600-\u06FF]/g) || []).length;
      var otherChars = formattedPrompt.length - arabicChars;
      tokens = Math.max(1, Math.ceil(arabicChars / 2.2 + otherChars / 3.8));
    }

    // بناء المخرجات
    var featureLabel = PF.bridge.featureLabels[featureLower] || featureLower;
    var levelLabel = PF.bridge.levelLabels[levelLower] || levelLower;
    var modelLabel = model.charAt(0).toUpperCase() + model.slice(1) || "Generic";

    output = new PF.bridge.PromptOutput(
      formattedPrompt,
      tokens,
      featureLabel,
      levelLabel,
      modelLabel
    );

    return output;
  };

  /* ================= دوال مساعدة داخلية ================= */

  /// نظام تحديد المزاج (matching Rust mode_mood)
  function mode_mood(mode) {
    var moods = {
      code: "تقني ومنظّم",
      marketing: "مشرق وحيوي",
      creative: "دراماتيكي وعاطفي",
      educational: "ودود وبسيط"
    };
    return moods[mode] || "هادئ ورصين";
  }

  /// نظام تحديد domaine (matching Rust mode_domain)
  function mode_domain(mode) {
    var domains = {
      code: "هندسة البرمجيات",
      marketing: "التسويق ونمو الأعمال",
      creative: "الكتابة الإبداعية والسرد",
      educational: "التعليم والتبسيط"
    };
    return domains[mode] || "تحليل البيانات والاستراتيجيات";
  }

  /// Formation des sections pour la fonctionnalité Prompt (matching Rust build_sections Prompt)
  function promptFeatureSections(rawIdea, mode, level) {
    var role;
    if (mode === "code") {
      role = "أنت مهندس برمجيات خبير يكتب كوداً نظيفاً وآمناً وقابلاً للصيانة";
    } else if (mode === "marketing") {
      role = "أنت خبير تسويق استراتيجي متمرّس في نمو الأعمال وفهم الجمهور وصياغة الرسائل المقنعة";
    } else if (mode === "creative") {
      role = "أنت كاتب إبداعي محترف possesses a captivating style and smooth flow, capable of building scenarios and images.";
    } else if (mode === "educational") {
      role = "أنت معلّم خبير يبسّط المفاهيم ويوضح الأفكار بأسلوب تدريجي واضح يناسب مستوى المتلقي";
    } else {
      role = "أنت محلل خبير ومتخصص في تفكيك المشكلات ودراسة البيانات واستخلاص الاستنتاجات المدعومة بالأدلة.";
    }

    var sections = [
      { key: "role", title: "الدور", body: role },
      { key: "task", title: "المهمة", body: rawIdea }
    ];

    if (level === PF.bridge.Level.Simple) {
      sections.push({
        key: "format", title: "تنسيق الإخراج", body: "أجب بإيجاز في نقاط واضحة، وابدأ بالنتيجة مباشرة."
      });
      return sections;
    }

    // Advanced level
    sections.push({
      key: "constraints", title: "القيود", body: [
        "كن محدّداً، واستند إلى معلومات قابلة للتحقق.",
        "ابدأ بالنتيجة ثم الشرح، دون مقدمات طويلة.",
        "اذكر الافتراضات المهمة صراحةً عند وجودها.",
        "لا تكرر السؤال ولا تعتذر بلا داعٍ."
      ].join("\n")
    });

    sections.push({
      key: "format", title: "تنسيق الإخراج", body: [
        "عنوان مختصر، ثم نقاط مرتبة، ثم خلاصة في سطر واحد.",
        "استخدم لغة عربية واضحة، و عرّف أي مصطلح تقني عند أول ذكر."
      ].join("\n")
    });

    if (level === PF.bridge.Level.Expert) {
      sections.push({
        key: "quality", title: "معايير الجودة", body: [
          "كل توصية مرتبطة بسبب أو دليل صريح.",
          "تغطية الحالة الأساسية وحالتين حدّيتين على الأقل.",
          "تمييز واضح بين الحقائق والافتراضات والتقديرات.",
          "لا ادعاءات مطلقة بلا تحفّظ أو شرط."
        ].join("\n")
      });

      sections.push({
        key: "checklist", title: "قائمة التحقق الذاتي", body: [
          "هل أجبت عن المهمة كما طُلبت حرفياً؟",
          "هل كل رقم أو ادعاء مسند؟",
          "هل حُذف الحشو والتكرار؟",
          "هل الخلاصة قابلة للتنفيذ فوراً?"
        ].join("\n")
      });
    }

    return sections;
  }

  /* ================= التصدير ================= */

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PF.bridge;
  }
})(typeof window !== "undefined" ? window : globalThis);