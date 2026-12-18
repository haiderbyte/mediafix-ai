# MediaFix AI

تطبيق Expo/React Native مفتوح المصدر لتنظيم تنزيل الوسائط العامة من منصات متعددة، مع فحص للرابط ومساعد ذكي لإصلاح أخطاء التنزيل.

## ما يفعله الإصدار الأول

- يميز المنصة من الرابط ويرفض المصادر الأخرى. تشمل القائمة YouTube وInstagram وTikTok وFacebook وX/Twitter وReddit وTwitch وSoundCloud وPinterest وSnapchat وVimeo وDailymotion وStreamable وMixcloud.
- يتيح اختيار فيديو أو صوت.
- يستخدم `yt-dlp` و`ffmpeg` عبر الخادم عند توفرهما.
- يصنف أخطاء الخصوصية، حدود المعدل، الروابط غير المدعومة وغياب الأدوات.
- يدعم قواعد محلية، وManus، وأي مزود OpenAI-compatible، وOllama محليًا. تبقى مفاتيح المزود على الخادم ولا توضع داخل التطبيق.
- يظهر في قائمة مشاركة Android ويستقبل الرابط أو النص ويضعه تلقائيًا في شاشة التنزيل.
- يدعم BYOK من شاشة الإعدادات: Groq وOpenAI وOpenRouter وTogether وFireworks وDeepSeek وMistral وxAI وCerebras وSambaNova وOpenAI-compatible وOllama وLM Studio، مع حفظ المفتاح في SecureStore وإرسال طلب الإصلاح مباشرة من الجهاز.
- يحفظ سجلًا محليًا على الجهاز.

## تشغيل الخادم محليًا

```bash
python3 -m pip install --user --upgrade "yt-dlp[default]"
sudo apt-get install ffmpeg
# yt-dlp الحالي يحتاج JavaScript runtime كاملًا لـ YouTube؛ Node 22+ أو Deno 2.3+
# Node موجود عادة مع مشروع MediaFix، ويمكن استخدام Deno بدلًا منه.
pnpm install
pnpm check
pnpm dev
```

## إعداد الذكاء الاصطناعي

الافتراضي هو الإصلاح بالقواعد المحلية. لتفعيل مزود على الخادم، استخدم متغيرات البيئة التالية دون وضعها في Expo أو APK:

```bash
# Manus المدمج
MEDIAFIX_AI_PROVIDER=manus
MANUS_API_URL=https://...
MANUS_API_KEY=...

# أي API متوافق مع OpenAI
MEDIAFIX_AI_PROVIDER=openai-compatible
AI_API_URL=https://provider.example/v1
AI_API_KEY=...
AI_MODEL=اسم-النموذج

# Ollama محلي
MEDIAFIX_AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434/v1
OLLAMA_MODEL=llama3.2
```

إذا كان `MEDIAFIX_AI_PROVIDER=auto` أو غير مضبوط، يختار الخادم Manus ثم OpenAI-compatible ثم Ollama عند توفر الإعدادات.

ومن داخل التطبيق يمكن تفعيل BYOK من **الإعدادات → مزوّد الذكاء الاصطناعي**. اختر المزود، ألصق مفتاحك، واترك النموذج على `auto` ثم اضغط **جلب النماذج واختيار الأنسب**. يقرأ التطبيق النماذج المتاحة لحسابك من endpoint المزود، يستبعد النماذج غير المناسبة لمحادثة إصلاح الأخطاء، ويختار نموذجًا عامًا مناسبًا؛ ويمكنك اختيار نموذج يدويًا من القائمة. المفتاح لا يُرسل إلى خادم MediaFix ولا يدخل حزمة APK؛ وفي Android يُحفظ عبر SecureStore المرتبط بالجهاز. لا تشارك المفتاح أو تضعه في Git.

## مشاركة الروابط وبناء Android

تمت إضافة `expo-share-intent` مع config plugin. بعد تثبيت الاعتماديات، ابنِ Development Client أو APK عبر EAS/Android؛ لا تعمل المشاركة الأصلية داخل Expo Go. عند اختيار MediaFix AI من قائمة المشاركة، يملأ التطبيق الرابط في شاشة التنزيل، ثم يمكنك فحصه يدويًا قبل بدء التنزيل.

في بيئة Manus Mobile استخدم أوامر `api` و`metro` المعرفة مسبقًا بدل تشغيل `pnpm dev` كعملية واحدة.

## الاستخدام المسؤول

التطبيق لا يتجاوز DRM أو تسجيل الدخول أو الحسابات الخاصة. استخدمه فقط مع المحتوى العام الذي تملك حق تنزيله أو الذي تسمح شروط المنصة بتنزيله. نجاح التنزيل يعتمد على تغييرات المنصات وتوفر `yt-dlp`.

## مراحل لاحقة مقترحة

- رفع ملفات خاصة إلى التخزين.
- طوابير معالجة FFmpeg.
- تنقية الصوت، القص، الترجمة والتلخيص بعد موافقة المستخدم.
- اختبارات موصلات منفصلة لكل منصة.
