# HANDOVER — Nest Electro — تسليم المشروع للمهندس التالي

> **لمن هذا الملف:** المهندس الذي سيكمل العمل على `kerolles2003/Nest_Electro` بعدي (Gemini).
> **الأساس:** `main` @ `3a017074` (merge PR #7) — كل ادعاء في هذا الملف مبني على هذا الـ commit ما لم يُذكر غير ذلك.
> **التاريخ:** 2026-12-08.
> **اللغة:** العربية، والمصطلحات التقنية والمسارات والأوامر بالإنجليزية كما هي في الكود.
> **القاعدة الذهبية:** أي رقم أو ادعاء هنا معه مسار ملف أو أمر كدليل. ما لم أستطع التحقق منه مكتوب عليه **UNVERIFIED** مع السبب. ما تم إخفاؤه أخطر من الاعتراف به.

## 0. الخلاصة التنفيذية — اقرأ هذا أولاً

- **المشروع:** متجر إلكترونيات (مكونات: ESP32، Arduino، حساسات — وليس إلكترونيات استهلاكية) للطلاب الجامعيين. Monorepo واحد: `apps/api` (NestJS + MongoDB)، `apps/storefront` (Next.js)، `apps/admin` (Next.js)، `apps/mobile` (Flutter)، و`packages/*` مشتركة.
- **الحالة الحقيقية:** الكود يبني ويشتغل، والـ API مكتمل بنسبة كبيرة (كتالوج + سلة + checkout + طلبات + مدفوعات يدوية + أدمن). لكن **الإنتاج = 0% جاهزية** حتى الآن: لا staging، لا production DB، لا مراقبة، لا gateway دفع أونلاين (قرار مقصود من المالك)، ولا APK اتبنى على CI أبدًا.
- **التصحيح الأهم في هذا الملف (اقرأه قبل أي شيء):** الافتراض أن **PR #8 "اتصلح" غير صحيح**. PR #8 مفتوح ولم يُدمج، والـ CI ما زال أحمر على آخر كوميت فيه (`a1ce713`, فحص 06:11 EET 7 ديسمبر 2026، run #16): الـ Transaction gate يفشل على نفس الـ 3 اختبارات في `test/users/addresses.spec.ts` بخطأ `read ECONNRESET` وبدون stack trace (1514 ناجح / 3 فاشل / 15 متخطَّى من 1532). التفاصيل الكاملة في §1.4. لا تدمج PR #8 على أنه "أخضر".
- **فرع واحد فقط على GitHub هو `main`** (كان اسمه `flutter-app`؛ أُعيدت تسميته وجُعل default، وحُذف الـ main القديم — نموذج Replit — والفروع الزائدة، وأُغلق PR #4 بدون دمج). هذا وفق ملاحظة التحديث أعلى `docs/status/REPO_STATUS_REPORT.md` (2026-12-06) وكلام المالك؛ **لم أتحقق أنا شخصيًا من قائمة الفروع عبر الـ API — UNVERIFIED**.
- **عمل كثير موجود فقط على فروع محلية غير مدموجة** (انظر §1.5): إعادة تصميم الأدمن + إكمال الكتالوج + تدقيق معماري للواجهات + إصلاح الـ blockers — كلها موثقة ومختبرة لكنها **ليست على `main`**، وأي قرار باستكمالها أو تجاهلها لك أنت والمالك.
- **قيد النقل:** التوصيلة (connector) تستطيع إنشاء فروع وفتح PRs، لكنها **لا تستطيع رفع ملفات** (403 على `POST /git/trees` رغم أن صلاحيات الـ App صحيحة). نقل الكود يتم عبر `git bundle` من جهاز المالك. التفاصيل في §5.4.

---

## 1. ما تم بناؤه — مرحلة بمرحلة

### 1.1 الخلفية: مصدر الحقيقة

- المشروع بدأ كنموذج Replit (Supabase + Vite) ثم انتقل إلى الـ monorepo الحالي (Next.js + NestJS + MongoDB). الـ commit الأول لكليهما بنفس التاريخ (2026-05-01) لكن بلا commits مشتركة — تاريخان متوازيان، والـ monorepo هو التطور الأحدث والأكمل. (الدليل: `docs/status/REPO_STATUS_REPORT.md` §1.1؛ الملفات القديمة `artifacts/` و`lib/` و`.replit` كانت ما تزال في `flutter-app` وقت التدقيق — تحقق من وجودها على `main` قبل الحذف.)
- **المالك هو المهندس الوحيد وصاحب القرار.** كل دمج يتم منه شخصيًا؛ لا تدمج PRs بنفسك إلا بتعليم صريح منه.

### 1.2 الـ API والويب — الجلسات 1–9 (2026-11-21/22، فرع `muse/autonomous-engineering`)

ما تم (الدليل: `MUSE_FINAL_ADVERSARIAL_AUDIT.md`، `MUSE_RELEASE_READINESS_REPORT.md`، `MUSE_TEST_EVIDENCE.md` — كلها على `main`):

- **إصلاحات الدفع والأمان:** إصلاح DI في الـ bootstrap (A01)؛ تحديث المنتجات داخل transaction (A05/A06)؛ بناء Wallet/InstaPay API + واجهة؛ إصلاح تجديد الجلسة (F01)؛ **PAY-1 فصل الصلاحيات**: الأدمن لا يستطيع اعتماد أو رفض إثبات دفع لطلب أنشأه هو نفسه — 403 من الـ backend بدون mutation، والمحاولة المرفوضة قابلة للتدقيق (الدليل: `apps/api/src/modules/orders/application/payment-verification.service.ts:107-141`)؛ **PAY-3 fail-closed**: طلبات Wallet/InstaPay **لا تدخل** الشحن/التنفيذ قبل أن يصبح الدفع `PAID` (الدليل: `apps/api/src/modules/orders/application/order-lifecycle.service.ts:421-479`، الخطأ `PAYMENT_REQUIRED_BEFORE_FULFILMENT`)؛ COD يدخل التنفيذ قبل التحصيل، ولا يصبح `PAID` إلا عند تأكيد استلام النقد مع `DELIVERED`.
- **أمان Server Actions:** تدقيق 37 action + 2 route handlers في الأدمن — كلها PASS (الدليل: `MUSE_SERVER_ACTIONS_AUTHORIZATION_AUDIT.md`).
- **الكتالوج:** 34 منتجًا في الـ seed (الدليل: `apps/api/src/database/seed/catalog.seed-data.ts`)؛ ثم في الجلسة 7 أُضيف 26 منتجًا عبر الـ import فأصبح **60 منتجًا، 15 فئة، 9 علامات** — لكن انتبه: الـ 26 الإضافية والـ 60 صورة **بيانات بيئة وليست في git** (انظر §2.5).
- **إمكانية الوصول:** آخر فحص axe سجّل **0 مخالفات** على 26 تركيبة صفحة/حالة (desktop + mobile) في ذلك الوقت (الدليل: `MUSE_AUTONOMOUS_TEST_EVIDENCE.md`).
- **أدوات:** `pnpm --filter api media:reconcile` (تقرير فقط — وجد 384 ملف يتيم / ~478 MB في الـ demo وقتها، ولم يحذف شيئًا؛ قرار الحذف D-09 معلق).
- **النتائج المسجلة وقتها:** آخر تشغيل Jest كامل على ذلك الفرع: 77/78 suite، 1517/1532 test، 0 فشل (الدليل: `MUSE_AUTONOMOUS_TEST_EVIDENCE.md`). هذه الأرقام من نوفمبر 2026 — أعد التشغيل بنفسك؛ لا تعتبرها أرقام اليوم.
- **قرار الدمج وقتها:** "merge RECOMMENDED (owner performs it), production NO" (الدليل: `MUSE_RELEASE_READINESS_REPORT.md`).

### 1.3 تطبيق Flutter — المراحل 0–10 (2026-11-27/28، فرع `flutter-app` ثم `main`)

ما تم (الدليل: `apps/mobile/REPORT.md`، `apps/mobile/DECISIONS.md` (D-01…D-41)، `apps/mobile/API_GAPS.md`):

| المرحلة | ما تم |
|---|---|
| 0 Recon | خريطة الشاشات (`apps/mobile/SCREENS.md`) + فجوات الـ API (`apps/mobile/API_GAPS.md`، G1–G9) |
| 1 Scaffold | `flutter create`، org `com.nestelectro`، Android + iOS + web، Riverpod 2 + go_router + dio + freezed/json_serializable، ثيم من ألوان المتجر، i18n عربي (افتراضي، RTL) + إنجليزي |
| 2 Core | عميل dio + interceptors + تعيين الأخطاء على envelope الـ API + `flutter_secure_storage` + refresh، موديلات من OpenAPI |
| 3 Auth | تسجيل/دخول/خروج/نسيان كلمة المرور؛ حد التسجيل 3/ساعة يُعالج بلطف |
| 4 Catalogue | رئيسية + فئات + قائمة منتجات (بحث/فلترة/ترتيب/pagination) + تفاصيل المنتج مع معرض صور |
| 5 Cart & checkout | سلة ضيف محلية + سلة خادم، عناوين، عرض سعر (`POST /cart/preview`)، وضع طلب بمفتاح Idempotency؛ المدفوعات يدوية فقط (COD/Wallet/InstaPay) — لا gateway SDK |
| 6 Account | ملف شخصي، سجل الطلبات/التفاصيل (إلغاء + إعادة إرسال إثبات الدفع)، عناوين، wishlist محلية فقط |
| 7 Polish | حالات فارغ/تحميل/خطأ، pull-to-refresh، cache للصور، إمكانية وصول، فحص RTL، أيقونة مؤقتة |
| 8 Quality | اختبارات وحدات للـ repositories/notifiers + widget tests + اختبار تكامل واحد (تصفح ← سلة ← checkout ضد mocks) + workflow `mobile.yml` |
| 9 Wrap-up | `apps/mobile/README.md` + `apps/mobile/REPORT.md` |
| 10 Hardening | إصلاح الـ stuck-spinner في 7 مسارات تحميل؛ خطوط مضمّنة (8 ملفات TTF، ~352 KB) وإزالة `google_fonts`؛ إصلاح تباين الوضع الداكن (#64748B → #94A3B8، من 3.90:1 إلى 7.24:1)؛ اختبار حمل 20→50→100 مستخدم متزامن (انظر §2.6 للتحفظات) |

- **البوابات النهائية المسجلة:** `flutter analyze` نظيف؛ `flutter test` **163/163**؛ `flutter build web` ينجح (الدليل: `apps/mobile/REPORT.md`). **تناقض موثق:** `apps/mobile/README.md` ما زال يقول "148 tests" — قديم، لم يُحدَّث بعد المرحلة 10. لم أُعد تشغيل الاختبارات بنفسي في هذه المهمة — **UNVERIFIED على هذا الـ commit من جانبي**.
- **خريطة المسارات الفعلية:** الـ router فيه **24 مسارًا** (`apps/mobile/lib/src/core/routing/app_router.dart`)، بينما `SCREENS.md` يقول 22 و`REPORT.md` يقول 20 — الأرقام الثلاثة مختلفة؛ اعتمد الـ router كمصدر حقيقة.
- **ما لم يُنجز في المراحل 0–10:** الأيقونة الحقيقية (مؤقتة)؛ بناء iOS (يحتاج Mac)؛ بناء APK على CI (لم يحدث أبدًا)؛ `ProductListController` ما زال يمسك `ApiException` فقط في التحميلات (نفس فئة الـ stuck-spinner، متبقٍّ واحد)؛ لا إشعارات push؛ لا checkout للضيوف؛ الـ wishlist والمدونة mock/placeholder (التفاصيل في §2).

### 1.4 PR #8 — Transaction gate (مفتوح، غير مدموج، والـ CI ما زال أحمر)

هذا هو العمل الجاري الآن. **لا تعتبره منتهيًا.**

- **الفرع:** `fix/transaction-gate` → `main`، الرأس `a1ce713c4`. **الحالة:** open، `merged: false` (تحققت عبر الـ API في 2026-12-08).
- **الكوميتات الثلاثة على الفرع:**
  1. `4eeeae3` — إزالة خطوتي `Seed the catalogue` و`Create the indexes` من `.github/workflows/ci.yml`. السبب المثبت بالتكرار: خطوة الـ seed نفسها تنشئ قاعدة `nest_electronics_ci` على الـ replica set، وحارس الـ Jest (`apps/api/src/database/testing/scratch-database.ts`، `ensureCleanScratchDatabase`) يرفض العمل على سيرفر فيه قواعد غير test — فيفشل في `globalSetup` قبل أي اختبار. الخطوتان أُضيفتا بعد وجود الحارس أصلًا، وافتراضهما قديم لأن `globalSetup` يزرع قاعدة الـ scratch بنفسه الآن.
  2. `edde781` — نقل `@img/sharp-wasm32` من `optionalDependencies` إلى `dependencies` في `apps/api/package.json` + `pnpm-lock.yaml` (كـ optional كان pnpm يتخطاه بصمت فيفشل الـ WASM probe بـ `ERR_DLOPEN_FAILED`)، وإضافة `NODE_OPTIONS: --max-old-space-size=4096` على job الـ gate (ذروة الـ heap المقاسة ~1,915 MB مقابل حد Node الافتراضي ~2 GB؛ بالحد الافتراضي كان الـ run يقع OOM exit 134 بعد 76/77 suite).
  3. `a1ce713` — `network_mode: host` على سيرفس mongo في `docker-compose.ci.yml` (إزالة hop الـ published-port forwarding، مع `--bind_ip 127.0.0.1` بدل `--bind_ip_all` لأسباب أمنية — انظر §3.5) + خطوة `Capture MongoDB logs on failure` في `ci.yml`.
- **نتائج الـ CI على الفرع (من فحوصات PR #8):**
  - على `4eeeae3`: الـ 6 checks الأخرى خضراء؛ الـ Transaction gate فشل — 3 اختبارات `addresses.spec.ts` بـ `read ECONNRESET` + 3 اختبارات `sharp-backend.spec.ts` بـ `ERR_DLOPEN_FAILED` (1511/1532).
  - على `edde781`: الـ sharp اختفى والـ OOM اختفى؛ بقي 3 اختبارات `addresses.spec.ts` بـ `read ECONNRESET` (1514/1532، 76/77 suite).
  - على `a1ce713` (run #16، 06:11 EET 7 ديسمبر 2026، https://github.com/kerolles2003/Nest_Electro/actions/runs/47741976512): **ما زال أحمر — نفس الـ 3 اختبارات بالضبط، نفس الخطأ، بدون stack trace** (1514/1532). تغيير الـ host networking لم يغيّر شيئًا، فـ **نظرية Docker published-port forwarding غالبًا خاطئة**. وخطوة التقاط اللوجات لم تفد: اللوج الملتقط يقف عند الـ startup فقط (03:23:27) ولا يوجد `docker ps` output — لا دليل من السيرفر وقت الفشل.
- **ما تم استبعاده بالتجربة المحلية (11 run خضراء):** إصدار MongoDB ‏(8.0.12 و8.0.20)؛ سيرفر طازة؛ ترتيب الـ suite؛ churn الـ healthcheck؛ الـ burst نفسه؛ الـ heap والـ sharp؛ كود التطبيق (مسار العناوين `updateOne`s ذرية من غير transactions؛ `maxPoolSize` 100؛ نفس نمط الـ 8-way في `test/cart/cart.spec.ts` ينجح في الـ CI). صفر socket errors محليًا في كل التجارب.
- **المطلوب منك:** إيجاد سبب الـ ECONNRESET في الـ CI من دليل جديد، لا من تخمين محلي. الأفكار التي لم تُجرَّب بعد: قراءة لوج الـ run الفاشل كاملًا عبر المتصفح (الـ API يعيد 403 على endpoint اللوجات من الـ sandbox)؛ فحص ما إذا كانت الخطوة `Prove the topology has a PRIMARY` أو `docker exec` تؤثر؛ فحص إعدادات اتصال الـ driver (timeouts/pool) تحت ظروف الـ CI بالذات. **لا تلمس الاختبارات الثلاثة ولا تقلل الـ concurrency إلا بموافقة صريحة من المالك** — هذا قيد سجله المالك، وتقليل الـ concurrency يُضعف التغطية.

### 1.5 عمل موجود فقط على فروع محلية غير مدموجة — ليس على `main`

هذه الأعمال بُنيت وتحققت منها لكنها لم تصل إلى `main` أبدًا. لا تدّعِ أنها موجودة في المنتج، ولا تتجاهلها — القرار بشأنها للمالك:

| الفرع (محلي فقط، في `~/workspace/audits/Nest_Electro_full`) | ماذا فيه | الحالة |
|---|---|---|
| `muse/autonomous-hardening` @ `ae0e27f` | الجلسة 9: أول تشغيل Jest نظيف كامل (77/78 suite، 1517/1532)، إصلاح 500 في إنشاء المنتج/الفئة/العلامة، إصلاح lint المتجر، فحص axe موسّع 0 مخالفات على 26 تركيبة، أداة media reconcile | مكتمل وموثق (`MUSE_AUTONOMOUS_FINAL_REPORT.md` — لكن انتبه: نسخة من تقارير `MUSE_AUTONOMOUS_*` موجودة على `main` أيضًا؛ الفرع نفسه غير مدموج) |
| `muse/frontend-architecture-hardening` @ `1bc050c` | تدقيق معماري للواجهات: 39 finding (P0 ×6، P1 ×16، P2 ×11، P3 ×6)؛ إزالة 20 cast من نوع `(supabase as any)` في الأدمن؛ توحيد الـ CSP؛ type-check صارم؛ 126 اختبار regression جديد للواجهات؛ ثم مهمة تحقق مستقلة صححت 3 ادعاءات في التقرير (انظر §9) | مكتمل؛ diff المقاس: 181 ملفًا، ‎+7982/−2581 مقابل `muse/autonomous-hardening` |
| `muse/frontend-final-blockers` @ `4de81b1` (كود HEAD `050b5f1`) | حل blockers: حذف ملفات `loading.tsx` الثلاثة في الأدمن فحُلّت مشكلة CSP **بدون تغيير نص السياسة** (D-14 أُغلق)؛ المدونة ترد 200 مع إشعار "غير متاحة" بدل 500؛ كل البوابات خضراء (Jest واجهات 140 + E2E متجر 105/105 + E2E أدمن 37/37) | مكتمل؛ diff المقاس: 196 ملفًا، ‎+9556/−2599 مقابل `muse/autonomous-hardening`. **المتبقي المفتوح منه:** فجوة الـ proxy في `/admin` (انظر §2.4 — تحتاج تحققًا حيًا)؛ قرار المدونة الحقيقي D-07؛ تأكيد `pnpm install` الحقيقي على جهاز حقيقي |

- **ملف واحد مقصود أنه غير ملتزم به (untracked):** `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` في جذر نسخة العمل المحلية — لا ت stage/commit/discard له إلا بقرار من المالك.
- **ملفات الـ bundle في `~/workspace/`** (`nest-electro-*.bundle`) هي وسيلة النقل فقط — لا تستخرجها ولا تعالجها في الـ sandbox (انظر §5.4).

### 1.6 ما تم بعد التدقيقين — PR #5 وPR #7 (مدموجان)

- **PR #5** (`audit/repo-status-report` → `main`، `4cc9c07`): تقريرا التدقيق `docs/status/REPO_STATUS_REPORT.md` و`docs/status/FLUTTER_AUDIT.md` على `main`.
- **PR #7** (`fix/mobile-release-config` → `main`، `1d0c55c`، merge `3a017074`): إصلاح P0s إصدار Flutter التي وجدها `FLUTTER_AUDIT.md`:
  - إضافة صلاحية `INTERNET` إلى `apps/mobile/android/app/src/main/AndroidManifest.xml` (كانت في debug/profile فقط).
  - الـ release يفشل عند البدء إن بُني بدون `--dart-define=API_BASE_URL=...` (الدليل: `apps/mobile/lib/src/core/config/api_config.dart`، `ensureConfiguredFor`).
  - التوقيع يقرأ `android/key.properties` (متجاهَل في git مع `*.jks`)، ويعود لمفتاح الـ debug مع تحذير Gradle عند غيابه (الدليل: `apps/mobile/android/app/build.gradle.kts`).
  - **على المالك إكمال التوقيع:** توليد `upload.jks` عبر keytool + إنشاء `apps/mobile/android/key.properties` + نسخة احتياطية من الـ `.jks` وكلمات المرور خارج الريبو.
- **ما لم يُصلح بعد من التدقيقين:** `mobile-apk.yml` لم يعمل أبدًا على CI (انظر §5.3)؛ ثغرات `pnpm audit` الـ 123 (انظر §2.7)؛ الـ Transaction gate (PR #8، §1.4).

### 1.7 ما خُطط له ولم يُنفذ إطلاقًا

- **العربية/RTL للمتجر:** لم تُنفذ (انظر §7).
- **ترحيل coupons/reviews إلى الـ API:** لم يُنفذ — الأدمن ما زال يقرأ Supabase (انظر §3.4).
- **بيئة staging / production DB / نسخ احتياطي / مراقبة:** لم تُنفذ.
- **فاتورة PDF:** لا يوجد module أو مولّد (الدليل: `docs/status/REPO_STATUS_REPORT.md` §1.5 — تحقق بنفسك بـ `grep -ri invoice apps/api/src`).
- **إشعارات حالة الطلب + outbox/retry للبريد:** لم تُنفذ.
- **ترقية حزم Flutter** (riverpod 2→3، go_router 14→أحدث، freezed 2→3): تقرير فقط مطلوب من المالك قبل أي تنفيذ — **اسأله أولًا**.
- **CI على كل الفروع** (workflows ما زالت تشير لفروع محذوفة — انظر §5.1).

---

## 2. مشاكل معروفة واختصارات — قائمة الصراحة

كل ما يلي موجود في الكود أو موثق في تقارير على `main`، وليس تخمينًا. إن أخفيت شيئًا من هنا فستدفع ثمنه لاحقًا.

### 2.1 Mock / placeholder / stub

| الشيء | الحالة على `main` | الدليل |
|---|---|---|
| المدونة (متجر) | `/blog` و`/blog/[slug]` ما زالا يقرآن **Supabase** وليس الـ API، ويعرضان **خمس صور مكسورة**؛ مؤجلة لـ Phase 8 | `apps/storefront/src/app/blog/page.tsx:59`؛ `apps/storefront/src/lib/services.ts`؛ `docs/status/REPO_STATUS_REPORT.md` §1.5 |
| المدونة (موبايل) | لا repository أصلًا — المساران يؤديان إلى `PlaceholderScreen(label: 'blog')` / `('blog-post')` | `apps/mobile/lib/src/core/routing/app_router.dart:234,239` |
| صفحة التواصل (موبايل) | `PlaceholderScreen(label: 'contact')` | `app_router.dart:246` |
| صفحة التواصل (متجر) | النموذج موجود مع تحقق client-side، لكن عند الإرسال يفتح بريد الزائر نفسه عبر `mailto:` — **لا يوجد backend لرسائل التواصل**؛ السلوك الحالي صريح (لا يدّعي الإرسال). قناة المالك المختارة هي WhatsApp (D-16/D-06) ورقمها لم يُسلَّم بعد | `apps/storefront/src/app/contact/page.tsx:28-44` (التعليق F17) |
| Wishlist (موبايل) | لا endpoint في الـ API؛ repository محلي على SharedPreferences (`nest_wishlist_v1`) مع لافتة "device-only" وsnapshot (الاسم/السعر وقت الحفظ) **قد يصبح قديمًا**؛ لا مزامنة بين الأجهزة؛ يُمسح عند مسح بيانات التطبيق | `apps/mobile/lib/src/features/account/data/wishlist_repository.dart`؛ `API_GAPS.md` G1 |
| Wishlist (متجر) | يقرأ/يكتب Supabase مباشرة (`.from('wishlists')`) | `apps/storefront/src/actions/wishlist.actions.ts` |
| المراجعات (reviews) | لا endpoint؛ تفاصيل المنتج تعرض متوسط التقييم والعدد فقط؛ لا قائمة ولا إرسال | `API_GAPS.md` G3؛ `apps/mobile/lib/src/core/models/` (`rating: {average, count}`) |
| الكوبونات | لا endpoint؛ `PlaceOrderDto` بلا حقل coupon؛ لا إدخال كوبون في الـ checkout | `API_GAPS.md` G4 |
| الإشعارات push | لا كود ولا endpoint؛ حالة الطلب تُعرف بإعادة فتح سجل الطلبات (pull-to-refresh) | `API_GAPS.md` G8 |
| Guest checkout (موبايل) | غير ممكن — `POST /orders` يتطلب auth؛ الضيف يتصفح ويُسعّر عبر `/cart/preview` ثم يسجّل الدخول عند الـ checkout | `API_GAPS.md` G9 |
| أيقونة التطبيق | مؤقتة: مربع كحلي + حرف "N" قرمزي، رسمها PIL (1024×1024، 11,478 بايت)؛ يجب استبدالها بعلامة حقيقية ثم `dart run flutter_launcher_icons` | `apps/mobile/assets/icon/icon.png`؛ `apps/mobile/pubspec.yaml` |
| اسم التطبيق (Android) | الـ label ما زال `nest_electro` | `apps/mobile/android/app/src/main/AndroidManifest.xml:3` |
| Package/bundle ID | Android `com.nestelectro.nest_electro`، iOS `com.nestelectro.nestElectro` — صيغتان مختلفتان؛ الـ ID النهائي يجب أن يُحسم قبل أي نشر لأنه لا يتغير بعدها | `FLUTTER_AUDIT.md` §8 M1 |
| إعدادات الأدمن (`/settings`) | الصفحة موجودة (`apps/admin/src/app/(dashboard)/settings/page.tsx`) لكن محتواها الفعلي غير مؤكد — يُحتمل أنها UI-only | `REPO_STATUS_REPORT.md` §1.5 (سؤال مفتوح، بلا دليل) |

**تصحيح لتوثيق الموبايل:** `API_GAPS.md` و`DECISIONS.md` يقولان إن الـ mocks في `lib/features/<name>/data/mock_*_repository.dart` (مثل `MockBlogRepository`) — **هذا غير مطابق للشجرة على `main`**: لا يوجد أي ملف `mock_*` أو `*blog*` تحت `apps/mobile/lib` أو `apps/mobile/test`؛ المدونة `PlaceholderScreen`، والـ wishlist repository محلي حقيقي (انظر الجدول أعلاه). اعتمد الكود لا الوثائق.

### 2.2 Workarounds (حلول مؤقتة مقصودة)

- **الصور في الموبايل:** الـ API لا يخزّن URLs؛ التطبيق يشتق شكل الـ URL من `API_BASE_URL` (شكل local افتراضيًا، وشكل Cloudinary فقط عبر `--dart-define=CLOUDINARY_CLOUD_NAME`) (الدليل: `apps/mobile/lib/src/core/config/api_config.dart`؛ القرار D-02).
- **فن الفئات والـ hero في الموبايل:** الـ API يرجع `image: null` لكل فئة؛ 3 صور hero (webp) + 8 PNGs لفئات الجذر **منسوخة** من `apps/storefront/public/images/` (6.5 MB) داخل التطبيق (القرار D-14).
- **شجرة الفئات:** تُبنى client-side من قائمة مسطحة (`parentId`/`depth`) لأن `CategoryDto` لا يمثّل `children` (القرار D-16).
- **Featured ليست sort:** الـ sort enum مجمّد في الـ API، فـ featured rail هي `GET /products?featured=true&sort=newest` (القرار D-15).
- **سلة الضيف:** لا endpoint لدمج السلة؛ النقل للحساب يتم بضغطة صريحة من المستخدم عبر زر "Move to my account" يضيف العناصر تباعًا عبر `POST /cart/items` (القرار D-20).
- **ازدواجية العناوين:** قائمة/إنشاء العناوين مكررة (~15 سطرًا) بين الـ checkout والحساب عمدًا حتى لا يعتمد الـ checkout على feature الحساب (القرار D-22).
- **الخطوط في الموبايل:** مضمّنة كـ TTFs ثابتة بعد إزالة `google_fonts` (المرحلة 10، D-35) — التطبيق يعرض خطوطه الحقيقية دون اتصال.
- **الوضع الداكن:** `onError` قريب من الأسود بدل الأبيض لتباين AA (D-26)؛ `onSurfaceVariant` تُرك على افتراضي Material عمدًا بدل token المتجر (D-27).
- **اختبار الـ smoke في الموبايل:** يستخدم manual pumps بدل `pumpAndSettle` لأن الـ hero carousel فيه `Timer.periodic` كل 8 ثوانٍ لا يستقر أبدًا (D-19).
- **الـ seed ملفاته جزئية عمدًا:** `apps/api/src/database/seed/catalog.seed-data.ts` "deliberately partial test infrastructure" — لا "تصلح" الـ seed؛ إكمال الكتالوج يكون في بيانات البيئة (القرار D-6 في `MUSE_DEFERRED_OWNER_DECISIONS.md`).

### 2.3 ما لم يُختبر أبدًا (أو اختُبر جزئيًا)

- **APK على CI:** لم يُبنَ أبدًا (`mobile-apk.yml` لم يعمل — انظر §5.3). لا يوجد دليل أن APK يُبنى أصلًا قبل تجربته.
- **iOS:** لم يُبنَ أبدًا (يحتاج Mac)؛ مجلد iOS موجود من `flutter create` فقط.
- **التطبيق على جهاز حقيقي:** كل الـ "live-verified" في `REPORT.md` تم ضد demo API محلي؛ الاتصال بـ API حي وجهاز حقيقي **UNVERIFIED** (الدليل: `FLUTTER_AUDIT.md` §2).
- **Playwright e2e للمتجر والأدمن:** التدقيق سجّلها **UNVERIFIED** (تحتاج متصفحات + API يعمل) (الدليل: `REPO_STATUS_REPORT.md` §5). على الفرع غير المدموج `muse/frontend-final-blockers` أصبحت خضراء (105/105 متجر، 37/37 أدمن) — لكن هذا ليس على `main`.
- **التشغيل الكامل لـ Jest (78 suite):** التدقيق لم يكمله (4 مجموعات، 149 اختبارًا على الأقل PASS)؛ الرقم الإجمالي "78 spec / 1295 test case" **مؤكد بدون دليل في التقرير نفسه** — أعد العد بنفسك بـ `pnpm --filter api test`.
- **تغطية الاختبارات (coverage %):** لم تُقَس في الموبايل (`--coverage` لم يعمل) — **UNVERIFIED** (`FLUTTER_AUDIT.md` §2).
- **الـ `REFRESH_TOKEN_REUSED`:** يُعامل كأي 401 (مسح التوكنات + العودة للدخول)؛ لا رسالة مخصصة ولا اختبار بهذا الاسم (`grep REUSED test` = 0) (الدليل: `FLUTTER_AUDIT.md` §8 M4).
- **إمكانية الوصول (screen readers):** `Semantics`/`semanticLabel` = **0** في `apps/mobile/lib` — ادعاء "WCAG AA" يغطي تباين الألوان فقط لا قارئات الشاشة (الدليل: `FLUTTER_AUDIT.md` §8 M5؛ وتأكد بنفسك بـ `grep -rn "Semantics\|semanticLabel" apps/mobile/lib | wc -l`).
- **Offline في الموبايل:** لا معالجة اتصال (`grep connectivity` في lib = 0)؛ الأخطاء تُعامل كفشل تحميل مع retry (الدليل: `FLUTTER_AUDIT.md` §8 M6).
- **الـ `pnpm install` الحقيقي:** الـ lockfile لم يُتحقق منه بتثبيت حقيقي على جهاز حقيقي (الـ sandbox يفشل على `EPERM chown` — انظر §4.5). أول `pnpm install` على جهاز حقيقي هو التأكيد الوحيد.

### 2.4 فجوة الـ proxy في `/admin` — ادعاء يحتاج تحققًا حيًا

- **الادعاء (من مهمة الـ frontend blockers غير المدموجة):** الـ proxy لا يعمل أبدًا على جذر الـ basePath — طلب `GET /admin` غير المصدّق يرجع **200 shell بدون CSP header وبدون redirect للحراسة**. ليس تجاوز مصادقة (`requireAdmin` ما زال يحرس؛ المتصفحات تصل إلى `/login`)، لكنه المسار الوحيد في الكونسول بدون CSP header. قِيس حيًا (dev + production) على الفرع `muse/frontend-final-blockers` وسُجل في `MUSE_FRONTEND_SECURITY_DECISIONS.md` (على ذلك الفرع فقط).
- **التحفظ الصريح:** القراءة الساكنة لكود `main` تشير للعكس — `apps/admin/src/proxy.ts` يوجّه التنقلات بلا كوكيز إلى `/login` ويضع `Content-Security-Policy` على كل رد يرجعه (بما فيها الـ redirects). لم أستطع تأكيد الادعاء أو نفيه بالقراءة الساكنة؛ **يحتاج فحصًا حيًا ضد build يعمل من `main`**. لا تبنِ عليه قرارًا قبل ذلك الفحص.
- **تصحيح ذو صلة:** ما يسمى "D-14" (قرار الـ CSP) **غير موجود على `main`** — `MUSE_DEFERRED_OWNER_DECISIONS.md` على `main` فيه D-01…D-08 فقط؛ D-14 يعيش في وثائق الفرع غير المدموج فقط.

### 2.5 الكتالوج والصور لا يسافران مع git

- الـ seed يعطي **34 منتجًا** فقط (13 فئة، 7 علامات) (الدليل: `apps/api/src/database/seed/catalog.seed-data.ts`؛ `docs/api/SANDBOX.md` §3).
- الـ 60 منتجًا والـ 60 صورة المولّدة في العروض السابقة **بيانات بيئة** (demo DB + مجلد media المحلي) — **ليست في git**. ملفات الـ import (`catalog/catalogue.csv`، `catalog/profile.json`) **غير موجودة على `main`** (تحققت: لا `catalog/` في الشجرة). أول تشغيل على جهاز جديد سيظهر كتالوجًا رفيعًا (34 منتجًا) حتى تُستكمل البيانات في البيئة.
- أداة `media:reconcile` وجدت 384 ملفًا يتيمًا / ~478 MB في الـ demo وقتها؛ **لم يُحذف شيء** — قرار الحذف (D-09) معلق عند المالك.

### 2.6 اختبار الحمل — ما يثبته وما لا يثبته

- القياس (المرحلة 10، `apps/mobile/REPORT.md`): 20 ← 50 ← 100 مستخدم متزامن، ~3,400 طلب، صفر 5xx وصفر أخطاء نقل؛ أبطأ endpoint `GET /products?limit=12&sort=newest` بـ p95 ‏1,393ms عند 100 مستخدم؛ 3 طلبات COD + إعادة إرسال idempotency متوازية `[201, 200]` لنفس الطلب — **لا طلبات مكررة**.
- **التحفظ (نصًا من التقرير):** الـ driver والـ API وMongo كانت كلها على نفس خلية sandbox بـ 1.5 CPU — "it is **not production-scale proof**". أعد القياس على استضافة حقيقية قبل أي ادعاء إنتاجي.

### 2.7 الثغرات الأمنية في التبعيات (من التدقيق — أعد التحقق)

- `pnpm audit` وقت التدقيق (2026-12-06): **123 ثغرة — 9 low / 49 moderate / 56 high / 9 critical** (الدليل: `docs/status/REPO_STATUS_REPORT.md` §4.8). الحرجة المسماة: `next` (RCE)، `handlebars` (JS injection)، `proxy-addr` (IP spoofing)، `cross-spawn`، إضافة إلى `mongoose` و`multer` و`sharp` و`zod` و`body-parser` و`ws` و`postcss` في مسار التشغيل.
- **لم أُعد تشغيل `pnpm audit` في هذه المهمة — الأرقام من التقرير، وقد تكون تغيرت. أعد التشغيل بنفسك قبل بناء أي خطة عليها.**
- **تسريب قديم:** `ANTHROPIC_API_KEY` تسرّب في الـ commit الأول `4673949`، وأُزيل في `4b29fa0`، **وتم تدويره وهو ميت الآن**. القرار موثق في `SECURITY.md`: لا إعادة كتابة للتاريخ (الدليل: `REPO_STATUS_REPORT.md` §5). فحص الأسرار الحالي: `pnpm secrets:scan` — نظيف وقت التدقيق (2,728 blob).

### 2.8 أشياء كنت غير متأكد منها (سُجلت كذلك)

- **الـ ECONNRESET (PR #8):** بعد 11 run محليًا خضراء واستبعاد كل فرضية قابلة للاختبار، بقيت نظرية Docker port-forwarding — ثم **أثبت run الـ CI على `a1ce713` أنها غالبًا خاطئة**. لا فرضية مدعومة متبقية؛ المطلوب دليل جديد من الـ CI لا تخمين محلي (انظر §1.4).
- **العمولة في مشروع التخرج (Egygo):** 25% في الوثائق القديمة مقابل 20% في CV/صفحة المشروع الجديدة — تناقض مفتوح عند المالك، لا علاقة له بهذا الريبو لكن لا تنسخه في أي نص.
- **الـ `sandbox@nest-electronics.test`:** الوثائق تقول إن كلمة مروره تعمل على الـ demo، لكنها ترجع `INVALID_CREDENTIALS` ضد الـ demo DB الحالية (القرار D-25 — "not an app defect"). لا تعتمد عليها؛ أنشئ حسابًا جديدًا للاختبار.
- **صفحة إعدادات الأدمن:** محتواها الفعلي غير مؤكد (§2.1).

---

## 3. خريطة المعمارية

### 3.1 الصورة الكبيرة

```
                 ┌─────────────────────┐
                 │  apps/storefront    │ Next.js (port 3000)
                 │  apps/admin         │ Next.js (port 3001, basePath /admin)
                 └──────────┬──────────┘
                            │  API_BASE_URL (server-only)
                            │  + NEXT_PUBLIC_MEDIA_BASE_URL (صور)
                 ┌──────────▼──────────┐
                 │  apps/api           │ NestJS (port 3002, base /api/v1)
                 │  MongoDB (Mongoose) │ replica set — مصدر الحقيقة للتجارة
                 └──────────┬──────────┘
                            │
                 ┌──────────▼──────────┐
                 │  apps/mobile        │ Flutter — يتحدث مع apps/api فقط
                 └─────────────────────┘
```

- **القاعدة:** MongoDB/Mongoose هو مصدر الحقيقة لكل ما يخص التجارة (كتالوج، سلة، طلبات، مخزون، مدفوعات، تدقيق). لا يوجد Postgres آخر للتجارة.
- **Supabase خارج نطاق التجارة** — يُستخدم فقط للأسطح القديمة (الكوبونات/المراجعات/المدونة/wishlist) — التفاصيل في §3.4.
- **لا يوجد gateway دفع أونلاين** — COD + تحويل يدوي (Wallet/InstaPay) مع تحقق يدوي من الأدمن.

### 3.2 الـ API (`apps/api`)

- **الدخول:** `apps/api/src/main.ts` — helmet CSP (`default-src 'none'`، `frame-ancestors 'none'`)، CORS allow-list + `credentials: true`، `setGlobalPrefix` + versioning v1 → base path `/api/v1`، Swagger في `/api/v1/docs` عند التفعيل، `app.listen(config.port)`.
- **التجميع:** `apps/api/src/app.module.ts` — `ConfigModule, DatabaseModule, ThrottlerModule (global 300/min / 60s), ProvidersModule, HealthModule, UsersModule, NotificationsModule, AuthModule, CatalogModule, CartModule, InventoryModule, FulfilmentModule, OrdersModule, MediaModule`. وحدات `audit` موجودة تحت `src/modules/audit` وتُستورَد من وحدات الميزات (مثل `catalog.module.ts:77`)، فلا حاجة لإدراجها في `AppModule` مباشرة.
- **الحراس العامة (بالترتيب):** `AppThrottlerGuard` ← `JwtAuthGuard` ← `RolesGuard`؛ `ValidationPipe` عام (`whitelist: true, forbidNonWhitelisted: true, transform: true, enableImplicitConversion: false`).
- **الوحدات:** `audit, auth, cart, catalog, fulfilment, inventory, media, notifications, orders, users` + `health`. الـ API يعرّض **74 endpoint** في `docs/api/openapi.v1.json` (الدليل: `REPO_STATUS_REPORT.md` §4.1؛ تحقق بـ `jq '.paths|keys|length' docs/api/openapi.v1.json`).
- **المخططات:** 15 ملف schema / 14 collection: `users, refreshTokens, products, categories, brands, embedded (specs), slugRedirects, carts, orders, orderCounters, idempotencyKeys, inventoryEvents, shippingRates, mediaAssets, auditLogs`.
- **المال:** integer minor units (piastres) في كل مكان، بلا floats (الدليل: `apps/api/src/common/dto/money.dto.ts` — `MoneyDto { amount, currency: 'EGP', formatted }`؛ `formatMinorUnits` "splits the integer rather than dividing by 100"؛ `apps/api/src/modules/orders/application/order-pricing.ts`: "There is no float anywhere in this file"؛ `VAT_RATE_BPS = 1400` لأغراض معلوماتية فقط).
- **الوسائط:** `apps/api/src/config/media.config.ts` + `apps/api/src/providers/providers.module.ts:117-139` — `MediaStoragePort` factory: `cloudinary` ← `CloudinaryMediaStorage`، `local` ← `LocalMediaStorage`، الافتراضي ← `InMemoryMediaStorage`. الحدود ثوابت مجمّدة (5 MB كحد أقصى، 200–4000px للضلع، 8 صور/منتج، JPEG/PNG/WebP فقط، لا SVG/GIF). `MEDIA_PROVIDER=memory` افتراضيًا؛ `memory`/`local` **مرفوضان في production** (`env.schema.ts:458-489`)؛ حساب Cloudinary **لم يُسلَّم بعد** (D-4 — متغيرات `CLOUDINARY_*` مطلوبة معًا عند اختيار cloudinary).

### 3.3 المصادقة (Auth flow)

- **لا Passport ولا `JwtStrategy`** — حارس مخصص (الدليل: `grep -rn "JwtStrategy\|PassportStrategy" apps/api/src` = لا نتائج).
- **`JwtAuthGuard`** (`modules/auth/guards/jwt-auth.guard.ts`): عام افتراضيًا، `@Public()` للاستثناء، `Authorization: Bearer <jwt>`، يميز `TOKEN_EXPIRED` عن `TOKEN_INVALID`.
- **التوكنات** (`modules/auth/application/token.service.ts`):
  - Access: HS256 JWT، 15 دقيقة، claims `{sub, role, tv: tokenVersion}`، **غير قابل للإلغاء** منفردًا.
  - Refresh: سلسلة opaque عشوائية 32 بايت، تُخزن كـ SHA-256 hash فقط، 30 يومًا افتراضيًا، **تُدوَّر عند كل استخدام**؛ إعادة تشغيل توكن مُدوَّر تُلغي العائلة كلها (`revokeFamily(…, 'REPLAY_DETECTED')`) وتطلق `refreshTokenReused`.
  - تسجيل الخروج يلغي جلسة واحدة؛ `revokeAllSessions` موجودة.
- **الأدوار:** `CUSTOMER, ADMIN, SUPER_ADMIN` (`users/.../user.schema.ts:19-23`). التسجيل يثبّت `CUSTOMER`؛ الموظفون فقط عبر `staff:create` / `dev-admin:seed` (الدليل: `apps/api/src/database/seed/staff.provision.ts`).
- **التحقق من البريد:** مطلوب قبل الدخول افتراضيًا (`AUTH_REQUIRE_EMAIL_VERIFICATION=true`).
- **فصل الصلاحيات (SoD):** من يقرر الدفع لا يكون العميل صاحب الطلب — للاعتماد **والرفض** معًا؛ المخالفة 403 + سجل تدقيق بسبب `SEGREGATION_OF_DUTIES` يُكتب **خارج** الـ transaction حتى ينجو من الـ abort (الدليل: `payment-verification.service.ts:107-141`).
- **حدود المعدل:** التسجيل 3/ساعة، الدخول 5/15 دقيقة.
- **الموبايل:** نفس التدفق — access 15 دقيقة، `POST /auth/refresh` يدوّر الـ refresh؛ `flutter_secure_storage` للتخزين؛ 401 يعيد المحاولة مرة واحدة بعد الـ refresh (القرار D-05). **ملاحظة:** `REFRESH_TOKEN_REUSED` يُعامل كأي 401 بلا رسالة مخصصة (انظر §2.3).

### 3.4 تدفق الـ checkout والطلبات

1. **السلة:** ضيف (محلي) أو خادم؛ `POST /cart/preview` للتسعير قبل الطلب (عام، لا يحتاج auth).
2. **الشحن:** `shipping:seed` يثبّت 27 سعرًا للمحافظات (`SEED_SHIPPING_RATES`)؛ **لا يوجد صف احتياطي** — إن كانت الـ collection فارغة، كل checkout يرمي خطأ (الدليل: `REPO_STATUS_REPORT.md` §1.5).
3. **وضع الطلب:** `POST /orders` يتطلب `Idempotency-Key: <uuid>` (إلزامي) + Bearer auth؛ السعر والشحن والمخزون ومسح السلة تتم **في transaction واحدة** (الدليل: `apps/api/src/database/seed/sandbox.seed.ts` يضع طلبًا حقيقيًا بنفس الطريقة).
4. **حالتا الطلب (محوران منفصلان)** (الدليل: `apps/api/src/modules/orders/domain/order-status.ts`):
   - التنفيذ `OrderStatus`: `PLACED → CONFIRMED → SHIPPED → DELIVERED` (+ `DELIVERY_FAILED`، `CANCELLED`، `RETURNED`).
   - الدفع `PaymentStatus`: `PENDING, PENDING_VERIFICATION, VERIFICATION_REJECTED, PAID, REFUNDED`.
   - `PaymentMethod`: `COD, WALLET, INSTAPAY`. `initialPaymentStatusFor()`: تحويل يدوي ← `PENDING_VERIFICATION`، COD ← `PENDING`.
   - مصفوفة الانتقالات T0–T14 (`domain/order-transitions.ts`): العميل يقود فقط `PLACED/CONFIRMED → CANCELLED`؛ `CANCELLED`/`RETURNED` نهائيتان.
5. **بوابة PAY-3 (fail-closed):** كل انتقال تنفيذي (`CONFIRMED`/`SHIPPED`/`DELIVERED`) يتحقق من `order.payment` داخل الـ transaction: بيانات دفع مفقودة ← 422 `PAYMENT_DATA_MISSING`؛ طريقة/حالة غير معروفة ← `PAYMENT_METHOD_UNRECOGNIZED` / `PAYMENT_STATUS_UNRECOGNIZED`؛ يتطلب COD أو تحويلًا يدويًا `PAID` بالفعل. "Screenshots, WhatsApp messages and customer claims never move the payment state." (الدليل: `order-lifecycle.service.ts:314,421`).
6. **التحقق اليدوي من الدفع:** العميل يختار الطريقة ← تعليمات التحويل ← إعادة توجيه WhatsApp ← يرسل الحساب/الرقم ولقطة الشاشة ومرجع الطلب ← الطلب `PENDING_VERIFICATION` ← اعتماد أدمن مصرّح به ينقله إلى `PAID` (`PaymentVerificationService.approve` هو الوحيد المخوّل)؛ الرفض ← `VERIFICATION_REJECTED` مع إمكانية إعادة الإرسال (`POST /orders/{id}/payment/resubmit`). **WhatsApp/اللقطة لا يميزان الدفع تلقائيًا أبدًا.**
7. **COD:** التحصيل يحدث ذريًا مع `DELIVERED`؛ استعادة المخزون عند `CANCELLED`/`RETURNED` من كميات الطلب نفسه.

### 3.5 كيف تتحدث الواجهات مع الـ API

- **المتجر والأدمن (server-only):** كل مكالمات الـ API من الخادم عبر `API_BASE_URL` (افتراضي `http://127.0.0.1:3002/api/v1`) في `apps/storefront/src/lib/api/client.ts:42` و`apps/admin/src/lib/api/client.ts:57`. المتغير الوحيد المخبوز في العميل هو `NEXT_PUBLIC_MEDIA_BASE_URL` (للصور) في `apps/storefront/src/lib/images.ts` و`apps/admin/src/lib/images.ts`.
- **`NEXT_PUBLIC_API_BASE_URL` غير مقروء في أي مكان** — يظهر فقط في تعليقات تحذّر منه ("Next.js INLINES every `NEXT_PUBLIC_` variable into the bundle at BUILD time…"). لا تستخدمه.
- **الموبايل:** `String.fromEnvironment('API_BASE_URL')` مع افتراضي emulator `http://10.0.2.2:3002/api/v1`؛ fail-fast في الـ release فقط (الدليل: `apps/mobile/lib/src/core/config/api_config.dart`).
- **توطين المحتوى:** الـ API يوطّن الأسماء والأوصاف من `Accept-Language`؛ الموبايل يرسل الـ header المطابق للغة التطبيق (القرار D-12).
- **الأدمن — الـ proxy:** `apps/admin/src/proxy.ts` (Next 16 `proxy.ts`، لا `middleware.ts`): يصنع nonce لكل طلب (`script-src 'self' 'nonce-…' 'strict-dynamic'`)، ثم `navigationProxy`، ثم يضع `Content-Security-Policy` على الرد. POSTs الخاصة بـ Server Actions (`next-action` header) لا تُعاد توجيهها أبدًا؛ المسارات العامة `/login` و`/unauthorized` تمر؛ غير ذلك يتطلب وجود كوكيز `nest_admin_rt` (وجود فقط، لا تُفك ولا تُوثق) وإلا redirect إلى `/login`. الـ matcher: `/((?!api(?:/|$)|_next/static|_next/image|favicon.ico).*)`. **الـ proxy "convenience for BROWSER NAVIGATIONS… not the authorization boundary"** — كل route في الـ dashboard يستدعي `requireAdmin()` (`GET /auth/me` + فحص الدور)، والـ API يرفض توكنات غير الموظفين عبر `RolesGuard`. انظر فجوة `/admin` في §2.4.
- **الـ CSP المشترك:** `packages/config/src/content-security-policy.ts:25` — `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`.
- **المتجر — الـ proxy:** `apps/storefront/src/proxy.ts` موجود أيضًا — راجع محتواه قبل التعديل عليه (لم أفحص منطقه في هذه المهمة).

### 3.6 أين ما زال Supabase مستخدمًا — ولماذا

| السطح | الاستخدام على `main` | لماذا ما زال موجودًا |
|---|---|---|
| الأدمن — الكوبونات | قراءة/كتابة Supabase (`.from('coupons')`) + `DomainNotLiveNotice` | Coupons مجال Phase 8 — لا موديل في الـ API |
| الأدمن — المراجعات | قراءة/كتابة Supabase (`.from('reviews')`) + `DomainNotLiveNotice` | Reviews مجال Phase 8 — لا موديل في الـ API |
| الأدمن — كتابة سجل التدقيق | `src/lib/audit/log-action.ts:82-85` — `.from('admin_audit_logs').insert(…)`؛ يُستدعى من `coupon.actions.ts` و`product.actions.ts` و`review.actions.ts` | الكتابة القديمة لم تُرحَّل بعد؛ **القراءة** في صفحة audit-log تأتي من الـ API (Mongo) |
| المتجر — المدونة | `getServices()` → `BlogService` على Supabase؛ الصفحات `blog/page.tsx` و`blog/[slug]/page.tsx` و`RelatedPosts.tsx` | المدونة مجال Phase 8 |
| المتجر — wishlist | `src/actions/wishlist.actions.ts` — `supabase.auth.getUser()` + `.from('wishlists')` | لا endpoint في الـ API |
| المتجر — الباقي | **مهاجر للـ API**: الرئيسية، المنتجات، الفئات، البحث، السلة، الـ checkout، الحساب (طلبات/ملف/عناوين)، الدخول | — |
| **الـ API** | **لا يستخدم Supabase إطلاقًا** (صفر import لـ `@supabase/*` في `apps/api/src`؛ الـ 6 ظهورات لكلمة supabase كلها تعليقات عن الترحيل بعيدًا عنه) | — |
| **الموبايل** | **لا يستخدم Supabase إطلاقًا** (لا package في `pubspec.yaml`؛ ظهور واحد فقط هو تعليق في `wishlist_repository.dart:13`) | — |

- **ملاحظات إضافية:** `SUPABASE_SERVICE_ROLE_KEY` موجود في `apps/storefront/.env.example` لكن **لا يوجد أي قراءة له** في `apps/storefront/src/` (يُقرأ فقط في `packages/config/src/env.ts`). في الأدمن، المفتاح **أُزيل** من الـ `.env.example` ("Nothing in `src/` reads it any more"). طبقة الـ providers المشتركة `packages/providers/src/supabase/*` هي ما تستهلكه خدمات المتجر القديمة. الجذر `package.json` يصرّح بـ `@supabase/supabase-js ^2.105.1` كتبعية — تحقق من استخدامها الفعلي قبل إزالتها.
- **الاتجاه:** الهدف المعلن هو إزالة Supabase تمامًا عند ترحيل coupons/reviews/blog/wishlist إلى الـ API (Phase 8)؛ حتى ذلك الحين، أي تعديل على هذه الشاشات يعني التعامل مع مصدري بيانات.

---

## 4. التشغيل محليًا من الصفر على Windows مع Docker

هذا القسم مبني على `docs/api/SANDBOX.md` (§0–§8) + دليل التشغيل على Windows السابق (`run-on-windows.md` في مساحة عمل الهدف — استُخدم كمراجعة متقاطعة) + ملفات الـ compose والـ env على `main`. **إن تعارض شيء هنا مع `SANDBOX.md`، فـ `SANDBOX.md` هو الصحيح** — أبلغ المالك بالتعارض.

### 4.1 المتطلبات المسبقة والإصدارات

| الأداة | الإصدار المطلوب | الدليل / الملاحظة |
|---|---|---|
| Windows 10/11 + PowerShell | — | كل الأوامر أدناه PowerShell إلا ما يُذكر |
| Docker Desktop (مع WSL2 backend) | حديث | مطلوب **فقط** لـ MongoDB؛ لا شيء آخر يُشغَّل في Docker محليًا |
| Git | حديث | |
| Node.js | **>= 20** (الـ CI يستخدم 20) | الدليل: root `package.json` `"engines": {"node": ">=20", "pnpm": ">=9"}` |
| pnpm | **>= 9** (`packageManager: pnpm@9.0.0`) | فعّله بـ `corepack enable` بعد تثبيت Node؛ ثم `pnpm --version` |
| Flutter SDK | **3.35.7** (Dart 3.9.2) | الدليل: `.github/workflows/mobile.yml` (الـ `flutter-version: '3.35.7'`)؛ `apps/mobile/pubspec.yaml` (`sdk: ^3.9.0`, `flutter: >=3.35.0`) |
| Android Studio + Android SDK | لأجل الـ emulator أو بناء APK محليًا | غير مطلوب إن كنت ستبني الـ APK عبر GitHub Actions (§5.3)؛ iOS يحتاج Mac أصلًا |

### 4.2 الاستنساخ وMongoDB (replica set — إلزامي)

```powershell
git clone https://github.com/kerolles2003/Nest_Electro.git
cd Nest_Electro
git checkout main
```

```powershell
docker compose -f docker-compose.dev.yml up -d --wait
```

- الملف `docker-compose.dev.yml`: سيرفس واحد `mongo` — الصورة `mongo:8.0`، `container_name: nest-electronics-mongo`، الأمر `--replSet rs0 --bind_ip_all`، المنفذ `127.0.0.1:27017:27017` (loopback فقط)، المجلد `mongo-data:/data/db`. الـ healthcheck يشغّل `mongosh` كل 5 ثوانٍ وينشئ الـ replica set إن لم تكن موجودة (`rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})`).
- **لماذا replica set وليس standalone؟** الـ transactions تتطلب replica set؛ standalone يكسرها (تعليق في رأس الملف: "Connection readiness is not transaction readiness").
- **ملف الـ CI مختلف:** `docker-compose.ci.yml` هو override يغيّر الاسم فقط إلى `nest-test-rs0` لأن حارس الـ Jest يقبل قاعدة scratch فقط إذا كان اسم الـ set يطابق `nest-test-*` (الدليل: `apps/api/src/database/testing/scratch-run.ts`). **لا تستخدم ملف الـ CI محليًا** — التطوير يستخدم `rs0`.
- التحقق: `docker exec nest-electronics-mongo mongosh --quiet --eval "rs.status().ok"` — يجب أن يرجع `1`، و`hello:1` يجب أن يظهر `isWritablePrimary: true`.

### 4.3 متغيرات البيئة — لكل تطبيق، مع قيمة مثال

**لا يوجد `.env.example` في الجذر ولا تحت `packages/*`.** الثلاثة الموجودة فقط: `apps/api/.env.example` و`apps/storefront/.env.example` و`apps/admin/.env.example`.

**`apps/api/.env` (انسخ من `.env.example` ثم عدّل):**

```powershell
cp apps/api/.env.example apps/api/.env
```

| المتغير | قيمة المثال | ملاحظات |
|---|---|---|
| `NODE_ENV` | `development` | |
| `PORT` | `3002` | |
| `API_PREFIX` | `api` | |
| `SITE_URL` | `http://localhost:3000` | تُبنى منه روابط التحقق |
| `CORS_ORIGINS` | (فارغ) | |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/nest_electronics_dev` | **REQUIRED — بلا افتراضي** |
| `JWT_SECRET` | `REPLACE_WITH_A_LOCALLY_GENERATED_KEY_OF_AT_LEAST_32_CHARS` | **REQUIRED، 32 حرفًا على الأقل؛ القيم التي تبدأ بـ `REPLACE_` مرفوضة.** ولّد واحدة: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` |
| `JWT_ACCESS_TTL` | `15m` (افتراضي) | |
| `JWT_REFRESH_TTL` | `30d` (افتراضي) | |
| `BCRYPT_ROUNDS` | `12` (افتراضي) | |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | `true` | |
| `RATE_LIMIT_RELAXED` | `false` (افتراضي) | اجعله `true` للاختبار الآلي فقط |
| `FREE_SHIPPING_THRESHOLD` | `100000` (افتراضي، أي 1000.00 EGP بالبياستر) | |
| `MANUAL_PAYMENT_WALLET_NUMBER` | `01000000000` | **قيم تجريبية فقط — الأرقام الحقيقية عند المالك (D-01)** |
| `MANUAL_PAYMENT_INSTAPAY_ADDRESS` | `you@instapay` | تجريبي فقط |
| `MANUAL_PAYMENT_WHATSAPP_NUMBER` | `201000000000` | تجريبي فقط |
| `EMAIL_PROVIDER` | `console` (`console\|resend\|brevo`) | `console` يطبع البريد في اللوج؛ لا بريد حقيقي |
| `EMAIL_FROM_ADDRESS` / `EMAIL_FROM_NAME` | `no-reply@nest-electronics.invalid` / `Nest Electronics` | |
| `RESEND_API_KEY` / `BREVO_API_KEY` | (تعليق — عند اختيار المزوّد) | |
| `MEDIA_PROVIDER` | `memory` (`memory\|local\|cloudinary`) | الافتراضي `memory` — الصور تُفقد عند إعادة التشغيل |
| `MEDIA_FOLDER_ROOT` | `nest` | |
| `MEDIA_LOCAL_DIR` | `./data/media` (افتراضي، ليس في الـ `.env.example` — معرّف في `env.schema.ts`) | |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | (تعليق) | **الحساب لم يُسلَّم بعد (D-4) — لا تملأها بقيم وهمية** |
| `SHIPPING_FLAT_FEE` | **REMOVED — ضبطه بلا أثر** | مذكور في الـ `.env.example` كتحذير |

- لا ملف في `apps/api/src` يقرأ `process.env` مباشرة — كل شيء يمر عبر `apps/api/src/config/env.schema.ts` المُتحقق منه (تعليق في `env.schema.ts:7`).
- **تحذير:** `apps/api/.env` الحقيقي لن يكون في git أبدًا — لا تلتزم به ولا ترسله لأحد.

**`apps/storefront/.env.local` (انسخ من `.env.example`):**

| المتغير | قيمة المثال | ملاحظات |
|---|---|---|
| `API_BASE_URL` | `http://127.0.0.1:3002/api/v1` | **server-only عمدًا** — ليس `NEXT_PUBLIC_API_BASE_URL` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR_PROJECT.supabase.co` | للأسطح القديمة فقط (§3.6) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `YOUR_ANON_KEY` | مفتاح anon فقط |
| `SUPABASE_SERVICE_ROLE_KEY` | `YOUR_SERVICE_ROLE_KEY` | موجود في الـ `.env.example` لكن **لا قراءة له** في `apps/storefront/src/` — لا تملأه إلا إن ثبتت حاجته |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | `http://127.0.0.1:3002/api/v1/media-delivery` | **مقروء في الكود (`lib/images.ts:56`) لكنه غائب من الـ `.env.example`** — أضفه يدويًا |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | (عند وجود حساب Cloudinary) | مقروء في الكود (`lib/images.ts:46`) وغائب من الـ `.env.example` |
| `LOG_LEVEL` | `info` | |

**`apps/admin/.env.local` (انسخ من `.env.example`):**

| المتغير | قيمة المثال | ملاحظات |
|---|---|---|
| `API_BASE_URL` | `http://127.0.0.1:3002/api/v1` | server-only |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | كما في المتجر | للكوبونات/المراجعات فقط |
| `NEXT_PUBLIC_MEDIA_BASE_URL` / `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | كما في المتجر | مقروءان في الكود (`lib/images.ts:43,51`) وغيابان من الـ `.env.example` |
| `SUPABASE_SERVICE_ROLE_KEY` | **أُزيل** | "Nothing in `src/` reads it any more" — لا تضفه |

### 4.4 التثبيت والـ seed والتشغيل

```powershell
pnpm install --frozen-lockfile
pnpm --filter api seed            # الكتالوج: 13 فئة + 7 علامات + 34 منتجًا (idempotent، upsert بالـ slug، لا يمسح أبدًا)
pnpm --filter api indexes:sync    # REQUIRED — إنشاء الـ indexes خطوة release؛ autoIndex مغلق عمدًا
pnpm --filter api shipping:seed   # REQUIRED — 27 سعر محافظة؛ upsert ولا يكتب فوق صفوف موجودة
pnpm --filter api sandbox:seed    # حساب تجريبي + طلب حقيقي (اختياري لكنه مفيد)
pnpm --filter api dev-admin:seed  # حساب الأدمن للتطوير (انظر §4.6)
```

ثم شغّل التطبيقات (كل واحد في نافذة PowerShell منفصلة — لا تشارك متغيرات البيئة بينها):

```powershell
pnpm --filter api dev         # http://localhost:3002/api/v1 — تحقق: /api/v1/health يرجع {"status":"ok"}
pnpm --filter storefront dev  # http://localhost:3000
pnpm --filter admin dev       # http://localhost:3001/admin  (basePath /admin — الدليل: apps/admin/src/lib/api/renewal.ts:47)
```

أو من الجذر: `pnpm dev` (turbo يشغّل الثلاثة معًا؛ كل تطبيق مثبّت على منفذه فلا تصادم).

- **أول build يأخذ وقتًا طويلًا** (عشرات الدقائق في أول مرة) — هذا طبيعي.
- **ملاحظة الـ seed:** أوامر الـ seed تبني الـ API أولًا (`nest build && node dist/database/seed/…js`) — لا حاجة لبناء يدوي قبلها.
- **الـ 60 منتجًا:** بعد الـ seed سيكون لديك **34 منتجًا فقط**. الـ 26 الإضافية والصور الـ 60 من العروض السابقة ليست في git وملفات الـ import غير موجودة على `main` (§2.5) — لا تبحث عن `catalog/catalogue.csv`؛ غير موجود.
- **ملفات الـ seed الكاملة** (الدليل: `apps/api/src/database/seed/` — 10 ملفات): `seed.ts` + `catalog.seed-data.ts`؛ `shipping-seed.ts` + `shipping.seed-data.ts`؛ `sandbox.seed.ts` + `sandbox.seed-data.ts`؛ `dev-admin.seed.ts` + `dev-admin.seed-data.ts`؛ `staff.provision.ts` + `staff-provision.cli.ts`. سكربت `indexes:sync` في `apps/api/src/database/sync-indexes.ts`.

### 4.5 ملاحظة الـ `pnpm install` على Windows مقابل الـ sandbox

- **على Windows يعمل `pnpm install --frozen-lockfile` بشكل طبيعي.** مشكلة الـ `EPERM chown` (فشل `write-file-atomic` عند تغيير مالك الملفات المؤقتة) خاصة ببيئة الـ sandbox (user namespace على overlay mount) — لا تنطبق على جهاز حقيقي. إن رأيت `ERR_PNPM_OUTDATED_LOCKFILE`، فالـ lockfile يحتاج تحديثًا مقصودًا (أو أن الـ install السابق كان جزئيًا)؛ لا تتجاوزه بـ `--no-frozen-lockfile` دون فهم السبب.
- **أول `pnpm install` حقيقي على جهاز حقيقي هو التأكيد الوحيد لسلامة الـ lockfile** — الفرع غير المدموج `muse/frontend-final-blockers` أضاف 9 مدخلات test devDeps (`jest`/`ts-jest`/`@jest/globals` × 3 ملفات) لم تُتحقق بعد بتثبيت حقيقي.

### 4.6 حساب الأدمن للتطوير (لا تلصق كلمة المرور في أي مستند)

- البريد: `admin@nest-electronics.test` (الدليل: `apps/api/src/database/seed/dev-admin.seed-data.ts:36`).
- كلمة المرور: **لا تُطبع هنا عمدًا.** هي literal في `apps/api/src/database/seed/dev-admin.seed-data.ts:43` (الثابت `DEV_ADMIN_PASSWORD`)، ويستوردها `dev-admin.seed.ts:162` مباشرة ويمررها إلى `StaffProvisioningService.provision` الذي يخزن hash بـ bcrypt. لقراءتها على جهازك:
  ```powershell
  Select-String -Path apps/api/src/database/seed/dev-admin.seed-data.ts -Pattern "DEV_ADMIN_PASSWORD"
  ```
  (أو `grep -n DEV_ADMIN_PASSWORD apps/api/src/database/seed/dev-admin.seed-data.ts`.) وهي موثقة أيضًا في `docs/api/SANDBOX.md` §4a.
- الـ seed يعمل "إصلاحًا" idempotent (يستعيد الدور، ويعيد التحقق، ويلغي الحذف) ويرفض `NODE_ENV=production`؛ `--reset` يحذف الحساب والجلسات.
- **حساب موظف حقيقي** (للاستخدام الجاد، لا التجريبي): `pnpm --filter api staff:create -- --email a@b.com --name "Full Name" --role SUPER_ADMIN` — كلمة المرور تُكتب مرتين دون echo، ولا تُمرر كـ argument أبدًا، ولا تُطبع أبدًا.
- **حساب الـ sandbox التجريبي:** `sandbox@nest-electronics.test` — كلمة مروره في `sandbox.seed-data.ts:22`؛ **لكنها ترجع `INVALID_CREDENTIALS` ضد الـ demo DB الحالية** (D-25) — أنشئ حسابًا جديدًا بدل الاعتماد عليها.

### 4.7 تشغيل تطبيق Flutter ضد الـ API المحلي

**الأساس:** عنوان الـ API يُمرَّر بـ `--dart-define=API_BASE_URL=...`؛ لا يوجد ملف env للتطبيق.

**من الـ emulator (Android):**

```powershell
cd apps/mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3002/api/v1
```

- `10.0.2.2` هو عنوان خاص بالـ emulator يشير إلى `localhost` في جهاز المضيف — **يعمل في الـ emulator فقط**.

**من هاتف حقيقي على نفس الـ Wi-Fi (أو `flutter run` على جهاز متصل):**

```powershell
ipconfig   # اعرف IPv4 الخاص بجهازك على الـ LAN، مثال: 192.168.1.5 — لا تستخدم 10.0.2.2 ولا localhost
flutter run --dart-define=API_BASE_URL=http://192.168.1.5:3002/api/v1
```

- **قبل التشغيل، افحص من متصفح الهاتف أولًا:** `http://192.168.1.5:3002/api/v1/health` يجب أن يرجع `{"status":"ok"}`. إن لم يرجع، فالمشكلة شبكة لا تطبيق.
- **جدار حماية Windows:** اسمح بالوارد TCP على المنفذ 3002 (قاعدة Inbound Rule) — بدونه لن يصل الهاتف إلى الـ API.
- الهاتف والكمبيوتر على نفس شبكة الـ Wi-Fi؛ الـ API يجب أن يعمل (`pnpm --filter api dev`) وMongo يعمل.
- **للـ web:** `flutter run -d chrome --dart-define=API_BASE_URL=http://127.0.0.1:3002/api/v1`.
- **لـ iOS simulator:** `http://127.0.0.1:3002/api/v1` (على Mac فقط).
- **للـ release:** بلا `--dart-define=API_BASE_URL` سيفشل التطبيق عند البدء (PR #7 — fail-fast مقصود).

---

## 5. CI/CD

### 5.1 `.github/workflows/ci.yml` — الـ workflow الرئيسي

- **الاسم:** `CI`. **المحفزات:** `push` على فروع `[main, 'muse/**']` + `pull_request` (على أي فرع). **الصلاحيات:** `contents: read`. **الـ concurrency:** `ci-${{ github.ref }}` مع `cancel-in-progress: true`. **الأسرار المطلوبة: لا شيء** — لا secret يُشار إليه في أي job. متغيرات عامة: `TURBO_TELEMETRY_DISABLED: 1, DO_NOT_TRACK: 1`.
- **ملاحظة:** المحفز ما زال يشير إلى `muse/**` — فروع محذوفة. تحديث المحفزات إلى `main` + `pull_request` هو workstream 3 المعلّق (انظر §8).
- **الـ jobs** (كلها `ubuntu-latest`؛ `pnpm/action-setup@v4` + `setup-node@v4` Node 20 + pnpm cache + `pnpm install --frozen-lockfile`):

| Job | ماذا يفعل |
|---|---|
| `lint` | `pnpm lint` |
| `type-check` | `pnpm type-check` |
| `build` | `pnpm build` |
| `transaction-gate` | يشغّل MongoDB عبر `docker compose -f docker-compose.dev.yml -f docker-compose.ci.yml up -d --wait`؛ يثبت أن الـ topology فيها PRIMARY عبر `docker exec nest-electronics-mongo mongosh`؛ ثم `pnpm --filter api seed` + `pnpm --filter api indexes:sync` + **`pnpm --filter api test`** (plain `jest`، بلا flags إضافية)؛ تنظيف `down -v` بـ `if: always()`. متغيرات البيئة: `MONGODB_URI: mongodb://127.0.0.1:27017/nest_electronics_ci`، `NEST_TEST_MONGODB_URI: mongodb://127.0.0.1:27017/?replicaSet=nest-test-rs0`، و`JWT_SECRET` مولّد عشوائيًا لكل run (`openssl rand -hex 32`) |
| `contract-gate` | `pnpm --filter api openapi:page:check`؛ ثم `docker compose -f docker-compose.dev.yml up -d --wait` (**الـ dev compose العادي، `rs0`، بلا override الـ CI**)؛ ثم `pnpm --filter api openapi:check`؛ تنظيف `down -v` |

- **تعليقات قياس في الملف (baselines):** قاعدة فارغة = "333 failed / 194 passed"؛ مزروعة بلا indexes = "19 failed / 508 passed"؛ الاثنان معًا = "538/538 green" — هذه أرقام قديمة من زمن كتابة الـ workflow؛ لا تعتبرها أرقام اليوم.
- **ملاحظة مهمة:** على `main`، الـ job ما زال يحتوي خطوتي `seed` و`indexes:sync` اللتين أزالتهما PR #8 (`4eeeae3`) — لأن PR #8 غير مدموجة. وعلى `main` لا يوجد `NODE_OPTIONS --max-old-space-size=4096` في `ci.yml` ولا في `apps/api/package.json` ولا في `apps/api/jest.config.js` — إعداد الـ heap 4096 يعيش فقط على فرع PR #8 (`edde781`)؛ الـ 4096 الوحيدة على `main` هي env خادم الويب في Playwright (`apps/admin/playwright.shared.ts:254,287`، `apps/storefront/playwright.config.ts:234`).

### 5.2 `.github/workflows/mobile.yml` — CI تطبيق Flutter

- **الاسم:** `Mobile`. **المحفزات:** `push` على فروع `[main, phase-1-2-overnight, flutter-app, 'flutter/**', 'muse/**']` مع paths `apps/mobile/**` أو الـ workflow نفسه؛ `pull_request` على نفس الـ paths؛ `workflow_dispatch`. **الصلاحيات:** `contents: read`. **الـ concurrency:** `mobile-${{ github.ref }}` مع `cancel-in-progress: true`.
- **ملاحظة:** المحفزات تشير إلى فروع محذوفة (`phase-1-2-overnight`، `flutter-app`، `muse/**`) — تحديثها جزء من workstream 3.
- **الـ job الوحيد** `analyze-and-test` على `ubuntu-latest` (working directory `apps/mobile`): `actions/checkout@v4` ← `subosito/flutter-action@v2` (Flutter **3.35.7**، channel stable، cache) ← `flutter pub get` ← `flutter analyze` ← `flutter test`. **لا build، لا deploy، لا أسرار.**
- **الحالة:** نجح على `4a4e41b` (run 46154240978) وفق `FLUTTER_AUDIT.md` §1 — أي أنه **عمل** بعد أن كتبت `DECISIONS.md` (D-33) أنه "لم يعمل بعد في الـ CI". الحالة الحالية على `main` **UNVERIFIED من جانبي** — تحقق من تبويب Actions قبل الاعتماد عليه.

### 5.3 `.github/workflows/mobile-apk.yml` — بناء APK (الأهم هنا)

- **الاسم:** `Mobile APK`. **المحفز الوحيد:** `workflow_dispatch` (يدوي فقط — لا يعمل تلقائيًا أبدًا).
- **المدخلات:** مدخل واحد مطلوب `api_base_url` (string، بلا افتراضي): "API base URL the APK talks to — your PC LAN IP, e.g. http://192.168.1.5:3002/api/v1". **لا افتراضي عمدًا** — افتراضي خاطئ كان سيُنتج APK مكسورًا بصمت.
- **الخطوات** (job `build-apk` على `ubuntu-latest`، working directory `apps/mobile`): `checkout` ← Java 17 (`actions/setup-java@v4`، Temurin) ← `flutter-action` 3.35.7 ← **خطوة تحقق من الـ URL**: ترفض `http://10.0.2.2*` و`http://localhost*` و`http://127.0.0.1*` مع `::error:: … Use your PC's LAN IP instead` وخروج 1 ← `flutter pub get` ← `flutter analyze` ← `flutter test` ← `flutter build apk --release --dart-define="API_BASE_URL=${{ inputs.api_base_url }}"` ← `actions/upload-artifact@v4` (الاسم `nest-electro-apk`، المسار `apps/mobile/build/app/outputs/flutter-apk/app-release.apk`، **`retention-days: 30`**) ← خطوة summary.
- **التوقيع الحالي:** الـ release buildType يوقّع بـ **مفتاح الـ debug** (لأن `key.properties` غير موجود في الـ CI) — الـ APK يُثبَّت على جهاز شخصي (السماح بالتثبيت من مصادر غير معروفة) و**يجب ألا يُنشر أبدًا**. الترويسة في الملف تقول ذلك صراحة.
- **الحالة:** **لم يعمل أبدًا** — لا run له في `actions/runs` (آخر 30 run) وقت `FLUTTER_AUDIT.md`؛ أي أن **APK لم يُبنَ أبدًا على CI = UNVERIFIED**. تحقق من تبويب Actions قبل افتراض غير ذلك.
- **ما ينقص APK release موقّعًا صحيحًا من الـ CI:**
  1. **Keystore كـ GitHub secret:** ارفع `upload.jks` كـ secret (مثلًا `ANDROID_KEYSTORE_BASE64` — محتوى الـ `.jks` مشفرًا base64) — **لا تلتزم بالـ `.jks` في الريبو أبدًا** (متجاهَل في `apps/mobile/android/.gitignore`: `key.properties`، `**/*.keystore`، `**/*.jks`).
  2. **Secrets لكلمات المرور:** `ANDROID_KEYSTORE_PASSWORD` (storePassword) و`ANDROID_KEY_PASSWORD` (keyPassword) و`ANDROID_KEY_ALIAS` (keyAlias) كـ GitHub secrets.
  3. **خطوة في الـ workflow** تكتب `apps/mobile/android/key.properties` من الـ secrets قبل الـ build (وتحذفها بعد الـ build إن أمكن)، لأن `build.gradle.kts` يقرأها بالفعل منذ PR #7: إن وُجدت يستخدم توقيع الـ release، وإلا يعود للـ debug مع تحذير.
  4. **توليد الـ keystore (مرة واحدة، على جهاز آمن):** `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000` — ثم **نسخة احتياطية من الـ `.jks` وكلمات المرور خارج الريبو**؛ فقدانها يعني عدم القدرة على تحديث التطبيق المنشور أبدًا.
  5. **API URL للإصدار المنشور:** يجب أن يكون `https://` عامًا (لا LAN IP)؛ الـ `api_base_url` الحالي مصمم لـ APK تجريبي ضد API محلي.
  6. **إصدار/كود الإصدار:** `version: 0.1.0+1` في `pubspec.yaml` — ضع استراتيجية لزيادة `versionCode` مع كل release (وإلا رفض Play Store التحديث).
  7. **الأيقونة والاسم والـ package ID النهائي** (انظر §2.1) قبل أي نشر.

### 5.4 `.github/workflows/secret-scan.yml` — فحص الأسرار

- **الاسم:** `Secret scan`. **المحفزات:** `push` على كل الفروع (`['**']`) + `pull_request`. **الصلاحيات:** `contents: read`. job واحد `secret-scan` على `ubuntu-latest`: `actions/checkout@v4` مع **`fetch-depth: 0`** (load-bearing — الماسح يقرأ كل blob على كل ref) ← `setup-node@v4` (Node 20) ← `node scripts/scan-secrets.mjs` (يختبر الأنماط أولًا ضد canaries). **لا أسرار، لا install، لا DB.** الترويسة تذكر أنه وجد مرة `ANTHROPIC_API_KEY` حيًا في الـ commit الأول (انظر §2.7).

### 5.5 قيد النقل — كيف يصل الكود إلى GitHub (مهم جدًا)

- **التوصيلة (GitHub connector) تستطيع:** القراءة، إنشاء الفروع (`create_branch` — مثبت)، فتح الـ PRs (`create_pull_request` — مثبت)، الدمج (`merge_pull_request` — مثبت).
- **التوصيلة لا تستطيع:** رفع الملفات. `push_files` و`create_or_update_file` يفشلان بـ **403 `Resource not accessible by integration`** على `POST /git/trees` و`PUT /contents` — مثبت ثلاث مرات (28 نوفمبر، 6 ديسمبر مرتين)، **رغم أن تثبيت الـ GitHub App صحيح أصلًا** (Read and write على الكود، All repositories — تحقق المالك بلقطة شاشة 6 ديسمبر 23:41 EET). الإعداد لم يكن السبب أبدًا؛ القيد من ناحية التوصيلة. **لا تعيد المحاولة** — ستفشل وتستهلك بطاقات موافقة.
- **طريق النقل الوحيد العامل:** `git bundle` — يُبنى في الـ sandbox، يُرفع كملف، ينزّله المالك على جهازه، ثم:
  ```powershell
  git fetch .\nest-electro-<name>.bundle <branch>
  git push origin FETCH_HEAD:refs/heads/<branch>
  ```
  (الصيغة القصيرة لـ fetch — الصيغة الكاملة بالـ refspec فشلت مرتين مع git 2.51.2 على Windows.) بعدها تُفتح الـ PR عبر التوصيلة.
- **لا تحاول `git push` من الـ sandbox أبدًا** — مستحيل تقنيًا (لا credentials؛ الـ SSH egress محظور).
- **ملفات الـ bundle في `~/workspace/` لا تعالجها في الـ sandbox** (لا clone/checkout/extract) — فحص أمني سابق وضع علامة عليها؛ المالك يستخدمها على جهازه.

---

## 6. سجل القرارات — القرارات التقنية المهمة ولماذا

### 6.1 أين يعيش سجل القرارات

| الملف | ماذا فيه |
|---|---|
| `apps/mobile/DECISIONS.md` (446 سطرًا) | D-01…D-41 — كل قرارات تطبيق Flutter مع السبب (الجدول أدناه) |
| `docs/P0_DECISIONS.md` (88 سطرًا) | D01–D30 — قرارات الإطلاق P0 وسجل الصلاحية، بتاريخ 2026-10-06، نطاق P0.1 فقط؛ الترويسة تقول إن `OWNER_DECISIONS_2026-10-07.md` (قرارات المالك D01–D30 المعتمدة) يلغي ما يتعارض معه |
| `MUSE_DEFERRED_OWNER_DECISIONS.md` (119 سطرًا) | D-01…D-12 — القرارات المؤجلة للمالك من مهام الواجهات والتدقيق (انظر §7) |
| `docs/status/REPO_STATUS_REPORT.md` §6 | الـ backlog مرتبًا P0/P1/P2 مع تقديرات الجهد |
| `docs/status/FLUTTER_AUDIT.md` §10 | جدول P0/P1/P2 الخاص بالموبايل |
| `docs/architecture/PHASE-1.1-DECISIONS.md` + `docs/architecture/ARCHITECTURE-REVIEW-DOSSIER.md` | قرارات معمارية مبكرة — راجعها قبل تغيير أي بنية |

### 6.2 أهم القرارات (مختصرة — التفاصيل الكاملة في `apps/mobile/DECISIONS.md`)

| # | القرار | لماذا |
|---|---|---|
| D-01 | الفرع الأساسي من `origin/phase-1-2-overnight` @ `5a1fd5c` | كان الأساس الأحدث وقتها |
| D-02 | صور الموبايل تُشتق من `API_BASE_URL` (شكل local افتراضيًا) | الـ API لا يخزّن URLs |
| D-04 | المدونة والـ wishlist: mock repositories موسومة بوضوح | لا endpoint في الـ API |
| D-05 | Riverpod + go_router + dio + freezed | حسب brief المهمة؛ dio يعيّن envelope الخطأ `{ error: { code, message, details } }` |
| D-06 | i18n عربي افتراضي + إنجليزي ثانٍ | كل النصوص عبر `AppLocalizations` |
| D-07 | مجلد iOS موجود لكن لا بناء iOS على Linux | يحتاج Mac |
| D-08 | إلغاء المزامنة الدورية مع GitHub (قرار مالك) | المالك نائم ولا يستطيع الموافقة على البطاقات ليلًا؛ دمج محلي + مزامنة نهائية واحدة |
| D-10 | لا Android SDK في الـ sandbox | البوابات (analyze/test) لا تحتاجه؛ APK لم يُتحقق في الـ sandbox |
| D-12 | توطين المحتوى عبر `Accept-Language` (مُتحقق حيًا) | الـ API يوطّن من الـ header |
| D-13 | الـ nullability في الموديلات من البيانات الحية لا من OpenAPI فقط | الـ spec يعلن حقولًا required يرجعها الـ API الحي `null` |
| D-14 | فن الفئات/hero منسوخ من المتجر | الـ API يرجع `image: null` لكل فئة |
| D-17 | قائمة المنتجات: query غير قابل للتغيير + التنقل كفعل فلترة | `ProductQuery` مصدر حقيقة واحد |
| D-20 | سلة الضيف تنتقل للحساب بضغطة صريحة فقط | لا endpoint دمج؛ التغيير الصامت يفاجئ المستخدم |
| D-21 | `/cart` للضيوف؛ `/checkout` للمصدّقين فقط | `POST /orders` يتطلب session |
| D-23 | Wishlist محلية فقط ويمكن للضيوف الوصول إليها | لا endpoint (G1) |
| D-28 | أيقونة التطبيق مؤقتة؛ PNGs ثنائية | تُستثنى من `push_files` (نص فقط) |
| D-30/D-32 | لا قراءة providers داخل microtasked load؛ إصلاح الـ stuck-spinner | Riverpod يرمي عند قراءة provider بعد تغيّر التبعية |
| D-33 | workflow `mobile.yml` لـ `apps/mobile` فقط | تحليل + اختبار على pushes/PRs التي تمس `apps/mobile/**` |
| D-35 | الخطوط TTFs مضمّنة؛ إزالة `google_fonts` | يعرض الخطوط الحقيقية دون اتصال |
| D-36 | تباين الوضع الداكن #94A3B8 (7.24:1) | القديم 3.90:1 دون AA |
| D-37 | اختبار الحمل: ما يقيسه وما لا يثبته | إثبات تحمل على أجهزة sandbox فقط |
| D-38 | بارامتر البحث `q` لا `search` | الـ API يرفض الحقول غير المعروفة بـ 400 |
| D-40 | تحذير خط CupertinoIcons في `flutter build web` حميد | لا كود يشير إليه |

**قرارات معمارية كبرى خارج الموبايل (من `docs/P0_DECISIONS.md` و`MUSE_DEFERRED_OWNER_DECISIONS.md`):** COD + Wallet/InstaPay يدوي مع تحقق أدمن إلزامي ولا gateway أونلاين للإطلاق؛ محور تنفيذ واحد + محور دفع منفصل؛ EGP integer minor units وشمول الضريبة؛ المال يُشتق server-side من السجلات المخزنة دائمًا؛ لا حقول إضافية مجهولة في الـ API (`forbidNonWhitelisted: true` — أي حقل غير معروف يرجع 400)؛ الـ seed ملفاته جزئية عمدًا؛ Cloudinary مزود الإنتاج المؤكد لكن الحساب لم يُسلَّم.

---

## 7. قرارات معلقة من المالك — وما يفترضه الكود اليوم لكل منها

**لا تنفذ أيًا مما يلي دون قرار صريح من المالك.** الجدول يقول ما يفترضه الكود *اليوم* حتى لا تفاجأ.

| القرار | ما يفترضه الكود اليوم | ما المطلوب من المالك |
|---|---|---|
| **العربية/RTL** | المتجر: لا عربية ولا RTL إطلاقًا (`lang="en"`، خطوط `subsets: ["latin"]` في `apps/storefront/src/app/layout.tsx:50`). الـ API يدعم `Accept-Language: ar` للمحتوى. الموبايل: عربي مثبّت كافتراضي (`locale: const Locale('ar')` في `app.dart`) بلا اختيار لغة من المستخدم/النظام — تكلفة إضافة مختار لغة صغيرة (S) لكن جودة النصوص العربية غير مقيسة وتحتاج مراجعة بشرية. | هل ننفذ RTL للمتجر؟ بأي نطاق (dir + خط + نصوص)؟ وهل يبقى العربي افتراضيًا في الموبايل أم يتبع لغة النظام؟ |
| **الكوبونات والمراجعات (Phase 8)** | لا موديل في الـ API إطلاقًا؛ الأدمن يقرأ/يكتب Supabase مع `DomainNotLiveNotice`؛ الموبايل بلا endpoints ولا واجهة إدخال (التقييم عرض فقط). `MUSE_DEFERRED_OWNER_DECISIONS.md` D-08: النطاق نفسه غير محسوم. | هل تُبنى كوبونات/مراجعات في الـ API (نطاق Phase 8 الكامل) أم تُزال من الأدمن حتى تُبنى؟ وما الحقول والقواعد (خصم؟ حد استخدام؟ موافقة على المراجعات؟)؟ |
| **الشحن (shipping)** | 27 سعرًا للمحافظات عبر `shipping:seed`؛ لا صف احتياطي (collection فارغة = كل checkout يفشل)؛ لا تكامل مع شركة شحن؛ الرسوم integer piastres؛ `FREE_SHIPPING_THRESHOLD` متغير بيئة. جدول الأسعار نفسه مفتوح الأجزاء (D-04/D-05 في `MUSE_DEFERRED_OWNER_DECISIONS.md`). | جدول الأسعار النهائي (المحافظات المشمولة + الرسوم)؛ هل نضيف شركة شحن؟ هل يوجد شحن مجاني فوق حد؟ |
| **بوابة الدفع (payment gateway)** | **لا gateway أونلاين — قرار مقصود من المالك.** COD + تحويل يدوي فقط؛ كل ما يخص الدفع اليدوي موجود ومختبر (انظر §3.4)؛ `MANUAL_PAYMENT_*` في الـ env قيم تجريبية؛ لا SDK لأي gateway في أي تطبيق. القرارات المؤجلة: Stripe/Paymob/PayTabs/Fawry كلها "deferred" في `docs/P0_DECISIONS.md`. | هل يبقى الدفع يدويًا للإطلاق؟ وإن أردنا gateway لاحقًا: أي مزود؟ وأرقام الاستقبال الحقيقية + المُحققون المصرّح بهم (D-01/D-03)؟ |

**قرارات معلقة أخرى (من `MUSE_DEFERRED_OWNER_DECISIONS.md` D-01…D-12):** حساب Cloudinary (D-01)؛ بيانات الاستقبال الحقيقية للمدفوعات اليدوية (D-02)؛ المُحققون المصرّح بهم (D-03)؛ نصوص السياسات (D-05)؛ قناة التواصل العامة (D-06)؛ سلوك المدونة عند غياب Supabase — D-07 (التدقيق يوصي بـ fail-soft؛ القرار متروك للمالك عمدًا)؛ حذف ملفات الوسائط اليتيمة — D-09 (384 ملفًا / ~478 MB)؛ تدقيق التبعيات `pnpm audit` — D-11؛ Playwright في الـ CI — D-12.

---

## 8. الخطوات التالية المقترحة — بالترتيب

الجهد: **S** = ساعات، **M** = أيام، **L** = أسابيع. الترتيب حسب الاعتمادية والخطر، لا حسب السهولة.

| # | الخطوة | الجهد | لماذا هنا |
|---|---|---|---|
| 1 | **إخضرار PR #8**: إيجاد سبب الـ ECONNRESET من دليل جديد في الـ CI (لوج الـ run الكامل عبر المتصفح؛ فحص إعدادات اتصال الـ driver تحت ظروف الـ CI) — لا تلمس الاختبارات الثلاثة دون موافقة المالك | M | بدونه لا يُدمج أول PR، وكل الـ workstreams التالية متوقفة خلفه |
| 2 | تحديث وصف PR #8 ليغطي الكوميتات الثلاثة + دمجها (المالك يدمج) | S | الوصف الحالي يغطي الكوميت الأول فقط |
| 3 | فحص حي لفجوة الـ proxy في `/admin` ضد build من `main` (تأكيد أو نفي §2.4) | S | ادعاء غير مؤكد على `main`؛ رخيص التحقق |
| 4 | تحديث محفزات الـ workflows للفروع المحذوفة (`ci.yml` و`mobile.yml`) — workstream 3 | S | الـ CI لا يعمل على كل الفروع كما يجب |
| 5 | تشغيل `mobile-apk.yml` + تثبيت الـ APK على جهاز حقيقي ضد API محلي (LAN IP) | S | أول دليل أن APK يُبنى أصلًا |
| 6 | توقيع release صحيح عبر GitHub secrets (keystore + key.properties) — انظر §5.3 | S–M | بدونه لا يوجد APK قابل للنشر |
| 7 | ثغرات التبعيات (workstream 2): `pnpm audit` جديد + ترقية `next` (RCE) و`handlebars`/`mongoose`/`proxy-addr`/`sharp`/`multer` إلى نسخ مسددة؛ الهدف 0 critical؛ أي major version يحتاج موافقة المالك أولًا | M | 9 critical منها RCE في `next` — أخطر بند بعد الـ CI |
| 8 | تأكيد `pnpm install` الحقيقي على جهاز حقيقي (الـ lockfile) | S | لم يُتحقق أبدًا |
| 9 | تقرير ترقية حزم Flutter فقط (workstream 4: riverpod 2→3، go_router 14→أحدث، freezed 2→3) — **اسأل المالك أولًا؛ لا تنفذ** | S | ديون ترقية، ليست blocker الآن |
| 10 | قرار بشأن الفروع غير المدموجة (§1.5): دمجها أو إسقاطها بوعي — خصوصًا `muse/frontend-final-blockers` (إصلاح CSP + المدونة + بوابات خضراء) | L | أكبر كتلة عمل غير مدموجة؛ تركها معلقة يضاعف الـ drift |
| 11 | بيئة staging كاملة (Mongo replica set + seed + indexes + staff + Cloudinary + Brevo domain) | L | شرط أي إطلاق |
| 12 | قرار العربية/RTL من المالك ثم التنفيذ (§7) | L | يمس كل الواجهات |
| 13 | ترحيل coupons/reviews إلى الـ API أو إزالتها من الأدمن (Phase 8) (§7) | L | يزيل Supabase من الأدمن ويوحد مصدر البيانات |
| 14 | E2E smoke على مسار الشراء الكامل (register ← cart ← checkout ← order) | M | لا يوجد e2e عامل على `main` |
| 15 | فاتورة PDF للعميل/الأدمن | M | مطلوب في الـ backlog (P1) |
| 16 | إشعارات حالة الطلب + outbox/retry للبريد | M | البريد بلا retry/outbox اليوم |
| 17 | نظافة الريبو: 56 ملف `.md` في الجذر + 139 PNG + `admin-dashboard-audit/` + `admin-redesign-exploration/` + `.migration-backup/` (وفيه مفتاح قديم ميت) + أرشفة تقارير الوكلاء القديمة | S–M | يقلل الضجيج وخطر الخلط بين الوثائق |
| 18 | الأيقونة والاسم والـ package ID النهائي للموبايل (§2.1) | S | يجب أن يُحسم قبل أي نشر |

---

## 9. ملحق — ملاحظاتي على تقريري التدقيق (أين أختلف، وبالدليل)

قرأت `docs/status/REPO_STATUS_REPORT.md` و`docs/status/FLUTTER_AUDIT.md` كاملين. معظم ما فيهما صحيح؛ وفيما يلي ما أختلف فيه أو أصححه — كل بند بدليله:

1. **افتراض "PR #8 أصلحت الـ Transaction gate" (في طلب التسليم نفسه) — خطأ.** PR #8 مفتوحة وغير مدموجة، والـ CI أحمر على `a1ce713` (run #16، 06:11 EET 7 ديسمبر 2026 — https://github.com/kerolles2003/Nest_Electro/actions/runs/47741976512). التفاصيل في §1.4.
2. **"Wallet/InstaPay COMPLETELY UNBUILT" — ادعاء قديم خاطئ، والتقريران أنفسهما يقولان ذلك.** `REPO_STATUS_REPORT.md` §1.5/§4.7 يصححه صراحة ("اتعملوا فعلاً — عكس تقارير الأوديت القديمة… التقارير دي stale")، و`FLUTTER_AUDIT.md` §5 يؤكد وجود `/orders/{id}/payment/resubmit`. وتأكدت بنفسي من الكود على `main`: `apps/api/src/modules/orders/application/payment-verification.service.ts` + `PENDING_VERIFICATION` في `order.schema.ts` + بوابة PAY-3 في `order-lifecycle.service.ts:421-479`. الخلاف هنا مع **التقارير القديمة المقتبسة**، لا مع التقريرين الحاليين.
3. **"الأدمن مشدود لـ Supabase في 9 ملفات (coupons, reviews, audit log, login)"** (`REPO_STATUS_REPORT.md` §1.8/§4.6) — **غير دقيق في بند الدخول.** على `main`، الدخول في الأدمن عبر الـ API (`apps/admin/src/actions/admin-auth.actions.ts`؛ إشارات Supabase فيه تعليقات عن التطبيق القديم) والهوية من `GET /auth/me`. التقسيم الدقيق على `main`: الكوبونات والمراجعات تقرأ Supabase؛ **كتابة** سجل التدقيق تذهب إلى Supabase (`admin_audit_logs`) بينما **قراءة** صفحة audit-log تأتي من الـ API؛ الدخول API فقط (الدليل: `apps/admin/src/lib/audit/log-action.ts:82-85`؛ `apps/admin/src/app/(dashboard)/audit-log/page.tsx` يستخدم `tryApi`).
4. **عدد routes المتجر في `REPO_STATUS_REPORT.md`: 23 في جدول الـ build مقابل 26 في قائمة §4.5 — الصحيح 23.** عددت بنفسي: `find apps/storefront/src/app -name "page.tsx" | wc -l` = 23 على `main` @ `3a017074`. الأدمن 16 في كلتا الروايتين وبالعد (16).
5. **"78 spec / 1295 test case"** (`REPO_STATUS_REPORT.md`) — **مؤكد بدون دليل في التقرير نفسه**: التشغيل الكامل لم يكتمل (UNVERIFIED في التقرير)، وسُجل 149 اختبارًا PASS على الأقل فقط. أعد العد بنفسك.
6. **"production-readiness ≈ 0%" مقابل total "≈6/10"** (نفس التقرير) — توتر ظاهري لم يوفَّق بينهما؛ المقصودان مختلفان (جاهزية مقابل متوسط scorecard) لكن التقرير لا يشرح ذلك. لا تعتبرهما رقمًا واحدًا.
7. **ادعاء الواجهات أن قائمة sign-out لا تفتح أبدًا** (تقرير التدقيق المعماري غير المدموج، finding F-AD-11) — **خطأ؛ صححته مهمة التحقق المستقلة على الفرع نفسه:** الفشلان في e2e كانا bug في الـ locator (الاختبار يبحث عن `button` بينما العنصر Radix `menuitem`)؛ القائمة تفتح، وتسجيل الخروج يعمل، والتوكن يُلغى server-side (مثبت 2/2). لا تعتمد الادعاء الأصلي.
8. **"أي إصلاح لـ CSP يغيّر نص السياسة المعتمدة" — خطأ.** مهمة الـ blockers أثبتت أن حذف ملفات `loading.tsx` الثلاثة يحل المشكلة **بدون أي تغيير في نص السياسة** (byte-identical) — على الفرع `muse/frontend-final-blockers` فقط؛ على `main` ما زالت الملفات موجودة والمشكلة قائمة.
9. **إعداد الـ heap 4096 للـ Jest غير موجود على `main`.** الـ `NODE_OPTIONS --max-old-space-size=4096` يعيش فقط على فرع PR #8 (`edde781`)؛ على `main` لا يوجد في `ci.yml` ولا `apps/api/package.json` ولا `apps/api/jest.config.js` — والـ 4096 الوحيدة على `main` هي env خادم الويب في Playwright. لا تفترض أن الإصلاح "موجود" لمجرد أنه موثق في PR مفتوح.
10. **`mobile-apk.yml` "لم يعمل أبدًا" — صحيح وقت `FLUTTER_AUDIT.md`، ولم أتحقق من الحالة الحالية.** تحقق من تبويب Actions؛ إن عمل منذ ذلك الحين فهذا البند قديم. وبالمقابل، ادعاء `DECISIONS.md` (D-33) أن workflow `Mobile` "لم يعمل بعد في الـ CI" **تجاوزه الزمن**: `FLUTTER_AUDIT.md` يسجل نجاحه على `4a4e41b` (run 46154240978).
11. **مسارات الـ mocks في توثيق الموبايل لا تطابق الشجرة** (انظر §2.1): `MockBlogRepository` و`mock_*_repository.dart` غير موجودة على `main`؛ المدونة `PlaceholderScreen` والـ wishlist repository محلي. اعتمد الكود.
12. **ادعاء "WCAG AA, axe sweep 0 violations" للموبايل — غير مؤكد.** `FLUTTER_AUDIT.md` نفسه يسجله UNVERIFIED (الفحص غير قابل لإعادة الإنتاج هنا)، و`Semantics`/`semanticLabel` = 0 في `apps/mobile/lib`. الادعاء يغطي تباين الألوان فقط.
13. **تطابق DTOs مع OpenAPI: صفر mismatch في *الأسماء* فقط** (68 class في `FLUTTER_AUDIT.md`) — الـ types والـ nullability وقيم الـ enums **UNVERIFIED** (السكربت قارن الأسماء فقط). لا تعتبره contract test.
14. **نسبة الإنجاز "70-75%" (موبايل) و"65–70% من نطاق الإطلاق" و"≈0% production-ready"** — كلها تقديرات بلا اشتقاق معروض في التقريرين. استخدمها كإحساس عام لا كأرقام.

---

## 10. كيف تتحقق من هذا الملف بنفسك (أوامر سريعة)

```bash
git log --oneline -3 main                       # يجب أن يكون الرأس 3a017074
git ls-tree -r --name-only main -- apps/mobile/ | wc -l   # 240 ملفًا للموبايل
find apps/storefront/src/app -name "page.tsx" | wc -l     # 23
find apps/admin/src/app -name "page.tsx" | wc -l          # 16
grep -rn "JwtStrategy\|PassportStrategy" apps/api/src      # لا نتائج — حارس مخصص
grep -rn "supabase" apps/api/src --include="*.ts" | grep -v "^\s*//" | grep -vi "^\s*\*"  # يجب أن يكون فارغًا تقريبًا (تعليقات فقط)
grep -rn "supabase" apps/mobile/lib apps/mobile/test      # تعليق واحد فقط
jq '.paths|keys|length' docs/api/openapi.v1.json           # 74 endpoint
pnpm --filter api test                                     # التشغيل الكامل للـ API (يحتاج replica set — انظر §4)
flutter analyze && flutter test                            # من apps/mobile
```

---

*نهاية التسليم. إن وجدت في هذا الملف خطأً، صححه في نفس الملف عبر PR — الوثيقة تعيش مع الكود، لا في المحادثات.*
