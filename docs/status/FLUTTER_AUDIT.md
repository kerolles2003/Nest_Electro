# Flutter app audit (apps/mobile)

Repo: `kerolles2003/Nest_Electro`, branch `main`, commit `4a4e41b` (2026-11-28). تدقيق مستقل، read-only: مفيش code changes ولا branches ولا commits. الرموز: EXISTS = الكود موجود / WORKS = شغلته بنفسي / PRODUCTION-READY = جاهز للإنتاج.

## 1. Environment status

- نزّلت Flutter SDK رسمي **3.35.7 / Dart 3.9.2** (نفس نسخة CI، تحقق: `flutter --version` → `Flutter 3.35.7 ... Tools • Dart 3.9.2`) ويحقق شرط pubspec (`sdk: ^3.9.0`, `flutter: >=3.35.0`).
- اللي اتشغل فعلاً: `flutter pub get`, `flutter pub outdated`, `flutter analyze`, `flutter test`, `flutter build web --release`.
- **UNVERIFIED (مش اتشغل عندي):** `flutter build apk --debug` (مفيش Android SDK: `which sdkmanager` فاضي، `$ANDROID_HOME` فاضي)، تشغيل التطبيق على emulator/جهاز، وأي اتصال حي بالـ API. كل حاجة runtime على الشاشات = UNVERIFIED إلا لو اتغطت باختبار widget/integration اتشغل (163 test).
- CI: workflow `Mobile` (analyze + test) نجح على نفس الـ commit: run **46154240978** (flutter-app @ 4a4e41b, success). workflow `Mobile APK` (`mobile-apk.yml`) **عمره ما اشتغل**: مفيش أي run له في `actions/runs` (آخر 30 run). يعني APK ما اتبنّاش أبداً على CI = UNVERIFIED.
- ملاحظة: workflow `CI` (الـ monorepo) فاشل على `4a4e41b`: run 47670469719 (main) و 46154241007 (flutter-app). مش من نطاق الفلاتر، وما فحصتش سبب الفشل = UNVERIFIED.

## 2. Verdict

- **Keep with major fixes** (مش Rewrite).
- نسبة الإنجاز الحقيقية لتطبيق عميل v1: **حوالي 70-75%**. كود الـ core (auth, catalogue, cart, checkout, orders, addresses) موجود ومتغطي باختبارات. الناقص: release readiness (صلاحية INTERNET، signing، base URL)، wishlist من غير backend، blog/contact placeholders، مفيش notifications، مفيش أي اختبار على جهاز حقيقي.
- Muse مدّعياته الأساسية **اتأكدت**: analyze نضيف، 163/163 tests، web build بينجح، الـ models مطابقة للـ OpenAPI. وهو صريح في docs عن الـ mocks (API_GAPS.md G1-G9). مفيش fake completeness مخفي لقيته في الـ core.
- لكن "Phase 10 complete" مش معناها "جاهز للإنتاج": فيه blocker واضح في Android release (قسم 8، B1).
- مدى الثقة: **متوسطة-عالية في الكود، منخفضة في أي ادعاء runtime** (اللي قال إنه جرّبه live على API محلي، مش قادر أكرره).

## 3. Claims vs reality

| Claim (من REPORT.md / PROGRESS.md) | الواقع | Evidence |
|---|---|---|
| analyze clean | **WORKS (اتأكد)** | `flutter analyze` → `No issues found! (ran in 19.5s)` |
| test 163/163 | **WORKS (اتأكد)** | `flutter test` → `All tests passed!` (+163) |
| `flutter build web` passes | **WORKS (اتأكد)** | `✓ Built build/web` (38MB؛ فيه wasm dry-run warnings من flutter_secure_storage_web) |
| Phase 0 Recon docs | EXISTS | `SCREENS.md`, `API_GAPS.md`, `DECISIONS.md`, `PROGRESS.md` |
| Phase 1 Scaffold, 20 routes, ar+en l10n | EXISTS | `lib/src/core/routing/app_router.dart` (23 route)، `lib/src/core/l10n/app_ar.arb` / `app_en.arb` |
| Phase 2 dio client: Accept-Language, Bearer, refresh-once | EXISTS + tested | `lib/src/core/api/api_client.dart:72` (Accept-Language), :87-:105 (401 → refresh → retry مرة) |
| Phase 3 Auth + guards | EXISTS | `lib/src/features/auth/`, tests `login_screen_test`, `register_screen_test`, `auth_repository_test` |
| Phase 4 Catalogue | EXISTS | `lib/src/features/catalogue/`, `home/` |
| Phase 5 Cart/checkout/idempotency | EXISTS | `checkout_repository.dart:48` يبعت `Idempotency-Key`؛ `checkout_controller.dart:132` يولّد UUID v4 |
| Phase 6 Account (orders/addresses/profile/wishlist) | EXISTS؛ wishlist **local-only** | `wishlist_repository.dart` (SharedPreferences، مفيش endpoint) |
| Phase 7 Polish: "WCAG AA, axe sweep 0 violations" | **UNVERIFIED** | الـ axe sweep مش قابل للتكرار هنا. `grep Semantics/semanticLabel` في lib = **0** نتيجة |
| Phase 8: 39 test files + integration test | EXISTS؛ الـ integration = widget test بـ mock repos مش على جهاز | `test/integration/happy_path_test.dart` |
| Phase 9: README/REPORT | EXISTS | `README.md`, `REPORT.md` |
| Phase 10: fonts bundled، stuck-spinner fix | EXISTS | `pubspec.yaml` fonts، tests `non-API load failure surfaces LOAD_FAILED` |
| "Live-verified" (login 401، cart preview، order flow) | **UNVERIFIED** | محتاج API شغال وجهاز؛ مش عندي |
| "Final GitHub sync pending" | الـ sync حصل (الريبو بقى main) | commit `4a4e41b` |

## 4. Build / analyze / test results

```
$ flutter --version
Flutter 3.35.7 • channel stable ... Tools • Dart 3.9.2 • DevTools 2.48.0
$ flutter pub get
Got dependencies!   (61 packages have newer versions incompatible with dependency constraints)
$ flutter analyze
Analyzing mobile...
No issues found! (ran in 19.5s)
$ flutter test
00:55 +163: All tests passed!
$ flutter build web --release
Compiling lib/main.dart for the Web... 47.3s
✓ Built build/web
```

- 39 test files، 163 test. `grep -rn "expect(" test | wc -l` = **495** assertion. TODO/FIXME في lib+test = **0**. `print(`/`debugPrint(` في lib = **0**.
- Tests جودتها: أضعف ملف `test/widget_test.dart` (assertion 2، smoke). `search_screen_test.dart` (4 assertions في test واحد). الباقي فيه اختبارات حقيقية لـ controllers/repositories (مثلاً refresh/401 في `api_client_test.dart`). الـ coverage % مش اتقاس (مقيستش `--coverage`) = UNVERIFIED.
- **Packages قديمة** (`flutter pub outdated`): `flutter_riverpod 2.6.1` (الأحدث 3.5.0)، `go_router 14.8.1` (الأحدث 18.1.5)، `freezed 2.5.8` (4.0.3)، `flutter_secure_storage 9.2.4` (11.2.0)، `cached_network_image 3.4.1` (4.1.1)، `flutter_lints 5.0.0` (6.0.0). `flutter_secure_storage_macos` ظاهر كـ discontinued (transitive). مفيش package abandoned مباشر. التأخر major في 4-5 packages = ديون ترقية، مش blocker الآن.

## 5. Feature status

(الحالة بناءً على الكود + اختبارات اتشغلت. "Real API?" = بيتكلم مع endpoint موجود في `docs/api/openapi.v1.json`. مفيش تشغيل على API حي.)

| Feature | Status | Real API? | Evidence |
|---|---|---|---|
| Splash / onboarding | **MISSING** | لا | مفيش route ولا شاشة (`app_router.dart` يبدأ بـ `/`) |
| Register / login / verify-email / forgot / reset | EXISTS + widget-tested | نعم `/auth/*` | `features/auth/`, `auth_repository_test.dart` |
| Token refresh | EXISTS + unit-tested | نعم `/auth/refresh` | `api_client.dart:87-140` (shared in-flight refresh) |
| REFRESH_TOKEN_REUSED | **PARTIAL** | نعم | `api_exception.dart:87` بيعتبره unauthenticated؛ `_onError` بيمسح التوكنز عند أي فشل refresh. مفيش رسالة/تدفق مخصوص "سجل دخول تاني لأن الجلسة اتسرقت"؛ ولا test باسمه (`grep REUSED test` = 0) |
| Home | EXISTS | نعم (categories/featured/brands) | `home_screen.dart`, `home_screen_test.dart`. صور الـ categories والـ banners **assets محلية** (الـ API بيرجّع category images = null حسب `pubspec.yaml` comment) |
| Categories / brands | EXISTS | نعم | `catalogue_repository.dart` |
| Search / suggest | EXISTS | نعم `/products`, `/products/suggest` | `search_screen_test.dart` (ضعيف: assertion واحد) |
| Product details (specs/images/stock/related) | EXISTS | نعم | `product_detail_screen.dart` (606 سطر) |
| Cart: guest preview + logged-in | EXISTS | نعم `/cart/*` + `/cart/preview` | `cart_controller.dart`, `guest_cart_storage.dart` (local). "Sync guest→server عند login": مقدرتش أتأكد منه = UNVERIFIED |
| Checkout quote | EXISTS | نعم `/checkout/quote` | `checkout_controller.dart` |
| COD order | EXISTS (widget-tested بـ mock repo) | نعم `POST /orders` | `happy_path_test.dart` |
| Wallet / InstaPay + proof resubmit | EXISTS | نعم `/orders/{id}/payment/resubmit` | `order_detail_screen.dart`, `order_detail_screen_test.dart`. الدفع يدوي (تحويل برقم الـ wallet/InstaPay من `/checkout/payment-methods`) |
| Idempotency-Key على POST /orders | EXISTS | نعم | `checkout_repository.dart:48`, `checkout_controller.dart:132` |
| Orders list/details/cancel | EXISTS | نعم | `orders_controller.dart`, `orders_controller_test.dart` |
| Addresses CRUD + default | EXISTS | نعم | `account/` |
| Profile | EXISTS | نعم `PATCH /users/me`, `/auth/me` | `profile_screen_test.dart` |
| Wishlist | **LOCAL-ONLY (mocked)** | **لا** (مفيش endpoint) | `wishlist_repository.dart` SharedPreferences؛ بيحفظ snapshot (اسم/سعر) ممكن يتقادم؛ مش بيتزامن بين الأجهزة |
| Blog | **PLACEHOLDER** | لا | `app_router.dart:~234` `PlaceholderScreen(label: 'blog')` (نفس `/blog/:slug`) |
| Contact | **PLACEHOLDER** | لا | `app_router.dart:~244` `PlaceholderScreen(label: 'contact')` (رغم أن API_GAPS G5 بتقول static contact screen) |
| Notifications | **MISSING** | لا | مفيش كود ولا endpoint (API_GAPS G8) |
| Reviews / Coupons | **MISSING** (حالة حالية فقط، مش مطلوب بناءها) | لا (مفيش endpoints) | API_GAPS G3/G4؛ الـ detail بيعرض rating avg/count بس |

## 6. API model mismatches vs openapi.v1.json

- فحصت 68 class DTO في `lib/src/core/models/*.dart` ضد schemas في `docs/api/openapi.v1.json` (بسكربت: مقارنة أسماء الحقول لكل DTO بنفس اسم الـ schema).
- النتيجة: **صفر mismatch في أسماء الحقول** (لا حقل زيادة في Dart ولا حقل ناقص من الـ spec).
- **الحدود (UNVERIFIED):** السكربت قارن الأسماء بس، مش الـ types ولا nullability ولا قيم الـ enums (`enums.dart`)، ولا شكل الـ envelope الكامل. لو عايز تأكيد أقوى: contract test يجيب الـ JSON الحقيقي من الـ API.
- الـ endpoints المستخدمة كلها موجودة في الـ spec (31 مسار في `features/*/data/*.dart`). التطبيق ما بيستخدمش أي مسار `/admin/*`. الـ spec ما فيهوش wishlist/blog/notifications/coupons/reviews.
- Base URL: `lib/src/core/config/api_config.dart:5-8` من `--dart-define=API_BASE_URL`، والـ default = `http://10.0.2.2:3002/api/v1` (emulator-only، http بدون TLS).

## 7. Architecture scores (0-10)

| Area | Score | Why |
|---|---|---|
| Structure | 8 | feature-first (`features/<x>/{data,presentation}` + `core/`)، متسق. ملفات كبيرة لكن مش god-files (أكبر شاشة 606 سطر) |
| State | 7 | Riverpod 2 متسق (controllers)، الـ deps بتتلقط في `build()` بعد bug اتصلح (D-30) |
| API layer | 8 | dio واحد، interceptor للـ auth/refresh/Accept-Language، timeouts 15s/30s، envelope errors في `ApiException` |
| UI | 6 | Material 3 + dark theme + fonts. مفيش responsive لـ desktop (`grep LayoutBuilder/maxWidth/Breakpoint` = 1 نتيجة)، `Semantics` = 0 |
| Tests | 6 | 163 test نضيفين، لكن مفيش coverage مقاسة ولا test على جهاز، وكلها على mock repos/Dio |
| Web readiness | 4 | بيبني، لكن مش مصمم كموقع (قسم 9) |
| Security | 5 | tokens في secure storage (كويس)، لكن: release signing بالـ debug key، HTTP default، مفيش certificate pinning، `flutter_secure_storage_web` بيخزن في browser storage (مش آمن زي الموبايل) |

## 8. Bugs and risks by severity

**B1 (Blocker): مفيش `INTERNET` permission في `android/app/src/main/AndroidManifest.xml`.** الصلاحية موجودة بس في `android/app/src/debug/AndroidManifest.xml:6` و `profile/`. (`grep -rn INTERNET android/app/src/*/AndroidManifest.xml` → debug و profile بس.) معناها إن **release APK ممكن ميقدرش يتصل بالشبكة خالص** (Android بيمنع من غير الصلاحية). الـ debug build هيشتغل فيه فيبان إن كل حاجة تمام. ده مش اتجرب (UNVERIFIED على جهاز)، لكن ده السلوك المعروف لـ Android.

**H1 (High): release signing بالـ debug key**: `android/app/build.gradle.kts:36-37` (`signingConfig = signingConfigs.getByName("debug")`). مينفعش للنشر على Play Store.

**H2 (High): default API URL = `http://10.0.2.2:3002/api/v1`** (emulator-only، cleartext). بيرفضه Android release للـ cleartext. لازم `--dart-define=API_BASE_URL=https://...` في كل build.

**H3 (High): `mobile-apk.yml` عمره ما اشتغل** → مفيش دليل إن APK بيتبني. ولا `flutter build apk --debug` اتأكد (مفيش SDK عندي).

**M1: Android label = `nest_electro`** (`AndroidManifest.xml:3` label)، والـ icon placeholder (comment في `pubspec.yaml`: "navy rounded square with crimson N"). package `com.nestelectro.nest_electro`، iOS bundle `com.nestelectro.nestElectro`: مختلفين في الشكل بين المنصتين (مش error، بس لازم تقرر الـ ID النهائي قبل أي نشر لأنه ما بيتغيرش بعدين).

**M2: wishlist محلي بس** (يضيع مع مسح بيانات التطبيق، مش sync، snapshot قديم).

**M3: blog/contact placeholders** مسجلين في الـ router (المستخدم ممكن يوصلهم من رابط).

**M4: REFRESH_TOKEN_REUSED** بيتعامل معاه كأي 401 (مسح توكنز + رجوع login)، مفيش test ولا UX خاص.

**M5: Accessibility**: `Semantics`/`semanticLabel` = 0 في lib. ادعاء "WCAG AA" يخص التباين اللوني بس، مش screen readers.

**M6: Offline**: مفيش connectivity handling (`grep connectivity` في lib = 0)؛ الأخطاء بتتعامل كـ load failure + retry. الخطوط bundled فمفيش اعتماد على الشبكة هناك.

**L1: 145 استخدام `dynamic`** في lib (أغلبها `Response<dynamic>` وJSON parsing في dio، مش `any` مفرط). مش مشكلة جودة حقيقية.

**L2: `flutter_secure_storage_web`** مش wasm-compatible (تحذير build). مش مشكلة لو web بيبنى JS عادي.

**اللي دورت عليه ومالقيتوش:** secrets في الكود (الـ URLs الوحيدة في lib: `api_config.dart:7` و `:29`)، TODO/FIXME (0)، print statements (0)، tests فاضية. (لم أشغّل secret scanner؛ الـ workflow `Secret scan` نجح على 4a4e41b: run 46154240932.)

## 9. Recommendation: الموقع

**أنصح: Next.js storefront (`apps/storefront`) للويب + Flutter للموبايل بس.**

- SEO: Flutter Web بيرسم على canvas؛ محركات البحث بتشوف محتوى محدود. متجر إلكترونيات للطلبة بيعتمد على بحث جوجل لصفحات المنتجات (`/products/:slug`). Next.js بيعمل SSR/metadata.
- الحجم: `build/web` = 38MB (فيه canvaskit)، أول تحميل تقيل على موبايل/نت ضعيف.
- Responsive: التطبيق مصمم موبايل (مفيش breakpoints، `LayoutBuilder` شبه معدوم)، فكل صفحة هتتمدد على desktop.
- Routing: go_router مع path URLs موجود، لكن deep-link refresh على استضافة static محتاج إعداد rewrite، ومفيش `usePathUrlStrategy` في الكود (`grep` = 0)، يعني الـ URLs هتبقى `#/...` الافتراضية. ما جربتش deep link في متصفح = UNVERIFIED.
- ملاحظة: `docs/` عن حالة الـ storefront مش جزء من هذا الأوديت؛ المقارنة هنا على مستوى المعمارية فقط. (التقرير السابق ذكر إن الـ storefront بيكلم Supabase من المتصفح في الـ Replit القديم؛ ما أعدت فحص `apps/storefront` الحالي في المهمة دي = UNVERIFIED.)
- القرار تقني ليك (Kerolles).

## 10. P0 / P1 / P2 لـ v1

| # | Item | Effort | Files |
|---|---|---|---|
| P0 | إضافة `<uses-permission android:name="android.permission.INTERNET"/>` للـ main manifest | S | `android/app/src/main/AndroidManifest.xml` |
| P0 | release keystore + signing config حقيقي (من غير ما يتحط في الريبو) | M | `android/app/build.gradle.kts` |
| P0 | بناء APK على CI فعلاً (تشغيل `mobile-apk.yml`) وتجربته على جهاز مع API حقيقي https | M | `.github/workflows/mobile-apk.yml` |
| P0 | تحديد الـ package/bundle ID النهائي، اسم التطبيق، والأيقونة الحقيقية | S | `android/`, `ios/`, `assets/icon/icon.png` |
| P1 | بدل blog/contact placeholders: شيل الـ routes أو اعمل contact static | S | `app_router.dart` |
| P1 | قرار wishlist: إما endpoint في الـ API، أو إخفاء الميزة | M (محتاج backend) | `wishlist_repository.dart` |
| P1 | REFRESH_TOKEN_REUSED: رسالة واضحة + test | S | `api_client.dart`, `api_exception.dart` |
| P1 | اختبار end-to-end حقيقي (integration_test على emulator) ضد API staging | L | `test/integration/` |
| P1 | Accessibility: Semantics للأزرار/الصور الأساسية | M | `features/*/presentation` |
| P2 | ترقية packages (riverpod 3، go_router، freezed 4) | M-L | `pubspec.yaml` |
| P2 | Connectivity/offline UX | M | `core/api` |
| P2 | قرار لغة/RTL (لسه مش محسوم): انظر القسم التالي | — | — |
| P2 | قياس test coverage | S | CI |

**i18n/RTL (للتقرير فقط، القرار ليك):** الدعم موجود فعلاً: ar + en (`app_ar.arb` / `app_en.arb`)، و `app.dart` بيثبّت `locale: const Locale('ar')` (يعني **العربي هو الافتراضي المثبّت** حالياً، مفيش اختيار لغة من المستخدم/النظام). الـ `Accept-Language` بيتبعت من `locale_provider.dart`. تكلفة تغيير الافتراضي لإنجليزي أو إتاحة اختيار: صغيرة (S): سطر `locale` + شاشة اختيار. تكلفة مراجعة جودة النصوص العربية: مش مقاسة، محتاج مراجعة بشرية = UNVERIFIED.

## 11. Plan للي هيكمل

1. افتح PR واحد صغير: INTERNET permission + إخفاء/إصلاح blog و contact (قبل أي حاجة تانية).
2. شغّل `Mobile APK` workflow بـ `api_base_url` https حقيقي، نزّل الـ APK وجرّبه على موبايل: login → منتج → cart → COD order.
3. أضف keystore حقيقي كـ GitHub secret وعدّل signing (من غير ما يتحط في الريبو).
4. قرر wishlist وREFRESH_TOKEN_REUSED وlocale (قرارات منتج/تقنية ليك).
5. أضف integration_test على emulator ضد staging وقس coverage.
6. بعد كده فكر في ترقية packages، وrebrand الأيقونة والاسم.
7. الويب: خليه على `apps/storefront` (Next.js) وما تنشرش Flutter Web كموقع إلا لو قررت غير كده.

---
حدود هذا التدقيق: لم يتم تشغيل التطبيق على emulator/جهاز، ولا `flutter build apk`، ولا اختبار على API حي، ولا deep-link في متصفح. كل ده UNVERIFIED. الأرقام (analyze/test/build web) من تشغيل حقيقي عندي في بيئة Linux بـ Flutter 3.35.7.
