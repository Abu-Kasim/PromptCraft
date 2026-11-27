use serde::{Deserialize, Serialize};

/* ------------------------------------------------------------------ */
/* المدخلات والمخرجات                                                  */
/* ------------------------------------------------------------------ */

/// مدخلات مولّد البرومبت.
#[derive(Debug, Clone, Deserialize)]
pub struct PromptInput {
    pub raw_idea: String,
    #[serde(default = "default_feature")]
    pub feature: String,
    #[serde(default = "default_mode")]
    pub mode: String,
    #[serde(default = "default_level")]
    pub level: String,
    #[serde(default = "default_model")]
    pub model: String,
}

/// مخرجات مولّد البرومبت.
#[derive(Debug, Serialize)]
pub struct PromptOutput {
    pub formatted_prompt: String,
    pub estimated_tokens: usize,
    pub feature_label: String,
    pub level_label: String,
    pub model_label: String,
}

fn default_feature() -> String {
    "prompt".to_string()
}

fn default_mode() -> String {
    "analytical".to_string()
}

fn default_level() -> String {
    "advanced".to_string()
}

fn default_model() -> String {
    "generic".to_string()
}

/* ------------------------------------------------------------------ */
/* التعدادات                                                           */
/* ------------------------------------------------------------------ */

/// أنواع المخرجات التي يدعمها سجل الميزات.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Feature {
    Prompt,
    Image,
    Video,
    Check,
    Rewrite,
}

impl Feature {
    pub fn parse(value: &str) -> Feature {
        match value {
            "image" => Feature::Image,
            "video" => Feature::Video,
            "check" => Feature::Check,
            "rewrite" => Feature::Rewrite,
            _ => Feature::Prompt,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Feature::Prompt => "برومبت عام",
            Feature::Image => "برومبت صورة",
            Feature::Video => "برومبت فيديو",
            Feature::Check => "فحص برومبت",
            Feature::Rewrite => "إعادة صياغة",
        }
    }
}

/// مستويات العمق الثلاثة.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Level {
    Simple,
    Advanced,
    Expert,
}

impl Level {
    pub fn parse(value: &str) -> Level {
        match value {
            "simple" => Level::Simple,
            "expert" => Level::Expert,
            _ => Level::Advanced,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Level::Simple => "بسيط",
            Level::Advanced => "متقدم",
            Level::Expert => "خبير",
        }
    }
}

/* ------------------------------------------------------------------ */
/* المقاطع                                                             */
/* ------------------------------------------------------------------ */

/// مقطع واحد من البرومبت: مفتاح + عنوان + نص.
#[derive(Debug, Clone)]
pub struct Section {
    pub key: &'static str,
    pub title: &'static str,
    pub body: String,
}

fn sec(key: &'static str, title: &'static str, body: impl Into<String>) -> Section {
    Section {
        key,
        title,
        body: body.into(),
    }
}

fn bullets(items: &[&str]) -> String {
    items
        .iter()
        .map(|item| format!("- {item}"))
        .collect::<Vec<_>>()
        .join("\n")
}

/* ------------------------------------------------------------------ */
/* بيانات الأنماط                                                      */
/* ------------------------------------------------------------------ */

/// سياق الدور (system persona) حسب نوع البرومبت.
#[no_mangle]
pub fn role_for(mode: &str) -> &'static str {
    match mode {
        "analytical" => {
            "أنت محلل خبير ومتخصص في تفكيك المشكلات ودراسة البيانات واستخلاص الاستنتاجات المدعومة بالأدلة."
        }
        "code" => {
            "أنت مهندس برمجيات خبير ومختص في كتابة كود نظيف وآمن وقابل للصيانة، وتشرح قراراتك التقنية بإيجاز."
        }
        "marketing" => {
            "أنت خبير تسويق استراتيجي متمرّس في نمو الأعمال وفهم الجمهور وصياغة الرسائل المقنعة."
        }
        "creative" => {
            "أنت كاتب إبداعي محترف تمتلك أسلوباً مشوقاً وسلساً وقدرة على بناء الصور والمواقف."
        }
        "educational" => {
            "أنت معلّم خبير تبسّط المفاهيم وتوضح الأفكار بأسلوب تدريجي واضح يناسب مستوى المتلقي."
        }
        _ => "أنت محلل خبير ومتخصص في تفكيك المشكلات ودراسة البيانات واستخلاص الاستنتاجات المدعومة بالأدلة.",
    }
}

fn mode_domain(mode: &str) -> &'static str {
    match mode {
        "code" => "هندسة البرمجيات",
        "marketing" => "التسويق ونمو الأعمال",
        "creative" => "الكتابة الإبداعية والسرد",
        "educational" => "التعليم والتبسيط",
        _ => "تحليل البيانات والاستراتيجيات",
    }
}

fn mode_image_style(mode: &str) -> &'static str {
    match mode {
        "code" => "رسم تقني نظيف بخطوط حادة وخلفية داكنة وألوان محدودة",
        "marketing" => "تصوير منتجات تجاري بإضاءة استوديو ناعمة وخلفية نظيفة وألوان دافئة",
        "creative" => "تصوير سينمائي فني بإضاءة درامية وعمق ميداني ضحل وألوان غنية",
        "educational" => "رسم توضيحي تعليمي مسطح بألوان هادئة وتباين واضح وتسميات مقروءة",
        _ => "تصوير وثائقي واقعي بإضاءة طبيعية متوازنة وتفاصيل دقيقة",
    }
}

fn mode_video_style(mode: &str) -> &'static str {
    match mode {
        "code" => "عرض تقني منظّم بانتقالات حادة ولقطات شاشة",
        "marketing" => "إعلان قصير سريع الإيقاع بلقطات منتج مقرّبة وانتقالات سلسة",
        "creative" => "سرد سينمائي بحركة كاميرا انسيابية وإضاءة درامية",
        "educational" => "شرح تعليمي واضح بلقطات ثابتة ورسوم متحركة بسيطة",
        _ => "لقطات توثيقية هادئة مع حركة كاميرا بطيئة",
    }
}

fn mode_mood(mode: &str) -> &'static str {
    match mode {
        "code" => "تقني ومنظّم",
        "marketing" => "مشرق وحيوي",
        "creative" => "درامي وعاطفي",
        "educational" => "ودود وبسيط",
        _ => "هادئ ورصين",
    }
}

/// تسمية النموذج المعروضة.
#[no_mangle]
pub fn model_label(model: &str) -> &'static str {
    match model {
        "chatgpt" => "ChatGPT",
        "claude" => "Claude",
        "gemini" => "Gemini",
        "grok" => "Grok",
        _ => "عام",
    }
}

/* ------------------------------------------------------------------ */
/* سجل الميزات                                                         */
/* ------------------------------------------------------------------ */

/// يبني مقاطع البرومبت حسب الميزة والنمط ومستوى العمق.
pub fn build_sections(task: &str, feature: Feature, mode: &str, level: Level) -> Vec<Section> {
    let mut out: Vec<Section> = Vec::new();

    match feature {
        Feature::Prompt => {
            out.push(sec("role", "الدور", role_for(mode)));
            out.push(sec("task", "المهمة", task));

            if level == Level::Simple {
                out.push(sec(
                    "format",
                    "تنسيق الإخراج",
                    "أجب بإيجاز في نقاط واضحة، وابدأ بالنتيجة مباشرة.",
                ));
                return out;
            }

            out.push(sec(
                "constraints",
                "القيود",
                bullets(&[
                    "كن محدداً، واستند إلى معلومات قابلة للتحقق.",
                    "ابدأ بالنتيجة ثم الشرح، دون مقدمات طويلة.",
                    "اذكر الافتراضات المهمة صراحةً عند وجودها.",
                    "لا تكرر السؤال ولا تعتذر بلا داعٍ.",
                ]),
            ));

            out.push(sec(
                "format",
                "تنسيق الإخراج",
                bullets(&[
                    "عنوان مختصر، ثم نقاط مرتبة، ثم خلاصة في سطر واحد.",
                    "استخدم لغة عربية واضحة، وعرّف أي مصطلح تقني عند أول ذكر.",
                ]),
            ));

            if level == Level::Expert {
                out.push(sec(
                    "quality",
                    "معايير الجودة",
                    bullets(&[
                        "كل توصية مرتبطة بسبب أو دليل صريح.",
                        "تغطية الحالة الأساسية وحالتين حدّيتين على الأقل.",
                        "تمييز واضح بين الحقائق والافتراضات والتقديرات.",
                        "لا ادعاءات مطلقة بلا تحفّظ أو شرط.",
                    ]),
                ));
                out.push(sec(
                    "checklist",
                    "قائمة التحقق الذاتي",
                    bullets(&[
                        "هل أجبت عن المهمة كما طُلبت حرفياً؟",
                        "هل كل رقم أو ادعاء مسند؟",
                        "هل حُذف الحشو والتكرار؟",
                        "هل الخلاصة قابلة للتنفيذ فوراً؟",
                    ]),
                ));
            }
        }

        Feature::Image => {
            out.push(sec(
                "role",
                "الدور",
                "أنت مصمم بصري خبير ومهندس برومبتات صور، تحوّل الفكرة إلى وصف بصري دقيق وقابل للتنفيذ.",
            ));
            out.push(sec("task", "الموضوع", task));

            if level == Level::Simple {
                out.push(sec("style", "الأسلوب", mode_image_style(mode)));
                out.push(sec(
                    "format",
                    "الإطار",
                    "نسبة 16:9، جودة عالية، بدون نص أو علامات مائية.",
                ));
                return out;
            }

            let style_line = format!("الأسلوب: {}", mode_image_style(mode));
            out.push(sec(
                "style",
                "الأسلوب البصري",
                bullets(&[
                    style_line.as_str(),
                    "الإضاءة: إضاءة ناعمة موجهة مع ظلال محسوبة.",
                    "التكوين: قاعدة الأثلاث، نقطة تركيز واحدة واضحة.",
                    "الكاميرا: عدسة 50mm بفتحة f/1.8 وعمق ميداني ضحل.",
                ]),
            ));

            out.push(sec(
                "negative",
                "عناصر مستبعدة",
                "ضبابية، تشويه الوجوه، أطراف زائدة، نص غير مقروء، علامة مائية، شعارات، ضوضاء بصرية.",
            ));

            out.push(sec(
                "format",
                "الإطار",
                "نسبة 16:9، دقة عالية، تفاصيل واقعية، بدون إطارات أو حدود.",
            ));

            if level == Level::Expert {
                let mood_line = format!("المزاج: {}.", mode_mood(mode));
                out.push(sec(
                    "mood",
                    "المزاج والألوان",
                    bullets(&[
                        "لوحة ألوان: دافئة متوازنة مع لون مكمّل واحد للتباين.",
                        mood_line.as_str(),
                        "التفاصيل: ملمس واقعي للمواد مع حواف نظيفة.",
                    ]),
                ));
                out.push(sec(
                    "quality",
                    "معايير الجودة",
                    bullets(&[
                        "تفاصيل حادة في نقطة التركيز وتدرّج ناعم خارجها.",
                        "تباين كافٍ ليبقى العنصر الرئيسي مقروءاً في نسخة مصغّرة.",
                        "لا عناصر مشتّتة على حواف الإطار.",
                        "الوصف بصري بالكامل: بلا أفعال أو تعليمات مجرّدة.",
                    ]),
                ));
            }
        }

        Feature::Video => {
            out.push(sec(
                "role",
                "الدور",
                "أنت مخرج سينمائي ومهندس برومبتات فيديو، تحوّل الفكرة إلى مشهد قابل للتصوير بوصف دقيق للحركة والكاميرا.",
            ));
            out.push(sec("task", "المشهد", task));

            if level == Level::Simple {
                out.push(sec("style", "الأسلوب", mode_video_style(mode)));
                out.push(sec(
                    "format",
                    "الإطار",
                    "مدة 5–8 ثوانٍ، نسبة 16:9، 24 إطاراً في الثانية.",
                ));
                return out;
            }

            let style_line = format!("الأسلوب: {}", mode_video_style(mode));
            out.push(sec(
                "style",
                "الأسلوب والحركة",
                bullets(&[
                    style_line.as_str(),
                    "الإضاءة: إضاءة طبيعية متسقة عبر اللقطات.",
                    "حركة الكاميرا: حركة واحدة واضحة فقط (تتبع أو تقريب بطيء).",
                    "الإيقاع: تصاعد هادئ ينتهي بلقطة ثابتة.",
                ]),
            ));

            out.push(sec(
                "negative",
                "عناصر مستبعدة",
                "اهتزاز الكاميرا، تغيّر ملامح الوجه، أطراف زائدة، نص على الشاشة، علامة مائية، انتقالات مقطوعة.",
            ));

            out.push(sec(
                "format",
                "الإطار",
                "مدة 5–8 ثوانٍ، نسبة 16:9، 24 إطاراً في الثانية، بلا صوت أو بموسيقى خافتة.",
            ));

            if level == Level::Expert {
                let mood_line = format!("لوحة ألوان: متسقة مع مزاج {}.", mode_mood(mode));
                out.push(sec(
                    "mood",
                    "المزاج والألوان",
                    bullets(&[
                        mood_line.as_str(),
                        "التدرّج اللوني: تصحيح لوني موحّد بين بداية اللقطة ونهايتها.",
                        "العمق: مقدمة ومتوسطة وخلفية واضحة في كل لقطة.",
                    ]),
                ));
                out.push(sec(
                    "quality",
                    "معايير الجودة",
                    bullets(&[
                        "استمرارية بصرية: لا قفزات في الإضاءة أو الملابس أو الموقع.",
                        "حركة واحدة مفهومة بدل حركات متعددة متزاحمة.",
                        "لا نص مولّد داخل الصورة؛ النص يُضاف في المونتاج.",
                        "لقطة أولى تحمل المعنى كاملاً حتى بدون صوت.",
                    ]),
                ));
            }
        }

        Feature::Check => {
            let role = format!(
                "أنت خبير في هندسة الأوامر ومراجعة البرومبتات، ومتخصص في {}. مهمتك تقييم البرومبت لا تنفيذه.",
                mode_domain(mode)
            );
            out.push(sec("role", "الدور", role));
            out.push(sec("task", "البرومبت المراد فحصه", task));

            if level == Level::Simple {
                out.push(sec(
                    "format",
                    "تنسيق التقرير",
                    "اذكر أهم ثلاث نقاط قوة، ثم ثلاث نقاط ضعف، ثم ثلاثة تعديلات جاهزة للنسخ.",
                ));
                return out;
            }

            out.push(sec(
                "constraints",
                "القيود",
                bullets(&[
                    "لا تنفّذ البرومبت ولا تجب عنه؛ افحصه فقط.",
                    "كن محدداً: أشر إلى الجملة موضع الملاحظة.",
                    "رتّب الملاحظات من الأكثر تأثيراً إلى الأقل.",
                    "لا تخترع معلومات غير موجودة في البرومبت.",
                ]),
            ));

            out.push(sec(
                "format",
                "تنسيق التقرير",
                bullets(&[
                    "قسم نقاط القوة، ثم قسم نقاط الضعف.",
                    "لكل ضعف: السبب + التعديل الجاهز للنسخ.",
                    "اختم بأهم ثلاثة تعديلات مرتبة بالأثر.",
                ]),
            ));

            if level == Level::Expert {
                out.push(sec(
                    "quality",
                    "معايير التقييم",
                    bullets(&[
                        "وضوح الدور: هل يحدد البرومبت من يتكلم ومن يخاطب؟",
                        "تحديد المهمة: هل المطلوب واحد وقابل للقياس؟",
                        "القيود: هل تمنع المخرجات غير المرغوبة صراحةً؟",
                        "التنسيق: هل شكل الإخراج محدد بلا لبس؟",
                        "اكتمال السياق: هل كل ما يحتاجه المنفّذ موجود؟",
                    ]),
                ));
                out.push(sec(
                    "notes",
                    "الإخراج الإضافي",
                    bullets(&[
                        "أعطِ درجة من 10 لكل معيار ثم درجة كلية.",
                        "أعد كتابة البرومبت المحسّن كاملاً داخل كتلة نصية في نهاية التقرير.",
                        "اذكر أهم سؤال واحد يحتاج صاحب البرومبت إجابته.",
                    ]),
                ));
            }
        }

        Feature::Rewrite => {
            let role = format!(
                "أنت محرر لغوي محترف، ومتخصص في {}. تحافظ على المعنى وتزيل الحشو وتوضح الفكرة.",
                mode_domain(mode)
            );
            out.push(sec("role", "الدور", role));
            out.push(sec("task", "النص الأصلي", task));

            out.push(sec(
                "constraints",
                "القيود",
                bullets(&[
                    "حافظ على المعنى والأرقام والأسماء كما هي.",
                    "لا تضف معلومات أو ادعاءات غير موجودة.",
                    "احذف الحشو والتكرار.",
                    "اجعل الجملة الأولى تحمل الفكرة الأساسية.",
                ]),
            ));

            if level == Level::Simple {
                out.push(sec(
                    "format",
                    "تنسيق الإخراج",
                    "اكتب النسخة المحسّنة فقط، دون شرح.",
                ));
                return out;
            }

            out.push(sec(
                "format",
                "تنسيق الإخراج",
                bullets(&[
                    "النسخة المحسّنة أولاً.",
                    "ثم قائمة قصيرة بأهم التغييرات ولماذا.",
                ]),
            ));

            if level == Level::Expert {
                let tone = format!("نبرة موحّدة تناسب {}.", mode_domain(mode));
                out.push(sec(
                    "quality",
                    "معايير الجودة",
                    bullets(&[
                        "نفس المعنى بنسبة 100% وبعدد كلمات أقل أو مساوٍ.",
                        tone.as_str(),
                        "لا جملة تتجاوز 20 كلمة بلا ضرورة.",
                        "كل مصطلح تقني مستخدم بدقة أو مُعرّف.",
                    ]),
                ));
                out.push(sec(
                    "notes",
                    "الإخراج الإضافي",
                    bullets(&[
                        "قدّم نسختين: رسمية مختصرة، وودّية مبسّطة.",
                        "اذكر ما حُذف ولماذا في نقاط قصيرة.",
                        "لا تتجاوز 20% زيادة في الطول عن الأصل.",
                    ]),
                ));
            }
        }
    }

    out
}

/* ------------------------------------------------------------------ */
/* العرض حسب النموذج المستهدف                                          */
/* ------------------------------------------------------------------ */

/// يحوّل المقاطع إلى صيغة النموذج المستهدف.
#[no_mangle]
pub fn render_sections(sections: &[Section], model: &str) -> String {
    if sections.is_empty() {
        return String::new();
    }

    let role = sections.iter().find(|s| s.key == "role");
    let task = sections.iter().find(|s| s.key == "task");
    let rest: Vec<&Section> = sections
        .iter()
        .filter(|s| s.key != "role" && s.key != "task")
        .collect();

    match model {
        "claude" => {
            let mut parts: Vec<String> = Vec::new();
            if let Some(role) = role {
                parts.push(format!("<system>\n{}\n</system>", role.body));
            }
            if let Some(task) = task {
                parts.push(format!("<task>\n{}\n</task>", task.body));
            }
            if !rest.is_empty() {
                let inner = rest
                    .iter()
                    .map(|s| format!("## {}\n{}", s.title, s.body))
                    .collect::<Vec<_>>()
                    .join("\n\n");
                parts.push(format!("<instructions>\n{inner}\n</instructions>"));
            }
            parts.join("\n\n")
        }
        "chatgpt" => sections
            .iter()
            .map(|s| format!("### {}\n{}", s.title, s.body))
            .collect::<Vec<_>>()
            .join("\n\n"),
        "gemini" => sections
            .iter()
            .map(|s| format!("**{}**\n{}", s.title, s.body))
            .collect::<Vec<_>>()
            .join("\n\n"),
        "grok" => sections
            .iter()
            .map(|s| format!("{}:\n{}", s.title, s.body))
            .collect::<Vec<_>>()
            .join("\n\n"),
        _ => sections
            .iter()
            .enumerate()
            .map(|(i, s)| format!("{}. {}:\n{}", i + 1, s.title, s.body))
            .collect::<Vec<_>>()
            .join("\n\n"),
    }
}

/// تقدير عدد الرموز من النص عبر ABI C.
/// يأخذ pointer إلى zero-terminated string ويرجع عدد الرموز.
#[no_mangle]
pub unsafe extern "C" fn estimate_tokens_c(text: *const u8) -> usize {
    if text.is_null() {
        return 0;
    }
    // قراءة النص حتى null terminator
    let mut count = 0;
    let mut i = 0;
    loop {
        let c = *text.offset(i);
        if c == 0 {
            break;
        }
        count += 1;
        i += 1;
    }
    // ~3.5 حرف لكل رمز للنص المختلط (عربي/إنجليزي)
    ((count as f64) / 3.5).ceil() as usize
}

/// تشكيل البرومبت النهائي حسب الميزة والنمط والمستوى والنموذج.
///Formation البرومبت النهائي حسب الميزة والنمط والمستوى والنموذج.
pub fn build_prompt(
    raw_idea: &str,
    feature: &str,
    mode: &str,
    level: &str,
    model: &str,
) -> String {
    let task = raw_idea.trim();
    if task.is_empty() {
        return String::new();
    }

    let sections = build_sections(task, Feature::parse(feature), mode, Level::parse(level));
    render_sections(&sections, model)
}

/// نقطة الدخول الموحّدة للمحرك.
#[no_mangle]
pub fn generate_prompt(input: PromptInput) -> PromptOutput {
    let feature = Feature::parse(&input.feature);
    let level = Level::parse(&input.level);

    let formatted_prompt = build_prompt(
        &input.raw_idea,
        &input.feature,
        &input.mode,
        &input.level,
        &input.model,
    );

    let ptr = formatted_prompt.as_ptr() as *const u8;

    PromptOutput {
        estimated_tokens: unsafe { estimate_tokens_c(ptr) },
        feature_label: feature.label().to_string(),
        level_label: level.label().to_string(),
        model_label: model_label(&input.model).to_string(),
        formatted_prompt,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(raw: &str, mode: &str, model: &str) -> PromptInput {
        PromptInput {
            raw_idea: raw.to_string(),
            feature: "prompt".to_string(),
            mode: mode.to_string(),
            level: "advanced".to_string(),
            model: model.to_string(),
        }
    }

    #[test]
    fn empty_idea_yields_empty_prompt() {
        let out = generate_prompt(input("   ", "analytical", "chatgpt"));
        assert_eq!(out.formatted_prompt, "");
        assert_eq!(out.estimated_tokens, 0);
    }

    #[test]
    fn chatgpt_uses_markdown_sections() {
        let out = generate_prompt(input("حلّل السوق", "analytical", "chatgpt"));
        assert!(out.formatted_prompt.contains("### الدور"));
        assert!(out.formatted_prompt.contains("### المهمة"));
        assert!(out.formatted_prompt.contains("حلّل السوق"));
    }

    #[test]
    fn claude_uses_xml_tags() {
        let out = generate_prompt(input("اكتب دالة", "code", "claude"));
        assert!(out.formatted_prompt.contains("<system>"));
        assert!(out.formatted_prompt.contains("<task>"));
        assert!(out.formatted_prompt.contains("</instructions>"));
    }

    #[test]
    fn every_mode_produces_a_role() {
        for mode in ["analytical", "code", "marketing", "creative", "educational"] {
            let out = generate_prompt(input("مهمة", mode, "generic"));
            assert!(out.formatted_prompt.contains("الدور:"));
        }
    }

    #[test]
    fn token_estimate_grows_with_text() {
        let short = unsafe { estimate_tokens_c("نص قصير".as_ptr() as *const u8) };
        let long_utf8 = "نص طويل ".repeat(50);
        let long = unsafe { estimate_tokens_c(long_utf8.as_ptr() as *const u8) };
        assert!(short < long);
    }

    #[test]
    fn every_feature_and_level_produces_output() {
        let features = ["prompt", "image", "video", "check", "rewrite"];
        let levels = ["simple", "advanced", "expert"];
        let models = ["chatgpt", "claude", "gemini", "grok", "generic"];

        for feature in features {
            for level in levels {
                for model in models {
                    let text = build_prompt("أفكار لمكتبة صغيرة", feature, "marketing", level, model);
                    assert!(!text.is_empty(), "فارغ: {feature}/{level}/{model}");
                    assert!(!text.contains("undefined"));
                }
            }
        }
    }

    #[test]
    fn deeper_levels_produce_longer_prompts() {
        let simple = build_prompt("حلّل السوق", "prompt", "analytical", "simple", "chatgpt");
        let advanced = build_prompt("حلّل السوق", "prompt", "analytical", "advanced", "chatgpt");
        let expert = build_prompt("حلّل السوق", "prompt", "analytical", "expert", "chatgpt");

        assert!(simple.len() < advanced.len());
        assert!(advanced.len() < expert.len());
    }

    #[test]
    fn features_are_distinct() {
        let prompt = build_prompt("مكتبة صغيرة", "prompt", "marketing", "advanced", "chatgpt");
        let image = build_prompt("مكتبة صغيرة", "image", "marketing", "advanced", "chatgpt");
        let video = build_prompt("مكتبة صغيرة", "video", "marketing", "advanced", "chatgpt");
        let check = build_prompt("مكتبة صغيرة", "check", "marketing", "advanced", "chatgpt");
        let rewrite = build_prompt("مكتبة صغيرة", "rewrite", "marketing", "advanced", "chatgpt");

        assert_ne!(prompt, image);
        assert_ne!(image, video);
        assert_ne!(video, check);
        assert_ne!(check, rewrite);
        assert!(image.contains("الإطار"));
        assert!(video.contains("المشهد"));
        assert!(check.contains("فحصه فقط"));
        assert!(rewrite.contains("النص الأصلي"));
    }
}
