# GameZ 0.01 — خطوات التشغيل
1. Supabase > SQL Editor: شغّل `sql/schema.sql` مرة واحدة (على مشروع جديد).
2. Supabase > Authentication > Providers > Email: عطّل **Confirm email**.
3. Netlify: ارفع المجلد عبر Git أو `npx netlify-cli deploy --prod` بعد `npm install` (السحب والإفلات لا يشغّل الـ Functions).
4. متغيرات البيئة في Netlify (لا تضعها في الملفات):
   LIVEKIT_URL (يبدأ بـ wss://)، LIVEKIT_API_KEY، LIVEKIT_API_SECRET، SUPABASE_SERVICE_ROLE_KEY
5. LiveKit Cloud > Webhooks: أضف `https://موقعك.netlify.app/.netlify/functions/webhook` بنفس الـ API key.
   بدونه لا تُحسب حالة انقطاع الإنترنت أو إغلاق الصفحة مغادرةً.

## اختيارات مؤقتة لأمور لم تحسمها (أكّدها أو غيّرها)
- الدخول بالبريد وكلمة المرور (مواصفة 0.01).
- كلمة مرور الغرفة الخاصة منفصلة عن المعرّف.
- اسم المستخدم: 3-20 (a-z 0-9 _).
- التعديل بعد التسجيل: الصورة فقط.
- حد أقصى 5 غرف للمستخدم عند الإنشاء (حماية من الإغراق).
- العلم يظهر في صفحة حسابي فقط.
