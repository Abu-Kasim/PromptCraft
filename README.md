# PromptCraft ⚡

![PromptCraft](assets/promptcraft.jpg)

**PromptCraft** هو مساحة عمل محلية عربية لبناء وإدارة البرومبتات باحتراف — تعمل بدون إنترنت، بدون حسابات، وبدون مفاتيح API.

> الإصدار الحالي: **0.5.0**

## أبرز الميزات

- **المولّد (Forge):** بناء البرومبت من مكوّنات واضحة (الدور، المهمة، السياق، القيود، التنسيق...) مع معاينة مباشرة.
- **الورشة (Workbench):** معاينة، فحص جودة، إعادة صياغة، ومقارنة (Diff) بين اللقطات.
- **المكتبة:** بحث عربي ذكي، فلترة بالتصنيف/المستوى/اللغة، حفظ وتعديل البرومبتات المخصصة.
- **الحافظات المخصصة:** حفظ إعدادات/مسودات سريعة وإعادة استخدامها من الإعدادات.
- **نسخ وفتح:** نسخ البرومبت أو فتحه في منصات المحادثة المدعومة.
- **خصوصية كاملة:** البيانات تعمل محلياً داخل جهازك (LocalStorage/IndexedDB حسب المتصفح).

## التشغيل السريع

### 1) نسخة سطح المكتب (موصى بها)
شغّل الملف الجاهز:

```powershell
.\PromptCraft.exe
# أو تحديد منفذ
.\PromptCraft.exe --port 8787
```

- يفتح التطبيق كنافذة برنامج (WebView2) وليس تبويب متصفح خارجي.
- **متطلب:** [Microsoft Edge WebView2 Runtime](https://go.microsoft.com/fwlink/p/?LinkId=2124703) (غالباً مثبت مسبقاً على Windows 10/11).

### 2) نسخة الويب المحلية
يمكن تشغيل الواجهة مباشرة:

- افتح `index.html` بالنقر المزدوج، أو
- شغّل خادماً محلياً:

```powershell
python -m http.server 8787 --bind 127.0.0.1
# ثم افتح http://127.0.0.1:8787/index.html
```

## البناء من المصدر

### تطبيق سطح المكتب (.NET 10 / Windows)
المشروع موجود في `desktop-dotnet/`.

```powershell
dotnet build "desktop-dotnet\PromptCraft.App.csproj" -c Release

dotnet publish "desktop-dotnet\PromptCraft.App.csproj" `
  -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true `
  -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true `
  -o "desktop-dotnet\publish"
```

الناتج: `desktop-dotnet\publish\PromptCraft.exe`

### محرك Rust (اختياري/للتطوير)
يوجد محرك Rust في `src/` مع واجهة CLI.

```powershell
cargo check
cargo test
cargo build --release --bin promptcraft
```

> ملاحظة: بناء أهداف Rust على Windows (MSVC) قد يحتاج Visual Studio Build Tools + Windows SDK.

## اختصارات مفيدة

| الاختصار | الوظيفة |
|---|---|
| `Ctrl+K` | تركيز البحث/حقل الفكرة حسب العرض |
| `Ctrl+Shift+P` | إجراء البرومبت السريع |
| `Ctrl+S` | حفظ (حسب العرض الحالي) |
| `Ctrl+Shift+C` | نسخ سريع (حسب السياق) |
| `Esc` | إغلاق النوافذ/القوائم المفتوحة |

## بنية المشروع (مختصرة)

```text
PromptCraft/
├─ index.html                 # الواجهة الرئيسية
├─ styles.css                 # التنسيقات
├─ js/                        # منطق الواجهة (modules)
├─ data/                      # بيانات البذرة/الوصفات/التصنيفات
├─ desktop-dotnet/            # تطبيق سطح المكتب .NET (WebView2)
│  ├─ PromptCraft.App.csproj
│  ├─ Program.cs
│  └─ app.ico
├─ src/                       # محرك Rust
│  ├─ main.rs                 # CLI
│  ├─ desktop.rs             # مشغّل Rust (بديل)
│  ├─ engine.rs
│  └─ lib.rs
├─ Cargo.toml
└─ README.md
```

## الخصوصية

- يعمل محلياً بشكل افتراضي.
- لا يوجد تتبع أو إرسال تلقائي لبياناتك.
- بياناتك المخصصة تُحفظ في جهازك محلياً.

## المطور والتواصل

- **تطوير:** Abu Kasim
- **جيت هب:** https://github.com/Abu-Kasim
- **قناة التليجرام:** https://t.me/programs_edditing
- **المدونة الرسمية:** https://filefreesy.blogspot.com
- **كافة الروابط:** https://linktr.ee/abukasim
- **للتواصل المباشر:** https://t.me/Abu_Kasim

⭐ نجمة على المستودع تدعم استمرار التطوير.

## الترخيص

 الترخيص MIT (ما لم يُذكر خلاف ذلك في الملفات/التبعيات).