# بنك الأسئلة الجامعي

مشروع موقع لجمع وتصنيف الأسئلة الجامعية السابقة حسب الدكتور، المادة، السنة أو الفصل الدراسي. يسمح للطلبة برفع الأسئلة بدون تسجيل دخول، ولا يتم نشرها إلا بعد موافقة المشرف (أدمن).

## التقنيات المستخدمة (مجانية بالكامل)

- **الواجهة الأمامية:** HTML / CSS / JavaScript (static)
- **قاعدة البيانات والتخزين والمصادقة:** [Supabase](https://supabase.com) (خطة مجانية)
- **استضافة الموقع:** [GitHub Pages](https://pages.github.com) أو [Netlify](https://netlify.com) أو [Vercel](https://vercel.com) (مجاناً)

## هيكل الملفات

```
index.html        # الواجهة الرئيسية (تصفح الأسئلة + رفع سؤال)
admin.html        # لوحة تحكم المشرف (تسجيل دخول + اعتماد/رفض الأسئلة)
style.css         # التنسيقات
app.js            # منطق الواجهة الرئيسية
admin.js          # منطق لوحة المشرف
supabase-config.js # إعدادات ربط Supabase (يحتاج تعديل)
README.md         # هذا الملف
```

## الخطوة الأولى: إعداد Supabase (قاعدة بيانات مجانية)

1. أنشئ حساباً مجانياً في [supabase.com](https://supabase.com).
2. أنشئ مشروعاً جديداً (New Project).
3. من لوحة التحكم انتقل إلى **SQL Editor** وأنفذ الكود التالي لإنشاء جدول الأسئلة وسياسات الأمان:

```sql
-- جدول الأسئلة
create table questions (
  id uuid default gen_random_uuid() primary key,
  doctor text not null,
  subject text not null,
  year text not null,
  title text not null,
  description text,
  file_url text,
  file_name text,
  uploader_name text,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

-- فهرس لتسريع الاستعلامات
create index idx_questions_status on questions(status);
create index idx_questions_created_at on questions(created_at desc);

-- تفعيل مستوى أمان الصفوف (RLS)
alter table questions enable row level security;

-- أي شخص زائر يمكنه قراءة الأسئلة المعتمدة فقط
create policy "Public can view approved questions"
  on questions for select
  using (status = 'approved');

-- أي شخص زائر يمكنه إدخال سؤال جديد (يكون بحالة انتظار تلقائياً)
create policy "Public can insert pending questions"
  on questions for insert
  with check (status = 'pending');

-- فقط المستخدم المسجل دخول (المشرف) يمكنه قراءة جميع الأسئلة وتعديل حالتها
create policy "Authenticated can manage all questions"
  on questions for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
```

### جدول رموز الدخول (Access Codes)

أضف هذا الكود في **SQL Editor** أيضًا لإنشاء جدول رموز الدخول التي يتعين على الزائر إدخالها قبل دخول الموقع:

```sql
-- جدول رموز الدخول
create table access_codes (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  max_uses integer default 1,
  used_count integer default 0,
  is_active boolean default true,
  expires_at timestamptz,
  created_at timestamptz default now(),
  created_by text
);

create index idx_access_codes_code on access_codes(code);
create index idx_access_codes_active on access_codes(is_active);

alter table access_codes enable row level security;

-- أي شخص يمكنه التحقق من صحة الرموز النشطة والصالحة فقط
create policy "Public can validate access codes"
  on access_codes for select
  using (is_active and used_count < max_uses and (expires_at is null or expires_at > now()));

-- فقط المشرف المسجل دخول يمكنه إدارة الرموز
create policy "Authenticated can manage access codes"
  on access_codes for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
```

## بوابة رمز الدخول

عند زيارة `index.html` سيُطلب من كل زائر إدخال رمز دخول قبل عرض المحتوى. بعد إدخال رمز صالح، يتم منح الوصول لجلسة المتصفح الحالية (sessionStorage) وتُحتسب استخدامة واحدة من الرمز.

إدارة الرموز تتم من لوحة المشرف (`admin.html`) عبر تبويب **"إدارة رموز الدخول"** حيث يمكن للمشرف:
- توليد رمز جديد (أو ترك الحقل فارغاً لتوليد رمز تلقائياً)
- تحديد أقصى عدد استخدامات للرمز
- تعيين تاريخ انتهاء صلاحية
- تفعيل/تعطيل أو حذف الرموز

4. من القائمة الجانبية اذهب إلى **Storage** وأنشئ سلة (Bucket) باسم `question-files` واجعلها **Public** بحيث يمكن للزوار عرض الملفات المرفوعة.

5. من القائمة الجانبية اذهب إلى **Authentication > Users** وأنشئ مستند مشرف (Add User) ببريد إلكتروني وكلمة مرور ستستخدمها للدخول إلى لوحة التحكم.

6. من لوحة المشروع انسخ:
   - **Project URL** (تحت Settings > API)
   - **anon public** key (تحت Settings > API)

الصقهما في ملف `supabase-config.js`:

```js
const SUPABASE_URL = 'https://your-project-ref.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
```

## الخطوة الثانية: تشغيل الموقع محلياً

يمكنك فتح ملف `index.html` مباشرة في المتصفح للتجربة، لكن لرفع الملفات وعمل قاعدة البيانات يجب رفع المشروع على استضافة وتمرير إعدادات Supabase الصحيحة.

## الخطوة الثالثة: النشر والاستضافة المجانية

### خيار أ: GitHub Pages (موصى به)

1. أنشئ مستودعاً (Repository) جديداً على GitHub.
2. ارفع ملفات المشروع إلى المستودع.
3. من إعدادات المستودع (Settings > Pages) فعّل GitHub Pages واختر الفرع `main` أو `master`.
4. سيصبح موقعك متاحاً على الرابط `https://اسم-المستخدم.github.io/اسم-المستودع/`.

### خيار ب: Netlify

1. ارفع مجلد المشروع إلى [Netlify Drop](https://app.netlify.com/drop) أو اربطه بمستودع GitHub.
2. سيُعطى لك رابط موقع مجاني فوراً.

### خيار ج: Vercel

1. اربط مستودع GitHub بـ [Vercel](https://vercel.com) أو ارفع الملفات عبر Vercel CLI.
2. سيُنشأ موقعك برابط مجاني.

## كيفية استخدام الموقع

### للطلاب (زوار الموقع)
- انتقل إلى الصفحة الرئيسية لعرض الأسئلة المعتمدة.
- استخدم الفلاتر (الدكتور، المادة، السنة/الفصل) أو مربع البحث.
- اضغط "رفع سؤال" من القائمة العلوية، filled البيانات، واختيارياً رفع ملف (صورة/PDF)، ثم أرسل.
- السؤال يُرسل بحالة "انتظار الموافقة" ولا يظهر للجميع حتى يعتمد من المشرف.

### للمشرف (أدمن)
- انتقل إلى `admin.html` وسجل دخولك بالبريد وكلمة المرور التي أنشأتها في Supabase.
- في تبويب "الأسئلة قيد المراجعة" ستظهر الأسئلة المنتظرة.
- اضغط "موافقة" لنشر السؤال للجميع، أو "رفض" لحذفه من النشر.
- تبويب "جميع الأسئلة" يعرض كل الحالات مع إحصائيات.

## ملاحظات أمنية

- لا تضع مفتاح Supabase `service_role` في المتصفح؛ استخدم فقط `anon` key مثل ما هو في الملف.
- 모든 العمليات الحساسة (اعتماد/رفض) محمية بسياسات RLS ولا يمكن تنفيذها إلا من مستخدم مصادق عبر Supabase Auth.
- يمكن تحسين المشروع لاحقاً بإضافة تبويب إدارة المستخدمين، وتعليقات على الأسئلة،と評ناج للQuestions.

## الترخيص

مفتوح للمشاركات التعليمية.