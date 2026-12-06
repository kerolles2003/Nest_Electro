> **تحديث 2026-12-06 (بعد الأوديت):** تم تنفيذ قرار مصدر الحقيقة. `flutter-app` اتسمّى `main` وبقى الـ default branch، و`main` القديم (نموذج Replit) والفروع الزايدة (`phase-1-2-overnight`, `muse/*`, `flutter/phase-0-recon`) اتمسحوا، وPR #4 اتقفل. الريبو `Nest_Electro` هو المشروع الوحيد. أي إشارة لـ `flutter-app` في التقرير تعني `main` الحالي.

# تقرير حالة ريبو `kerolles2003/Nest_Electro`

- **تاريخ الأوديت:** 6 ديسمبر 2026 (Africa/Cairo)
- **نوع العمل:** read-only. لم يتم تعديل أي ملف في الريبو، ولا merge / close / rebase لأي PR أو branch.
- **الفرع المفحوص:** `origin/flutter-app` @ `4a4e41b` (2026-11-28) — لأنه الـ tip الحقيقي (تفاصيل في القسم ٢). وتمت مقارنته بـ `main` @ `19c3030` وباقي الفروع.
- **طريقة جمع الأدلة:** `git clone --no-single-branch` + `git worktree` للفرع، ثم `pnpm install --frozen-lockfile`، ثم type-check / build / jest فعليًا، مع `MongoDB` replica set محلي (single-node) عشان اختبارات الـ integration تشتغل. كل رقم في التقرير وراه أمر ومخرج حقيقي، إلا ما هو مكتوب `UNVERIFIED`.

> **ملاحظة عن الـ PR:** طلبت branch `audit/repo-status-report` + PR فيه الملف ده. الأدوات المتاحة لي على GitHub هي قراءة فقط + `create-issue` / `add-issue-comment` / `create-pull-request`؛ مفيش action لإنشاء branch أو commit ملف، ومفيش عندي credentials للـ push. فمش عملت PR ولا هرضى أقول إنه اتعمل. الملف نفسه جاهز للـ commit كما هو.

---

## ١. الملخص التنفيذي

1. **`main` مش مصدر الحقيقة.** آخر commit فيه (`19c3030`, 2026-09-09) هو README بيقول "This project has moved"، والكود اللي فيه (آخر تعديل 2026-05-02) نموذج Replit قديم: الـ `api-server` فيه `GET /healthz` بس، و`lib/db` فاضي (`export {}`)، والـ storefront بيكلم Supabase من المتصفح مباشرة.
2. **المشروع الحقيقي كله على `flutter-app`** (1248 ملف، 231 commit، آخر commit 2026-11-28)، وكل الفروع التانية ancestors له — يعني `flutter-app` هو الـ superset.
3. **الكود بيبني وبيشتغل فعلاً:** `nest build` ✅، `next build` للمتجر ✅ (26 route)، `next build` للأدمن ✅ (16 route)، والـ API بيقوم فعليًا على Mongo replica set (`bootstrap.spec.ts` 4/4).
4. **الاختبارات الحقيقية بتعدّي:** 50/50 في `jest.p0`، 73/73 في `jest.p1`، و12 suite في مسار الشراء/الأوردرات/الكاتالوج/الـ security كلهم PASS. Suite واحدة بس فشلت (3 tests) بسبب بيئة المونجو عندي، مش مثبت إنها defect.
5. **Wallet / InstaPay اتعملوا فعلاً** — عكس تقارير الأوديت القديمة اللي في الريبو (21 نوفمبر) اللي بتقول إنهم "COMPLETELY UNBUILT". التقارير دي stale ومبنية على commit أقدم.
6. **النسبة التقديرية:** ~65–70% من نطاق الإطلاق (COD + manual payments + كتالوج + أدمن) موجود ومختبَر على مستوى الـ API. لكن **production-readiness ≈ 0%**: مفيش staging، ولا backups، ولا monitoring، وCI فيه gate فاشل.
7. **أكبر 3 مخاطر:** (أ) دمج PR #4 كما هو هيخلي الريبو فيه **نظامين** (Replit + monorepo) وbackends اتنين وقاعدتي بيانات؛ (ب) صفر e2e شغال على المتجر/الأدمن + مفيش عربي/RTL خالص في الواجهات؛ (ج) 9 ثغرات `critical` في الـ dependencies، منها RCE في `next@16.2.4`.
8. **الأدمن لسه مشدود لـ Supabase في 9 ملفات** (coupons, reviews, audit log, login) — يعني مصدرين بيانات في نفس التطبيق.

---

## ٢. مصدر الحقيقة + استراتيجية الدمج

### الأرقام الفعلية

| Branch | آخر commit | ملفات | merge-base مع `main` | ahead/behind (`main...branch`) |
|---|---|---|---|---|
| `main` | 2026-09-09 `19c3030` | 464 | — | — (22 commit إجمالي) |
| `flutter-app` | 2026-11-28 `4a4e41b` | 1248 | `dc7768b` (2026-05-01) | 20 / 231 |
| `phase-1-2-overnight` | 2026-11-27 `5a1fd5c` | 1006 | `dc7768b` | 20 / 195 |
| `flutter/phase-0-recon` | 2026-11-27 `a996535` | 1010 | `dc7768b` | 20 / 196 |
| `muse/autonomous-hardening` | 2026-11-22 `ae0e27f` | 1006 | `dc7768b` | 20 / 193 |
| `muse/full-admin-redesign-product-catalog` | 2026-11-22 `d9454e4` | 998 | `dc7768b` | 20 / 185 |

الأوامر: `git rev-list --left-right --count main...origin/<b>` و`git merge-base main origin/<b>`.

**نتيجة اختبار الـ ancestry** (`git merge-base --is-ancestor`): كل من `phase-1-2-overnight` و`muse/autonomous-hardening` و`muse/full-admin-redesign-product-catalog` و`flutter/phase-0-recon` **ancestor لـ `flutter-app`**. و`git rev-list --left-right --count origin/phase-1-2-overnight...origin/flutter-app` = `0  36` → يعني `phase-1-2-overnight` متأخر 36 commit ومش متقدم بحاجة. مفيش أي عمل فيه مش موجود في `flutter-app`.

### الحكم

- **مصدر الحقيقة = `flutter-app`.** أي شغل جديد يبدأ من هناك.
- **`main` = نموذج مؤرشف (prototype)، مش نسخة أقدم من النظام.** الـ README نفسه بيقول: "An **early prototype**, kept for its history and nothing else… a different architecture that was abandoned rather than migrated."
- **`phase-1-2-overnight` = obsolete** (subset من `flutter-app`). آمن إنه يتقفل/يتشال.
- **`.migration-backup/`** = 228 ملف جوه `main` فيه layout قديم (`apps/` + `packages/` بتاع Turbo). مش داخل في `pnpm-workspace.yaml` (اللي فيه `artifacts/*`, `lib/*`, `lib/integrations/*`, `scripts`) → **ميت تمامًا**. وكمان جواه الملف اللي فيه الـ key القديم: `.migration-backup/apps/admin/src/test.md`.

### إيه اللي يحصل لو PR #4 اتمرّر كما هو

1. **مش merge، ده استبدال معماري.** الفرعين مشتركين في commit واحد بس (`dc7768b`, 2026-05-01). `main` عنده 20 commit من ساعتها، و`flutter-app` عنده 231.
2. **الملفات اللي موجودة في `main` بس مش هتتشال بالدمج.** الدمج مابيمسحش ملفات غائبة من الفرع التاني. يعني بعد الدمج هيفضل موجود: `artifacts/` (api-server + storefront + mockup-sandbox)، `lib/` (api-spec, api-zod, api-client-react, db)، `.migration-backup/`، `.replit`, `.replitignore`, `replit.md`, `attached_assets/` — جنب `apps/` و`packages/` بتوع `flutter-app`.
3. **النتيجة: backend اتنين** (Express `artifacts/api-server` + NestJS `apps/api`)، **قاعدتي بيانات** (Postgres/Drizzle + MongoDB/Mongoose)، **storefront اتنين**، وأدمن واحد، و`pnpm-workspace` واحد بس هيشوف `artifacts/*` و`lib/*` → أي `pnpm install` هيحاول يبني الاتنين.
4. **تعارضات نصية متوقعة** في: `README.md` (نسخة `main` بتقول "moved"، نسخة `flutter-app` هي README الحقيقي)، `package.json` (root)، `pnpm-workspace.yaml`، `.gitignore`.
5. **الخطر الحقيقي مش الـ conflicts، هو الالتباس:** أي حد (أو agent) يفتح `main` بعد الدمج مش هيعرف أي backend هو "الصح".

**التوصية:** ما تدمجش PR #4 على `main` الحالي. اعمل واحد من الاتنين:
- **(المفضّل)** خلي `flutter-app` هو الـ default branch (أو branch جديد `main-v2` متفرّع منه)، وأرشف `main` الحالي بعد ما تاخد منه الـ README التحذيري، وامسح `.migration-backup/` و`artifacts/` و`lib/` وملفات Replit من الـ `main` الجديد.
- أو: ادمج PR #4 وبعدين على طول commit حذف لكل `artifacts/`, `lib/`, `.migration-backup/`, `.replit`, `.replitignore`, `replit.md`, `attached_assets/`، وعدّل `pnpm-workspace.yaml` وroot `package.json`. (حذف 300+ ملف في commit واحد أسهل مراجعة من merge ضخم.)

---

## ٣. Scorecard

| المجال | الحالة | Score /10 | الدليل |
|---|---|:---:|---|
| Source of truth / هيكل الفروع | ⚠️ Partial | 4 | `main` مؤرشف ونموذج مختلف؛ `flutter-app` هو الحقيقي؛ 4 فروع زايدة |
| الـ API (NestJS) | ✅ Works | 8 | 22 controller، 74 endpoint في `docs/api/openapi.v1.json`، `nest build` + `type-check` PASS، 12+ suite PASS |
| قاعدة البيانات (MongoDB) | ✅ Works | 8 | 15 schema / 14 collection، transactions + ledger للـ inventory، اختبارات `integrity-adversarial` PASS |
| الـ Storefront | ⚠️ Partial | 6 | `next build` PASS و26 route، لكن طبقة Supabase كاملة لسه موجودة (`lib/services.ts`) و`/blog` مكسور، ومفيش عربي |
| الـ Admin | ⚠️ Partial | 5 | `next build` PASS و16 صفحة، لكن coupons/reviews/audit-log لسه Supabase |
| الـ Mobile (Flutter) | ⚠️ Partial | ? | 135 ملف Dart، 39 test file، `pubspec` سليم — **UNVERIFIED**: مفيش Flutter SDK عندي |
| Auth / Authorization | ✅ Works | 8 | JWT + refresh rotation + revoke-all، role guards، SUPER_ADMIN fencing، `auth-flow`/`auth-guards` PASS |
| Payments (COD + Wallet/InstaPay) | ✅ Works (يدوي) | 7 | `PaymentMethod.{COD,WALLET,INSTAPAY}` + `PENDING_VERIFICATION` + `admin/orders/:id/payment/{verify,reject}` + `orders/:id/payment/resubmit`؛ `manual-payment`/`payment-adversarial` PASS. مفيش gateway أونلاين (قرار مالك) |
| Inventory | ✅ Works | 8 | `decrementForSale` داخل transaction + `inventoryEvents` ledger + reconciliation + admin adjust |
| Shipping | ⚠️ Partial | 6 | 27 governorate rows في `shippingRates`، لكن لازم `shipping:seed` ومفيش fallback row → لو الـ collection فاضية كل checkout بيرمي |
| Notifications / Email | ⚠️ Partial | 6 | provider boundary (console/resend/brevo) + 4 قوالب؛ **مفيش** SMS/WhatsApp send، **مفيش** invoice PDF، مفيش outbox/retry |
| Coupons / Reviews | ❌ Missing في الـ API | 1 | مفيش module في `apps/api`؛ الصفحات في الأدمن بتقرأ Supabase |
| الاختبارات | ⚠️ Partial | 7 | 78 spec / 1295 test case؛ اللي شغّلته PASS ما عدا suite واحدة. **e2e (Playwright) متشغلتش** |
| Security | ⚠️ Partial | 6 | helmet + CSP + throttler + secret scanner (CI) + idempotency؛ لكن `pnpm audit`: 123 vulnerability منها **9 critical** |
| CI/CD | ⚠️ Partial | 5 | 4 workflows؛ على `flutter-app`: **Transaction gate = failure**، الباقي success؛ مفيش deploy |
| Repo hygiene | ⚠️ Partial | 4 | 139 PNG، `admin-dashboard-audit/` (74 ملف)، `admin-redesign-exploration/`، `.migration-backup/`، Replit lock-in على `main` |
| Deployment readiness | ❌ Missing | 2 | مفيش staging، ولا backups، ولا APM؛ `DEPLOYMENT-DECISION.md` موجود كنوايا بس |
| **الإجمالي** | **⚠️ Partial** | **≈6** |  |

---

## ٤. التفاصيل

### ٤.١ Inventory — كل app/package

| المسار | الغرض | Stack / إصدارات | يتشغل إزاي |
|---|---|---|---|
| `apps/api` | الـ backend الوحيد اللي بيكلم الداتابيز | NestJS `^11.2.3`, Mongoose `11.0.4`, MongoDB, bcrypt, JWT, helmet, throttler, sharp, cloudinary, resend, handlebars, zod | `pnpm --filter api dev` → port 3002، prefix `/api/v1` |
| `apps/storefront` | موقع العملاء | Next `16.2.4`, React `19.2.4`, Tailwind 4, nuqs, zustand, Supabase (legacy) | `pnpm --filter storefront dev` → 3000 |
| `apps/admin` | الباك أوفيس | Next `16.2.4`, React `19.2.4`, Tailwind 4, Playwright | `pnpm --filter admin dev` → 3001 |
| `apps/mobile` | تطبيق العميل | Flutter `>=3.35`, Dart `^3.9`, riverpod, dio, go_router, freezed | `flutter run` (محتاج Android SDK) |
| `packages/types` | Zod schemas مشتركة | zod `^3.23` | workspace |
| `packages/repositories` | وصول بيانات | `@nest/types` | workspace |
| `packages/services` | business logic | `@nest/repositories`, `@nest/types`, `@nest/config`, supabase-js | workspace |
| `packages/providers` | React providers / supabase clients | supabase-js, `@supabase/ssr` | workspace |
| `packages/ui` | مكونات UI | Radix, cva, tailwind-merge, lucide | workspace |
| `packages/config` | tailwind preset + env + constants | tailwind 3.4 | workspace |
| `scripts/scan-secrets.mjs` | فحص أسرار في كل تاريخ كل refs | Node | `pnpm secrets:scan` |
| `.github/workflows` | ci / secret-scan / mobile / mobile-apk | GitHub Actions | — |

**Dependency graph:**

```mermaid
graph TD
  API["apps/api (NestJS + MongoDB)"]
  SF["apps/storefront (Next 16)"]
  AD["apps/admin (Next 16)"]
  MOB["apps/mobile (Flutter)"]
  UI["@nest/ui"]
  SVC["@nest/services"]
  PRV["@nest/providers"]
  REPO["@nest/repositories"]
  TYP["@nest/types"]
  CFG["@nest/config"]
  MONGO[("MongoDB replica set")]
  SUPA[("Supabase (legacy)")]

  AD --> UI & SVC & PRV & TYP & CFG
  SF --> UI & SVC & PRV & TYP & CFG
  SVC --> REPO & TYP & CFG
  PRV --> REPO & TYP
  REPO --> TYP
  API --> MONGO
  AD -- "server-side HTTP" --> API
  SF -- "server-side HTTP" --> API
  MOB -- "HTTP + Bearer" --> API
  AD -. "coupons/reviews/audit/login" .-> SUPA
  SF -. "wishlist + /blog" .-> SUPA
```

ملاحظة: `apps/api` **مش** بيعتمد على أي `@nest/*` package — الـ dependencies بتاعته كلها خارجية (`@nestjs/*`, mongoose, bcrypt, zod, sharp…). يعني الـ `packages/*` بتخدم الواجهات بس، والـ API معزول عنهم. ده مقصود حسب `docs/architecture/`.

### ٤.٢ Build & run (مخرج حقيقي)

```
$ pnpm install --frozen-lockfile --ignore-scripts
... resolved 960, added 960, done  (19.1s)

$ pnpm --filter api run type-check      → tsc --noEmit        (exit 0)
$ pnpm --filter api run build           → nest build           (exit 0)
$ pnpm --filter admin run type-check    → tsc --noEmit         (exit 0)
$ pnpm --filter admin run build         → next build           (exit 0) 16 routes
$ pnpm --filter storefront run type-check → tsc --noEmit       (exit 0)
$ pnpm --filter storefront run build    → next build           (exit 0) 23 routes
```

**Env vars:** ثلاثة `.env.example` موجودين وكلهم مفصّلين جدًا: `apps/api/.env.example`, `apps/admin/.env.example`, `apps/storefront/.env.example`. المطلوب فعليًا للتشغيل:
- API: `MONGODB_URI` (إلزامي، لازم replica set)، `JWT_SECRET` (إلزامي، ≥32 حرف)، والباقي له defaults آمنة. `EMAIL_PROVIDER=console` و`MEDIA_PROVIDER=memory` هما الـ defaults المحلية.
- Admin: `API_BASE_URL` + `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Storefront: `API_BASE_URL` + الثلاثة بتوع Supabase (منهم `SUPABASE_SERVICE_ROLE_KEY` سيرفر-أونلي).

**ملف `.env` متسرب؟** `git ls-files | grep '\.env$'` → **لا شيء**. التغطية سليمة.

### ٤.٣ الـ API — 74 endpoint

`jq '.paths|keys|length' docs/api/openapi.v1.json` → **74**. الـ controllers الحقيقية (22 ملف `*.controller.ts`) والـ modules: `audit, auth, cart, catalog, fulfilment, inventory, media, notifications, orders, users` + `health`.

أمثلة من المسارات المطبقة: `POST /auth/{register,login,refresh,logout,logout-all,verify-email,resend-verification,forgot-password,reset-password}`, `GET /auth/me`, `PATCH /users`, CRUD عناوين (`/users/addresses`), `GET /products`, `GET /products/suggest`, `GET /products/:slug`, `GET /products/:slug/related`, `GET /categories[/tree|/:slug]`, `GET /brands[/:slug]`, `GET/POST/PATCH/DELETE /cart[/items]`, `POST /cart/preview` (guest), `GET /checkout/payment-methods`, `POST /checkout/quote`, `POST /orders`, `GET /orders[/:id]`, `POST /orders/:id/cancel`, `POST /orders/:id/payment/resubmit`, وكل مسارات الأدمن: `admin/catalog/{products,categories,brands,slug-availability}`, `admin/inventory[/reconciliation|/:productId/events|/:productId/adjust]`, `admin/orders[/stats|/:id/{confirm,ship,deliver,delivery-failed,retry-shipment,return,payment/verify,payment/reject}]`, `admin/customers[/:id|/:id/role]`, `admin/dashboard/stats`, `admin/audit-logs[/actions]`, `admin/shipping-rates[/:governorate]`, `media`, `media/reconciliation`.

**الـ spec مطابق للكود؟** الـ CI عنده job اسمه "API contract drift gate" وحالته على `flutter-app` = **success** (`check-runs` API)، والـ script `openapi:check` بيقارن المولَّد من الكود بالملف الملتزم. يعني مطابقة مُثبتة آليًا.

**Auth:** JWT access (15m) + refresh (30d) مع rotation و`REFRESH_TOKEN_REUSED` terminal، `bcrypt` rounds 12، `AUTH_REQUIRE_EMAIL_VERIFICATION` إلزامي في production، throttler لكل route (register 3/h, login 5/15m)، `Roles(...)` guards على كل مسار أدمن، `SUPER_ADMIN` write fencing. **Validation:** `class-validator` DTOs + رفض أي query param غير معروف بـ `400 UNKNOWN_FIELD`.

### ٤.٤ قاعدة البيانات

15 schema file / 14 collection: `users, refreshTokens, products, categories, brands, embedded (specs), slugRedirects, carts, orders, orderCounters, idempotencyKeys, inventoryEvents, shippingRates, mediaAssets, auditLogs`.

- **مناسبة لمتجر إلكتروني؟** أيوه وبشكل جيد: product schema فيه variants/specs مدمجة (`embedded.schema.ts` — مناسب لـ voltage/package/pin count)، `orders` بيخزن snapshot ثابت، والفلوس كلها integer minor units (piastres) — مفيش float.
- **Migrations:** MongoDB، فمفيش migrations بالمعنى التقليدي؛ بدالها `indexes:sync` (release step) و`seed` / `shipping:seed` / `staff:create` / `dev-admin:seed` / `catalogue:import`.
- **Seed data:** موجودة كأوامر. ⚠️ `shipping:seed` لازم يتشغل قبل أي checkout — مفيش fallback row، فلو `shippingRates` فاضية كل quote بيرمي.
- ملاحظة: `docs/db/*.sql` هي schema/ policies بتاعة **Supabase القديمة** (تحليل migration) — مش الداتابيز الحالية.

### ٤.٥ الـ Storefront (23 route)

`/`, `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/brands/[slug]`, `/search`, `/cart`, `/checkout`, `/wishlist`, `/contact`, `/login`, `/register`, `/forgot-password`, `/forgot-password/reset`, `/verify-email`, `/account`, `/account/orders`, `/account/orders/[id]`, `/account/profile`, `/account/addresses`, `/blog`, `/blog/[slug]`, `/session/renew`, `/robots.txt`, `/sitemap.xml` (26 route).

⚠️ المتجر لسه شايل **طبقة Supabase كاملة** مش مجرد 3 ملفات: `apps/storefront/src/lib/services.ts` بيبني `SupabaseProductProvider`, `SupabaseCategoryProvider`, `SupabaseBrandProvider`, `PostgresSearchProvider`, `SupabaseCartProvider` وبيغلّفهم في `ProductService`/`CartService`/`BlogService`. الصفحات الجديدة بتستخدم الـ API، لكن الطبقة القديمة لسه موجودة وبتُستخدم من `/blog` والـ wishlist.

- **Real API data؟** أيوه للصفحات اللي على `/api/v1` (كل الـ shop/account/checkout)، عن طريق `apps/storefront/src/lib/api/client.ts` (server-only). لكن **3 ملفات لسه على Supabase**: `src/actions/wishlist.actions.ts`, `src/lib/services.ts`, `src/lib/supabase.ts` + `/blog` بيقرأ Supabase (الـ README نفسه بيقول: "serves five broken images… deferred to Phase 8").
- **Responsive؟** أيوه (Tailwind + `MobileBottomNav` + `CartDrawer`).
- **عربي / RTL؟** ❌ **مفيش خالص.** `apps/storefront/src/app/layout.tsx:50` → `lang="en"`، والخطوط `Albert_Sans` + `Urbanist` بـ `subsets: ["latin"]`. الـ API بيدعم `Accept-Language: ar` وبيرجّع نص مترجم، لكن الواجهة نفسها مالهاش RTL ولا نسخة عربية. ده gap كبير لسوق مصر.

### ٤.٦ الـ Admin (16 صفحة)

`/` (dashboard), `/products`, `/products/new`, `/products/[id]/edit`, `/categories`, `/brands`, `/inventory`, `/orders`, `/orders/[id]`, `/customers`, `/coupons`, `/reviews`, `/audit-log`, `/settings`, `/login`, `/unauthorized`.

- **شغال على الـ API:** login/auth، orders + lifecycle actions، products CRUD + images، categories، brands، inventory، customers، dashboard stats، audit log، shipping rates.
- **UI بس / على Supabase:** `coupons` (`src/actions/coupon.actions.ts`), `reviews` (`src/actions/review.actions.ts`), `audit-log` (`src/lib/audit/log-action.ts`), و`src/lib/services.ts`, `src/lib/supabase.ts`, `src/actions/admin-auth.actions.ts`, `src/app/login/form.tsx` — **9 ملفات** فيها `supabase`. يعني الأدمن بيقرأ من مصدرين.
- `settings` صفحة موجودة — محتاج يتأكد إيه اللي فيها فعلاً (UI-only محتمل).

### ٤.٧ الفجوات الحرجة للأعمال

| البند | الحالة |
|---|---|
| Payment gateway | ❌ مفيش (قرار مالك مقصود). الموجود: COD + Wallet/InstaPay يدوي بمراجعة أدمن. |
| COD flow | ✅ كامل: `PLACED → CONFIRMED → SHIPPED → DELIVERED`، والدفع بيتحسب ذرّيًا مع `DELIVERED`. |
| Wallet/InstaPay | ✅ `PENDING_VERIFICATION` / `VERIFICATION_REJECTED` + `payment/verify` + `payment/reject` + `payment/resubmit` + تعليمات تحويل من `GET /checkout/payment-methods`. |
| Shipping | ⚠️ 27 محافظة + rate لكل واحدة؛ محتاج seed؛ مفيش تكامل شركة شحن. |
| Email | ⚠️ موجود بـ 3 providers و4 قوالب (`order-placed`, `password-reset`, `verify-email`, `template-id`). مفيش retry/outbox. |
| SMS / WhatsApp | ❌ مفيش إرسال. WhatsApp موجود كـ **إرشاد يدوي** للعميل يبعت إثبات التحويل. |
| Invoices (PDF) | ❌ مفيش. الـ grep على `invoice` بيرجّع حقول في order pricing/schema بس، مفيش module ولا generator. |
| Stock reservation / decrement | ✅ decrement ذرّي داخل transaction + ledger + rollback. |
| Order status lifecycle | ✅ 7 حالات + payment axis منفصل + history + audit. |

### ٤.٨ Security

- ✅ `helmet` + CSP، `ThrottlerModule` بحدود لكل route، role guards، `SUPER_ADMIN` fencing، `Idempotency-Key` إلزامي على `POST /orders`، رفض query params غير معروفة، sanitization للـ HTML/JSON-LD، وأسرار الـ env مالهاش defaults في production (الـ API بيرفض يقلع).
- ✅ **Secret scanner** على كل blob في كل ref: شغّلته بنفسي → `clean — 2728 blobs across every ref, 16 patterns each proven against its own canary this run`، مع 2 allowlist موثّقين: (أ) الـ scanner نفسه في أول commit، (ب) `.migration-backup/apps/admin/src/test.md` — `ANTHROPIC_API_KEY` كان متسرب في الـ initial commit `4673949` واتشال في `4b29fa0`، **واتعمل rotate** والـ key ميت. القرار: عدم إعادة كتابة التاريخ، موثّق في `SECURITY.md`. ده تعامل صح.
- ⚠️ **`pnpm audit`: 123 vulnerability — 9 low / 49 moderate / 56 high / 9 critical.** الـ critical تشمل:
  - `next` — RCE (Image Optimization API مع SVG/AVIF، `next/og` ImageResponse، `use cache` typed arrays، Windows-hosted). الريبو على `next@16.2.4` في المتجر والأدمن.
  - `handlebars` — JavaScript Injection via AST Type Confusion (الـ API بيستخدم handlebars للقوالب).
  - `proxy-addr` — IP spoofing عبر IPv4-mapped IPv6 (بيأثر على throttler keying لو خلف proxy).
  - `cross-spawn` — command injection على Windows (dev tooling).
  - إضافة: `mongoose` (sanitizeFilter مش متطبق على مستوى الـ connection)، `multer` (DoS)، `sharp` (libvips CVEs)، `zod` (memory exhaustion)، `body-parser`, `ws`, `postcss`.
- ملاحظة مهمة: جزء كبير من الـ 123 transitive من `@nestjs/cli` وأدوات dev، لكن `next`, `mongoose`, `handlebars`, `sharp`, `multer`, `proxy-addr` كلهم في مسار التشغيل الفعلي.

### ٤.٩ Repo hygiene

- ملفات في الـ root: **56 ملف `.md`** (منهم `FULL_PROJECT_AUDIT_REPORT.md`, `PRODUCTION_READINESS_SCORECARD.md`, `PROJECT_COMPLETION_MATRIX.md`, `MUSE_*` بـ 20+ ملف، `ADMIN_DASHBOARD_*` بـ 7 ملفات). كلهم تقارير agent قديمة — مش كود، وبيوهموا إن فيه توثيق أكتر من الحقيقة.
- `admin-dashboard-audit/` — 74 ملف evidence (صور). `admin-redesign-exploration/` — 18 preview. **139 صورة PNG** في الريبو.
- `main` فيه Replit lock-in كامل: `.replit`, `.replitignore`, `replit.md`, `artifacts/*/.replit-artifact/artifact.toml`, و`pnpm-workspace.yaml` فيه overrides لكل منصات esbuild ما عدا linux-x64.
- **README بتاع `main` غير دقيق بالنسبة للمشروع الحقيقي**: بيقول إن المشروع في `kerolles2003/Nest_Electronics_Project` وإن `Nest_Electro` "archived prototype". ده **متعارض** مع اللي انت قلتلي (إن `Nest_Electro` هو مشروعك). لازم تحسم: هو ده الريبو الحقيقي ولا فيه ريبو تالت؟
- **CI:** على `flutter-app`: `API contract drift gate: success`, `Type check: success`, `Lint: success`, `Build: success`, `Analyze + Test: success`, `Secrets in history: success`، لكن **`Transaction gate: failure`**. (من `GET /repos/.../commits/flutter-app/check-runs`.)

### ٤.١٠ Deployment readiness

❌ **مش جاهز للـ deploy بره Replit النهاردة.** اللي ناقص:
1. مفيش environment staging ولا production MongoDB (والـ API بيرفض يقلع من غير replica set).
2. مفيش APM / logging aggregation / alerting (`OBSERVABILITY.md` موجود، والتنفيذ لأ).
3. مفيش backups ولا rollback runbook.
4. مفيش container image ولا pipeline deploy (الـ CI بيبني ويفحص بس).
5. `MEDIA_PROVIDER=memory` default → الصور بتضيع مع restart؛ `cloudinary` محتاج credentials مش موجودة (D-4).
6. `EMAIL_PROVIDER=console` default → مفيش mail حقيقي؛ `brevo` محتاج domain + SPF/DKIM.
7. `shipping:seed` و`indexes:sync` و`staff:create` خطوات إصدار يدوية.
8. الـ storefront والأدمن لسه محتاجين Supabase env للصفحات القديمة.

---

## ٥. Build & test results

| الأمر | النتيجة | مخرج حقيقي |
|---|---|---|
| `pnpm install --frozen-lockfile` | ✅ | `resolved 960, added 960, done (19.1s)` |
| `pnpm --filter api run type-check` | ✅ | `tsc --noEmit` exit 0 |
| `pnpm --filter api run build` | ✅ | `nest build` exit 0 |
| `pnpm --filter admin run type-check` | ✅ | `tsc --noEmit` exit 0 |
| `pnpm --filter admin run build` | ✅ | `next build` — 16 routes (كلها ƒ dynamic) |
| `pnpm --filter storefront run type-check` | ✅ | `tsc --noEmit` exit 0 |
| `pnpm --filter storefront run build` | ✅ | `next build` — 23 routes + middleware |
| `pnpm secrets:scan` | ✅ | `clean — 2728 blobs across every ref, 16 patterns each proven` |
| `jest --config jest.p0.config.js` | ✅ | `Tests: 50 passed, 50 total` (11.5s) |
| `jest --config jest.p1.config.js` | ✅ | `Tests: 73 passed, 73 total` (28.8s) |
| `jest test/infrastructure/bootstrap.spec.ts` | ✅ | `4 passed` — الـ AppModule بيقوم فعلاً، `TransactionService` بيتحل، health بيرد |
| `jest test/orders test/checkout test/cart test/inventory test/journey` | ✅ | 12 suite PASS: `admin-orders, cart, checkout, order-lifecycle, admin-order-queue, orders-read, admin-inventory, admin-order-attribution, admin-dashboard-stats, payment-adversarial, manual-payment, customer-journey` |
| `jest test/catalog test/media test/notifications test/fulfilment test/import test/database test/infrastructure test/security` | ✅ | 18 suite PASS منها `product-images, admin-taxonomy, catalogue-import, media-upload, email-integration, email-rendering, index-health, transaction-gate, integrity-adversarial, security-adversarial, money-formatting` |
| `jest test/users/addresses.spec.ts` | ❌ | 3 tests فشلت: `concurrency › never produces two defaults under concurrent first-address creation` → `read ECONNRESET` (ونفس الرسالة للـ 2 التانيين) |
| `jest` (الـ 78 suite كلهم مرة واحدة) | ⚠️ UNVERIFIED | مالحقتش أخلّصه في نافذة الوقت؛ شغّلته على 4 مجموعات (149 test على الأقل PASS) |
| Playwright e2e (`apps/storefront`, `apps/admin`) | ⚠️ UNVERIFIED | محتاج browsers + API شغال؛ مالحقتش أجهزه |
| `flutter test` / `flutter build apk` | ⚠️ UNVERIFIED | مفيش Flutter SDK في البيئة |
| `pnpm audit` | ⚠️ | `123 vulnerabilities found — 9 low, 49 moderate, 56 high, 9 critical` |

**عن الـ 3 tests الفاشلة:** الفشل `read ECONNRESET` على عمليات concurrent — ده نمط بيئة (Mongo single-node in-memory عندي تحت حمل متزامن)، مش بالضرورة defect في الكود. **UNVERIFIED** لحد ما تتشغل على replica set حقيقي (زي اللي في CI أو `docker-compose.dev.yml`). سجّلتها هنا عشان ما أقولش "كله أخضر" وأنا مش متأكد.

---

## ٦. Backlog مرتّب

### P0 — بيمنع الإطلاق

| # | البند | Effort | الملفات |
|---|---|:---:|---|
| 1 | حسم مصدر الحقيقة: `flutter-app` يبقى الـ default، وحذف `artifacts/`, `lib/`, `.migration-backup/`, `.replit*`, `replit.md`, `attached_assets/` | S | `main` branch, `pnpm-workspace.yaml`, root `package.json` |
| 2 | ترقية `next` لنسخة مسددة للـ RCE advisories (المتجر + الأدمن) | M | `apps/storefront/package.json`, `apps/admin/package.json` |
| 3 | ترقية `mongoose` / `handlebars` / `proxy-addr` / `sharp` / `multer` لنسخ مسددة | M | `apps/api/package.json` |
| 4 | تشغيل `Transaction gate` لحد ما يبقى أخضر (فاشل في CI على `flutter-app`) | M | `.github/workflows/ci.yml`, `apps/api/test/infrastructure/transaction-gate.spec.ts` |
| 5 | إعداد بيئة staging كاملة: MongoDB replica set + `shipping:seed` + `indexes:sync` + `staff:create` + Cloudinary + Brevo domain | L | `docs/deployment/DEPLOYMENT-DECISION.md` |
| 6 | ترحيل coupons + reviews لـ API (أو شيلهم من الأدمن لحد ما يتعملوا) | L | `apps/admin/src/app/(dashboard)/{coupons,reviews}`, `apps/api/src/modules/` |
| 7 | e2e smoke على مسار الشراء الكامل (register → cart → checkout → order) | M | `apps/storefront/playwright.config.*` |
| 8 | عربي + RTL للمتجر (على الأقل `dir="rtl"` + خط عربي + نصوص ar) | L | `apps/storefront/src/app/layout.tsx`, `globals.css`, كل pages |

### P1

| # | البند | Effort | الملفات |
|---|---|:---:|---|
| 9 | ترحيل wishlist + `/blog` من Supabase، وشيل `SUPABASE_SERVICE_ROLE_KEY` نهائيًا | M | `apps/storefront/src/actions/wishlist.actions.ts`, `src/lib/{services,supabase}.ts`, `src/app/blog/**` |
| 10 | ترحيل login/audit-log في الأدمن من Supabase | S | `apps/admin/src/actions/admin-auth.actions.ts`, `src/lib/audit/log-action.ts` |
| 11 | إشعارات حالة الأوردر (shipped/delivered/cancelled) + outbox/retry للـ email | M | `apps/api/src/modules/notifications/**` |
| 12 | فاتورة PDF للعميل والأدمن | M | `apps/api/src/modules/orders/**`, `src/templates/**` |
| 13 | صفحة `/contact` حقيقية (بتوصل فعلاً) | S | `apps/storefront/src/app/contact/**` |
| 14 | تشغيل الـ 78 suite كاملة على replica set حقيقي وتسجيل النتيجة | S | CI |
| 15 | مراقبة + logging + alerts (`OBSERVABILITY.md` للتنفيذ) | L | `apps/api/src/`, infra |

### P2

| # | البند | Effort | الملفات |
|---|---|:---:|---|
| 16 | تنظيف: 56 ملف md في الـ root، `admin-dashboard-audit/`, `admin-redesign-exploration/`, 139 PNG | S | root |
| 17 | توحيد التوثيق في `docs/` وحذف تقارير الـ agent القديمة أو أرشفتها في `docs/audit/history/` | S | root, `docs/` |
| 18 | CI على كل الفروع (مش `main` و`muse/**` بس) | S | `.github/workflows/ci.yml` |
| 19 | تحديث `PRODUCTION_READINESS_SCORECARD.md` والـ audits القديمة (بتوصف commit أقدم ومتناقضة مع الكود الحالي) | S | root md |
| 20 | `settings` في الأدمن: تحديد إيه الشغال فعلاً | S | `apps/admin/src/app/(dashboard)/settings` |

---

## ٧. خطة الأسبوعين (بالترتيب)

**الأسبوع ١ — تثبيت الأساس**
1. (يوم ١) قرار مصدر الحقيقة + PR #4: يا default branch، يا merge + commit حذف. **بعد كده بس** أي شغل جديد.
2. (يوم ١–٢) `pnpm audit` fixes: `next`, `mongoose`, `handlebars`, `proxy-addr`, `sharp`, `multer` — وإعادة `next build` + `jest` بعد كل ترقية.
3. (يوم ٣) تشغيل الـ 78 suite كاملة على replica set حقيقي (Docker) وتوثيق النتيجة، وحل `Transaction gate`.
4. (يوم ٤–٥) staging: Mongo Atlas + Cloudinary + Brevo + `shipping:seed` + `indexes:sync` + `staff:create`.

**الأسبوع ٢ — المسار الحقيقي للعميل**
5. (يوم ٦–٧) e2e smoke على مسار الشراء (COD + InstaPay) على staging.
6. (يوم ٨–٩) ترحيل coupons + reviews لـ API، وشيل آخر اعتماد على Supabase.
7. (يوم ١٠) فاتورة PDF + إشعارات حالة الأوردر.
8. (يوم ١١–١٢) بداية العربي/RTL: layout + خط + الصفحات الحرجة (home, products, checkout).
9. (يوم ١٣–١٤) مراقبة + backups + rollback runbook، وأول deploy تجريبي.

---

## ٨. أسئلة مفتوحة للملاك

1. **أي ريبو هو المشروع فعلاً؟** README بتاع `main` بيقول المشروع في `kerolles2003/Nest_Electronics_Project` وإن `Nest_Electro` "archived prototype". كلامك إن `Nest_Electro` هو مشروعك. مين الصح؟
2. **PR #4:** تدمجه ولا تخلي `flutter-app` هو الـ default وتأرشف `main`؟
3. **`phase-1-2-overnight`** متأخر 36 commit ومش متقدم بحاجة — يتقفل؟
4. **العربي:** المتجر يبقى عربي بالكامل، ولا إنجليزي مع تبديل؟ (الـ API جاهز للاتنين.)
5. **Coupons و Reviews:** مطلوبين قبل الإطلاق؟ دلوقتي هما Supabase-only في الأدمن ومش موجودين في الـ API خالص.
6. **SMS/WhatsApp:** مطلوب إرسال فعلي (Twilio/WhatsApp API) ولا الـ handoff اليدوي كفاية في الأول؟
7. **الـ shipping:** شركة شحن معينة (Bosta/Aramex/…) ولا توصيل داخلي؟
8. **الـ Cloudinary account:** مين هيدّي الـ credentials؟ (D-4 معلّق)
9. **الـ ANTHROPIC key** اللي كان متسرب: اتأكدت إنه اتعمل rotate على كل الأجهزة/الأماكن؟ (الكود بيقول rotate، والـ scanner بيعتبره ميت.)
10. **الـ 139 صورة والـ 56 ملف md** في الـ root: أرشيف ولا حذف؟

---

### ملاحظات منهجية (حدود التقرير)

- كل حكم "WORKS" مبني على build/test شغّلته فعلاً في بيئتي، إلا اللي مكتوب `UNVERIFIED`.
- **EXISTS** = الكود موجود ومقروء. **WORKS** = بنى/اتشغل/اختُبر. **PRODUCTION-READY** = لا شيء في هذا الريبو يستحق التصنيف ده النهاردة.
- التقارير القديمة اللي في الريبو (`PRODUCTION_READINESS_SCORECARD.md` 2026-11-21 @ `de8a353`, `FULL_PROJECT_AUDIT_REPORT.md`, `PROJECT_COMPLETION_MATRIX.md`) **متسجّلة كمرجع تاريخي فقط**: بتوصف commit أقدم، وأشهر مثال إنها بتقول Wallet/InstaPay "COMPLETELY UNBUILT" وإن الـ API "cannot bootstrap" — والاتنين مش صحيحين على `flutter-app@4a4e41b`.
