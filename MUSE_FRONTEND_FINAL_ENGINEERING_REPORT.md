# Frontend Final Engineering Report — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **HEAD:** `e8608a2` ("docs: final engineering report + audit counts (39 findings incl. F-AD-11)")
- **Base:** `ae0e27f` (HEAD of `muse/autonomous-hardening`; tree identical to
  `phase-1-2-overnight` tip `5a1fd5c`)
- **Working tree:** clean except the intentionally untracked
  `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` (frozen PR handoff — never staged,
  committed or discarded) and `apps/mobile/` (Flutter — out of scope,
  never staged). All other branches untouched. No push, merge or deploy
  was performed — local commits only (43 commits on the branch).
- **Diff vs base:** 142 files changed, +4,451 / −2,547.
- **Date:** 2026-11-27/28. All verification below was run on this branch
  at this HEAD unless a baseline is named.

This report covers brief §14's 15 items. The per-finding record is
`MUSE_ARCHITECTURE_REFACTOR_LOG.md`; the area reports are
`MUSE_FRONTEND_ARCHITECTURE_AUDIT.md`,
`MUSE_COMPONENT_ARCHITECTURE_REPORT.md`,
`MUSE_STATE_AND_PROVIDER_AUDIT.md`,
`MUSE_TYPESCRIPT_QUALITY_REPORT.md` and
`MUSE_CODE_QUALITY_FINDINGS.md`.

## 1. Before / after overview

| Area | Before | After |
|---|---|---|
| Type-check gates | 2 passing (storefront, admin); `@nest/ui` failing (exit 2); `@nest/types`/`@nest/config` never checked | **5 gates, all exit 0** (storefront, admin, `@nest/ui`, `@nest/types`, `@nest/config` — the last two are new) |
| Lint warnings | storefront 16, admin 32 | storefront **14**, admin **10** (0 errors throughout) |
| `any` in `apps/admin/src` | 20 (`(supabase as any)`) + 1 (`: any`) | **0** |
| API response validation | `as T` casts, no runtime check (both apps) | `assertSuccessEnvelope` in both clients (+ admin `apiUpload`), runtime-verified |
| Identity fetches / navigation | 2–3 `GET /auth/me` (admin), 2 (account layout) | **1** each (React `cache()`) |
| Product-page fetches / view | 2 `GET /products/:slug` | **1** (`cache()`d `findProduct`) |
| First-paint data | cart/wishlist fetched after hydration; empty shells | server-rendered initial cart; wishlist hydration gate |
| Catalogue caching | `force-dynamic` on 13 pages defeated `revalidate` | removed from 5 catalogue pages; data caches apply |
| ProductForm editor re-renders / 5 keystrokes | 2 → 12 (+10) | **2 → 2 (+0)**, measured with a Playwright probe |
| Money formatting | 2 rules; shared card rounded 149.99 → 150 | 1 shared module; 149.99 renders 149.99 |
| Dead code | 9 dead `ui` modules, 4 dead home components, 5 dead admin exports, dead preset, dead actions file | all deleted (each verified zero-caller by grep) |
| Dependencies | `@supabase/ssr` split 0.5.1/0.7.0; unused `zod`, `supabase-js`, `@nest/*` | aligned to 0.7.0; unused deps removed; lockfile refreshed |
| Theme | toggle unwired (zero consumers); saved theme never applied on load | toggle in header + drawer; cookie-read server render (see §5) |
| E2E storefront | not run on the base in this mission | **101 passed, 2 failed** (1 flake, 1 pre-existing — §11) |
| E2E admin | not run on the base in this mission | 13 passed, 20 failed — **all pre-existing** (F-AD-11, §11) |
| Jest (API suite) | 77/78 suites, 1517/1532 tests, 0 failures (session 9) | **77/78 suites, 1517/1532 tests, 0 failures** — identical |
| Production builds | not re-run in this mission | storefront exit 0, admin exit 0 (`NODE_ENV=production`) |
| Axe a11y sweep (26 route/state combos) | 0 violations (session 9) | **0 violations** (re-run on this branch) |

## 2. Component findings (38 → 39 findings; P0 ×6, P1 ×16, P2 ×11, P3 ×6)

Implemented (34), partial with a documented path (3), deferred to the
owner (2). The full table is in `MUSE_FRONTEND_ARCHITECTURE_AUDIT.md`.

- **God components:** `ProductForm` (818 lines) was NOT split — the
  measured hot spot was its two editors, now `memo()`-wrapped with
  stable callbacks (12 → 2 renders per 5 keystrokes). `OrderDetail`
  (847 → 635) gave up `PaymentVerificationPanel`; `CouponsTable`
  (560 → 423) gave up `CouponForm`. The audit's "inner components"
  premise was false for `FilterSidebar`/`AddressBook`/`ProductForm`
  (helpers already module-level) — recorded, not "fixed".
- **Rejected splits (each with a reason in the log):** generic
  `TaxonomyManager<T>` (domain rules differ), merged cart-line renderer
  (layouts genuinely differ), full `ProductRail` (9 props, 2 call
  sites), shared `TableShell`, `ProductForm` section split (needs
  per-section state first), one `lib/api/types.ts` copy (migration).
- **Dead code deleted:** 9 `ui` modules, 4 home components + 2
  skeletons, 5 admin exports + `template.tsx`, the dead wishlist
  actions, 3 `getCached*` wrappers, `buildUrlExcluding`, the v3
  Tailwind preset, a duplicate `use-toast.ts`, a duplicate
  `couponSchema`, a duplicate `BlogPost`/`BlogFilters`.

## 3. Provider / state findings

- No giant provider, no new store library. Two contexts (`Viewer`,
  `Cart`), three Zustand stores (`useUIStore`, `useGuestCartStore`,
  `useWishlistStore`), URL state for filters/sort/pagination.
- Server state stays on the server: initial cart server-rendered into
  `CartProvider`; `readViewer()`/`readIdentity()`/`findProduct`
  `cache()`d (one fetch per navigation/view instead of 2–3).
- `Viewer` type moved out of the client provider into
  `lib/api/types.ts` (F-SH-14, layer inversion fixed).
- One new shared hook: `use-debounced-query-param` (5 admin tables,
  ~107 lines of copies deleted). No other hooks were needed — the
  duplication lived in copy-pasted effects, not in hook defects.
- The wishlist has no server endpoint until Phase 8; its page gates on
  hydration instead of flashing "0 items saved".

## 4. Hook findings

- The only hook defect class found was duplication (five copies of the
  same debounce + page-reset + transition logic, two using a `useRef`
  timer, three an effect cleanup). Fixed by the one hook above, which
  destructures its options to primitives so the effect deps don't
  include a fresh object literal per render.
- `ThemeToggle` derives its icon during render instead of syncing by
  effect (removes its `set-state-in-effect` warning); the media-change
  handler re-applies the class on OS changes while on `system`.
- The two remaining `set-state-in-effect` lint warnings (wishlist gate,
  `CartProvider` gate) are the honest SSR-safe pattern — a lazy
  initializer would hydrate-mismatch. They stay.

## 5. Server / client findings

- **Server components by default:** `/contact` (server page + form
  island), `/account/*` layout (server + `AccountNav` island),
  `FeaturedProducts`/`NewArrivals`/`BrandsStrip` dropped `'use client'`.
  `CategoryGrid` stays client (image-error state is real interactivity).
- **`server-only` enforced:** storefront `lib/supabase.ts` +
  `lib/services.ts`; the admin's `lib/api/client.ts` already had it
  (it was resolving via hoisting — now a declared dep, F-SH-11).
- **No secrets client-side:** the only client-baked URL is
  `NEXT_PUBLIC_MEDIA_BASE_URL` (images). All API calls are server-only.
- **Theme, third attempt (F-SF-11):** (1) a blocking inline `<script>`
  mismatched hydration on every page (the browser hides a script's
  `nonce` from the DOM once parsed) and warned on data-driven 404s
  (the script is in the flight payload but not the dev error-shell
  HTML) — 70/90 storefront e2e tests failed. (2) `next/script`
  `beforeInteractive` is worse (same mismatch, unsuppressed — 9/9
  targeted specs failed). (3) Final mechanism: `applyTheme` writes a
  `nest-theme` cookie alongside `localStorage`; the root layout reads
  the cookie server-side and renders the `dark` class into the HTML —
  plain HTML on every render path. Targeted e2e 9/9 passed.
- **JSON-LD scripts (pre-existing, same mechanism):** the PDP/blog
  `application/ld+json` scripts carry `nonce={nonce}` and mismatched
  hydration the same way — `suppressHydrationWarning` on all four.
- **Caching:** catalogue pages dropped `force-dynamic` but stay dynamic
  for real reasons (`searchParams`, CSP-nonce `headers()` read,
  per-user `readViewer()`); the 10 user-specific pages keep it.
  `readViewer()`/`readIdentity()` use per-request `cache()`, never
  cross-request.

## 6. TypeScript findings

- Both apps extend `tsconfig.base.json`; `packages/types` and
  `packages/config` have tsconfigs + `type-check` scripts. **51
  strictness errors fixed, none suppressed** (`exactOptionalPropertyTypes`
  ~30, `noUncheckedIndexedAccess` ~5, `RequestInit.body` ×2, plus the
  `packages/ui` trio and the `cspRequest` return annotation).
- **Admin `any`: 20 → 0.** Removing the casts surfaced 5 real errors:
  coupon insert/update spreading explicit `undefined` (conditional
  spreads now); legacy `Review` claiming non-null DB-nullable columns
  (widened to the Row); `formatRelativeTime(null)` rendering epoch
  1970 (em dash); `log-action` inserting a `user_agent` key the table
  lacks + `unknown` where `Json` is wanted (key dropped, JSON
  round-trip at the insert); one `: any` in a `reduce` (inference).
- **Contract transcription reconciled (F-SH-01):** against the served
  OpenAPI document + the live API — admin's `hasPrevious` → `hasPrev`
  and `emailVerifiedAt` → `emailVerified: boolean` (3 declarations);
  the shared `StatusBadge` gained the missing live statuses
  (`placed`, `confirmed`, `delivery_failed`); legacy `OrderStatus` /
  `PaymentStatus` / `FulfillmentStatus` are `@deprecated`.
- No `as unknown as` anywhere; no `@ts-ignore`. The one deliberate
  `as`-free JSON conversion is `JSON.parse(JSON.stringify(changes))`
  at the audit insert (the value IS the parsed JSON).

## 7. Duplication / coupling findings

- Shared where call sites agree: debounce hook, money module,
  `slugify`/`Stat`/`Chip`/field classes, `orNull`/`fieldErrorsFrom`,
  `assertSuccessEnvelope`, `SectionHeading`, `line-notice.ts`,
  `category-tree.ts`, `AccountNav`/`ContactForm` islands.
- NOT shared where they differ (see §2's rejection table).
- Coupling fixed: both proxies import CSP via `@nest/config/csp`
  (was `../../../`); `Viewer` type moved to the API types layer;
  admin `transpilePackages` trimmed; coupon/review queries typed.
- Remaining coupling by design: the blog's Supabase layer (D-07),
  the admin's Supabase-direct coupon/review actions (D-08), the two
  `lib/api/types.ts` copies (migration, F-SH-01 remainder).

## 8. Performance findings (measured, not guessed)

| Measurement | Before | After |
|---|---|---|
| `ProductForm` editors / 5 keystrokes (Playwright probe) | 2 → 12 (+10) | 2 → 2 (+0) |
| `GET /products/:slug` per PDP view | 2 | 1 |
| `GET /auth/me` per admin navigation | 2–3 | 1 |
| `GET /auth/me` per account navigation | 2 | 1 |
| Round-trips before first paint (home) | 2 sequential | 1 `Promise.all` |
| Sitemap paging | sequential | concurrent batches of 5 |
| Checkout/blog fetches | waterfalls | parallel (`Promise.all` / started-before-await) |

No blind memoization: `memo()` went only on the two editors the probe
proved were re-rendering. The form's own re-render per keystroke is
correct for a controlled form and was left alone.

## 9. Files refactored

43 commits, 142 files, +4,451 / −2,547 vs `ae0e27f` (full list:
`git diff --name-only ae0e27f HEAD`). By area:

- **Storefront (largest):** `app/layout.tsx` (parallel fetch, server
  cart, cookie theme, `ThemeToggle` wiring), `app/contact/`
  (server page + `ContactForm` island), `app/account/layout.tsx` +
  `components/account/AccountNav.tsx`, `components/home/*` (rails as
  server components, `SectionHeading`), `components/SearchBar.tsx`
  (unified), `components/ThemeToggle.tsx`, `components/cart/*`
  (server cart, shared `line-notice`), `app/products/[slug]/page.tsx`
  (cached fetch, server `formatted` price, JSON-LD suppression),
  `app/products/(listing)/page.tsx` (`isApiSort` guard),
  `lib/api/client.ts` + `viewer.ts` + `types.ts` + `endpoints.ts`
  (envelope assertion, cached viewer, moved types),
  `lib/api/category-tree.ts` (new), `lib/services.ts` (dead wrappers
  deleted, `server-only`), `stores/ui-store.ts` (cookie persistence),
  `components/layout/header/main-header.tsx` +
  `mobile-menu.tsx` (toggle placement, 360px fix, drawer theme row),
  `app/globals.css` (44px action button).
- **Admin:** `lib/api/identity.ts` (cached), `lib/api/client.ts`
  (envelope), `lib/api/types.ts` (contract fixes),
  `actions/coupon.actions.ts` + `review.actions.ts` + `product.actions.ts` +
  `category-brand.actions.ts` + `inventory.actions.ts` (validation,
  typed queries, `ok` shape), `app/(dashboard)/coupons/page.tsx` +
  `reviews/page.tsx` (typed queries), `components/reviews/ReviewsTable.tsx`,
  `components/products/ProductTable.tsx` (shared money),
  `components/orders/OrderDetail.tsx` + `PaymentVerificationPanel.tsx`
  (extracted), `components/coupons/CouponsTable.tsx` + `CouponForm.tsx`
  (extracted), `hooks/use-debounced-query-param.ts` (new),
  `lib/api/action-utils.ts` (shared helpers), `lib/slugify.ts` (new),
  `components/ui/admin.tsx` (shared `Stat`/`Chip`/fields),
  `lib/audit/log-action.ts` (typed insert, attributable skip),
  `app/(dashboard)/page.tsx` (low-stock shape), `next.config.ts`
  (transpile list), `e2e/qa-layout.spec.ts` (stale premise, in the
  storefront — listed here for the test change).
- **Shared:** `packages/types/src/money.ts` (new),
  `packages/types/src/enums.ts` (deprecated legacy),
  `packages/types/src/domain.ts` (honest `Review` nullability),
  `packages/types/src/schemas.ts` (dead `couponSchema` deleted),
  `packages/config/src/content-security-policy.ts` (return annotation
  only) + `package.json` (`"./csp"` export, tailwindcss removed),
  `packages/ui/src/status-badge.tsx` (live statuses),
  `packages/ui/src/toast.tsx` (`warning`, tokens, cleanup),
  `packages/ui/src/*` (9 dead modules deleted).
- **Tests:** `apps/api/test/infrastructure/money-formatting.spec.ts`
  (allowlist updated for the shared money helper), `apps/storefront/e2e/qa-layout.spec.ts`
  (stale `uiOnly` premise replaced).
- **Docs (new):** the 5 area reports + this report + the refactor log
  (all in the repo root, on this branch).
- **Not touched:** `apps/api` source (read-only — the money-guard spec
  edit is a test allowlist, its own documented workflow);
  `apps/mobile` (out of scope); `main`, `phase-1-2-overnight`,
  `flutter-app`, `muse/full-admin-redesign-product-catalog`,
  `muse/autonomous-hardening` (never touched).

## 10. Tests added / changed

- **Changed:** `money-formatting.spec.ts` — the ProductTable allowance
  now covers the new `formatMoneyMinor` line; the three stale PDP
  allowances deleted with their lines (the guard's own two-direction
  rule). `qa-layout.spec.ts` — the stale `.bg-[#E14A5C]` premise
  replaced with `.min-w-[8rem]` (dropdown-menu, ui-only, third file).
- **Added:** none as new files — the mission's tests are the existing
  suites run against the refactored code (Jest, both e2e suites, axe),
  plus the temporary Playwright probes (render-count, cart-lines,
  overflow) which were removed after use. The 5 new repo-root
  documents are reports, not tests.
- **Not weakened:** no test was relaxed, no warning suppressed for
  green, no allowance added without a matching line. The two
  `set-state-in-effect` warnings that remain are the honest SSR-safe
  pattern, documented in the log.

## 11. Exact gate results

All commands run on this branch at HEAD `9b20edd` unless noted.
`pnpm` is the `~/workspace/bin` shim.

| Gate | Command | Result |
|---|---|---|
| Jest (API suite) | `source ~/workspace/mongo-test/jest-env.sh && pnpm --filter api test` (re-run after the money-guard fix) | **exit 0 — 77/78 suites passed (1 skipped), 1517/1532 tests passed (15 skipped), 0 failed, 470.7 s**. First run on this branch failed only the money guard (2 tests); the guard was updated per its own rule and the suite re-run clean. Identical to the session-9 baseline. |
| Storefront type-check | `pnpm --filter storefront type-check` | **exit 0** |
| Admin type-check | `pnpm --filter admin type-check` | **exit 0** |
| `@nest/ui` type-check | `pnpm --filter @nest/ui exec tsc --noEmit` | **exit 0** (was exit 2) |
| `@nest/types` type-check | `pnpm --filter @nest/types type-check` | **exit 0** (new gate) |
| `@nest/config` type-check | `pnpm --filter @nest/config type-check` | **exit 0** (new gate) |
| Storefront lint | `pnpm --filter storefront lint` | **exit 0, 14 warnings** (baseline 16) |
| Admin lint | `pnpm --filter admin lint` | **exit 0, 10 warnings** (baseline 32) |
| Storefront production build | `NODE_ENV=production pnpm --filter storefront build` | **exit 0** (all routes; `/contact`, `/products/[slug]`, `/cart`, `/wishlist` included) |
| Admin production build | `NODE_ENV=production pnpm --filter admin build` | **exit 0** (all routes) |
| API build | `pnpm --filter api build` | **exit 0** (run as part of the demo re-seed) |
| Storefront e2e | `pnpm --filter storefront test:e2e` (full suite, 103 tests, 12.9 m) | **101 passed, 2 failed, exit 1.** (1) `qa-layout:131` — `500 /blog`: pre-existing environmental (the e2e env never configures Supabase; fails on any branch; the real fix is D-07). (2) `qa-layout:230` — image opacity: **flake** (passes in isolation, 1 passed in 1.1 m; load-timing on the saturated 1.5-CPU cell). First run on this branch was 20 passed / 70 failed (theme-script hydration plague); fixed by the cookie mechanism + JSON-LD suppression + 44px toggle + 360px overflow fix + stale premise. |
| Admin e2e | `pnpm --filter admin test:e2e` (33 tests, 8.3 m) | **13 passed, 20 failed, exit 1 — ALL PRE-EXISTING (F-AD-11).** 18 are CSP console-errors (the admin's `loading.tsx` chunks blocked by `strict-dynamic`); 2 are sign-out timeouts (the menu never opens). Both reproduce identically on the base `ae0e27f` in a scratch worktree (orders queue spec + sign-out spec). Any fix changes the approved CSP — owner decision D-14. |
| Axe a11y sweep | `node axe-all-routes.mjs` (26 admin + storefront route/state combos, desktop + mobile) | **exit 0 — 0 violation rules on all 26 combinations** |
| Runtime smoke (live demo) | curl checks after the demo rebuild | home 200, `/products` 200, PDP 200 (renders `380.00 EGP`, the server `formatted`), `/cart` 200, `/wishlist` 200, `/contact` 200, `/search?q=esp32` 200, `/account/orders` 307 (login redirect, correct), `/admin` 200, `/admin/login` 200; API health `{"status":"ok"}`, 60 products |
| Overflow (360px) | `node e2e/qa/overflow.mjs / 360` (+ `/products`) | **scrollWidth 360 = viewport** on both (was 404 with the header toggle in it) |
| Lockfile verification | YAML parse + importer-vs-manifest script (all 10 importers) | valid; no mismatch except `packages/ui`'s pre-existing auto-installed Radix peer deps; every referenced version exists in `packages:`/`snapshots:` |

Environment notes for the record: the sandbox cannot run `pnpm
install` (every pnpm write fails on `chown` — EPERM, and EINVAL inside
`unshare -r`), so the F-SH-11 lockfile was hand-edited (importers only,
+6/−26) and verified as above; the owner's first `pnpm install` on a
real machine is the real confirmation. The runtime restarted twice
during verification (Jest run 1 and an axe-sweep wait were interrupted;
both were re-run clean afterwards). The demo DB was dropped and
re-seeded several times by the guards' requirements (`nest_browser_check`
must not exist for Jest or e2e); the demo is currently NOT seeded and
no servers are running.

## 12. Remaining tech debt (prioritised)

1. **Phase 8 migration (F-AD-01 / D-08)** — coupons/reviews to the API.
   Backend work; the frontend is ready (typed queries, real revalidation).
2. **Admin CSP defect (F-AD-11 / D-14)** — `strict-dynamic` blocks the
   admin's `loading.tsx` chunks; sign-out menu never opens in the e2e's
   conditions. Pre-existing, verified on the base. Needs an owner
   decision (any fix changes the approved CSP).
3. **Blog model (F-SF-03 / D-07)** — an API posts model removes the last
   Supabase surface, the `view-model.ts` translation layer, and the
   `/blog` 500 without Supabase config.
4. **Single-copy API contract (F-SH-01 remainder)** — move wire types
   to `packages/types` or generate them from `docs/api/openapi.v1.json`.
5. **Token unification (F-SH-08 remainder)** — 850 + 1,234 lines of
   `globals.css`, values drifted; owner decision.
6. **Dark-mode scope (F-SH-09 / D-13)** — dark primary colour (crimson
   vs cyan) + admin dark mode (or explicit light-only).
7. **`ProductForm` per-section state** — the migration that would let
   the sections split cleanly.
8. **Typed-object inputs for coupon/review actions** — callers still
   build raw `FormData`; a separate mechanical pass.
9. **First-visit system-dark flash** — with the cookie mechanism, a
   first-visit system-dark user (no saved choice) flashes until the
   store init runs; the init writes the cookie, so every later load is
   server-correct.
10. **Orphaned lockfile entries** (`@supabase/ssr@0.5.2`, etc.) — left
    for a real `pnpm install` to prune (F-SH-11).

## 13. Scores

| Score | Before | After |
|---|---|---|
| Maintainability | 6.5/10 | **8/10** |
| Scalability | 6/10 | **7.5/10** |

The ceilings are the deferred items (§12 1–6). None of those is a
frontend-only fix, and none was faked.

## 14. Branch + HEAD

- Branch: `muse/frontend-architecture-hardening`
- HEAD of the code changes: `9b20edd` (docs: record pre-existing admin
  CSP defect (F-AD-11, D-14)). This report itself was committed as
  `e8608a2` (docs only — the code at `9b20edd` is what was verified).
- Base: `ae0e27f` (tree identical to `phase-1-2-overnight` tip `5a1fd5c`)
- 44 commits, all local. No push, merge or deploy. Previous branches
  untouched (`main`, `phase-1-2-overnight`, `flutter-app`,
  `muse/full-admin-redesign-product-catalog`,
  `muse/autonomous-hardening`).

## 15. Git working tree status

```
$ git status --short
?? MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md
?? apps/mobile/
```

Clean except the two intentionally untracked items (see the header).
`git diff --stat ae0e27f HEAD`: 142 files changed, +4,451 / −2,547.
