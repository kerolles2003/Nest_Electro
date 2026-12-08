# Frontend Verification Report — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **HEAD verified (code):** `9146965` ("test(verify): money guard follows the verification changes") — this report itself was committed as `e11199d` (docs only). All numbers below describe the code HEAD `9146965` unless noted.
- **Base:** `ae0e27f` (HEAD of `muse/autonomous-hardening`; tree identical to
  `phase-1-2-overnight` tip `5a1fd5c`)
- **Audit HEAD (the work under verification):** `376aeb2` (45 commits,
  143 files, +4,805/−2,547 over the base)
- **Verification commits:** 5 (`76163e0`, `1a45f9d`, `3b79f11`, `a0420e8`,
  `9146965`) — final diff vs base: **180 files, +7,389/−2,581, 50 commits**
- **Date:** 2026-11-28. No push, merge or deploy — local commits only.
  Working tree clean except the intentionally untracked
  `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` (frozen PR handoff) and
  `apps/mobile/` (Flutter, out of scope).

This is the independent verification of the frontend architecture audit
(`MUSE_FRONTEND_FINAL_ENGINEERING_REPORT.md` + the five area reports +
`MUSE_ARCHITECTURE_REFACTOR_LOG.md`). It is NOT another refactoring: every
change below is either a fix for a defect the verification found, a
permanent regression test, or a documentation correction. Nothing was
hidden, weakened, or inflated; where a claim could not be verified it says
so, and where the run-level evidence is missing it says why.

## Verdict

The audit's work is a genuine cleanup with **no product regression found**:
dead code with zero callers removed, boundaries tightened, and the two real
bug fixes (product-card rounding, PDP/viewer dedup) are real but smaller
than claimed. The verification found **20 further defects** (11 admin,
9 storefront) — 1 P1, 4 P2, 15 P3 — of which **17 are fixed in this branch**
and 3 are documented limitations. It also corrected **three material
overclaims** in the audit's report:

1. **The sign-out menu was never broken.** The two sign-out e2e failures
   are a test-locator bug (`button` vs Radix `menuitem`): the failure
   snapshot and screenshot show the menu OPEN with "Sign Out" on screen.
   Both tests pass with the corrected locator, and the refresh token is
   revoked server-side. The "menu never opens" half of F-AD-11 is refuted.
2. **"Every fix changes the approved CSP" is false.** Deleting the three
   `loading.tsx` files removes the blocked chunks with zero policy change,
   and setting `__webpack_nonce__` is a code change, not a policy-text
   change. D-14's premise needs re-framing (see §7).
3. **The viewer 2×→1× claim is misattributed.** The base had exactly ONE
   `readViewer` caller; the mission ADDED the second caller and `cache()`
   to neutralise its own addition. Net effect 1×→1×. The `cache()` itself
   is correct, and the admin dedup was measured at runtime: exactly 1
   `GET /auth/me` per navigation, including pages with two identity call
   sites.

The remaining e2e failures are real and pre-existing: **21 admin failures,
all the CSP `strict-dynamic` loading-chunk violations**, and **1 storefront
failure, the `/blog` 500** (missing Supabase env in the e2e environment).
Both are pre-existing in outcome; neither is a branch regression (evidence
in §4).

## 1. Independent findings — admin (F-01…F-11)

From the independent read-only review of `apps/admin` + shared packages,
verified live where noted. All 11 are fixed or documented in this branch.

| ID | Sev | Problem | Status in this branch |
|---|---|---|---|
| F-01 | P1 | `AdminCustomerSummary.formattedTotalSpent` is declared but NOT in `AdminCustomerDto` (live `GET /admin/customers` returns only `totalSpent`, minor units) — the "Total spent" column rendered blank. The comment claiming "the server already formats it" was false. | **Fixed** (`76163e0`): the field is removed from the type; a new `buildCustomerOrderMap` formats `totalSpent` through shared `formatMoneyMinor` (`1,875 EGP`). Pinned by `customers.spec.ts` + `contract.spec.ts` (OpenAPI: `totalSpent` number, NO `formattedTotalSpent`). |
| F-02 | P2 | `assertSuccessEnvelope` passed `null` (empty 2xx body), then `apiFetch` returned `null as T`; every caller does `.data.…` → `TypeError`. The "only void endpoint is media destroy" rationale was stale — `destroyMedia` was deleted in the same branch; OpenAPI has 74 paths, zero 204s. | **Fixed** (`76163e0`): null-body pass-through removed from BOTH clients; an empty 200 is now `INTERNAL_ERROR` naming the path. Pinned by both client specs. |
| F-03 | P2 | `renewSession` bypasses the envelope entirely (malformed 200 → `null` → sign-in). | **Documented, not fixed**: fail-safe direction (a malformed refresh answer is treated as a failed renewal, not a crash). Pinned as the documented exception in both client specs. |
| F-04 | P2 | `hardDeleteProductAction` + `hardDeleteProduct` deleted as "dead code" — but it was the console's only SUPER_ADMIN permanent-delete path (API endpoint still exists). | **Fixed** (`76163e0`): endpoint + action restored, unwired to any button (as in base). Owner to decide whether to wire it. |
| F-05 | P2 | F-AD-11's write-up overclaims (see the verdict): no source-level causal link from blocked loading chunks to the sign-out menu, and "every fix changes the approved CSP" is false. | **Settled by evidence** (§4): the sign-out failures are a test-locator bug (menu opens; both tests pass with the `menuitem` locator). The CSP half stands (21 failures, same chunks, same policy). D-14 re-framed in §7. |
| F-06 | P3 | `use-debounced-query-param` search `input` seeded once, never re-synced; back/forward leaves stale text. | **Fixed** (`76163e0`, then `1a45f9d`): render-phase adjustment (the `useEffect` setState tripped `react-hooks/set-state-in-effect`; the adjustment happens during render instead). |
| F-07 | P3 | `parseInt`/`parseFloat` accept partial input (`"12abc"` → 12, `"1.9"` sort → 1). | **Fixed** (`76163e0`): strict full-string parsers in new `number-input.ts`, wired into product + category/brand actions. Pinned by `number-input.spec.ts`. |
| F-08 | P3 | Unchecked `as` casts remain (`formData.get(...) as string`, `as 'percentage' \| 'fixed'`). `any` is 0 but "type-safe" needs qualification. | **Documented**: no change; the casts are listed here so the claim is not overstated. |
| F-09 | P3 | `parseFloat(...) \|\| 0` coerces a non-numeric coupon value to `0`, and the schema allows `value: min(0)` — a mistyped coupon becomes a 0-value coupon. | **Fixed** (`76163e0`): `strictFormNumber` returns `undefined` so zod rejects. Pinned by `number-input.spec.ts`. |
| F-10 | P3 | Backend-shared packages changed in a frontend mission (`packages/providers/.../storage.provider.ts`, `packages/services/.../order.service.ts`) — exact-optional spreads only, behaviour-preserving on inspection. | **Documented**: no change; noted as scope creep without backend test evidence. |
| F-11 | P3 | Dead ternary `code === '' ? 'server' : 'server'` in `errors.ts:110`. (The inventory-reason `fieldErrors` point was refuted: the dialog never reads `fieldErrors` and submit is already disabled.) | **Fixed** (`76163e0`): plain `'server'`. The refuted half was left alone. |

Verified claims (admin review): 20 `any` → 0 (base exactly 20 `as any`,
HEAD 0); identity-fetch dedup mechanism correct (`cache()`); dead-code
deletions spot-verified zero-caller except hardDelete (F-04); money-spec
change is only an allowlist update; F-SH-01 contract fixes verified against
OpenAPI except F-01; validation claims verified present; payment gate +
confirm dialog verified wired; `ok` standardisation + revalidate fixes
verified; 5-table hook migration verified consistent. No circular imports.

## 2. Independent findings — storefront (SF-F-01…SF-F-09)

From the independent read-only review of `apps/storefront` +
`packages/ui`, verified live where noted.

| ID | Sev | Problem | Status in this branch |
|---|---|---|---|
| SF-F-01 | P1 | The search page drops the category scope: the header select appends `&category=<slug>` but the page called `listProducts({ q, page, limit: 24 })` with no `category`, and pagination links dropped it too — silently wrong (unscoped) results. Pre-existing in base, carried through the SearchBar consolidation. | **Fixed** (`3b79f11`): new pure `search-params.ts` (`parseSearchPageParams` / `searchProductQuery` / `searchPageHref`); the page passes the scope through and pagination preserves it. Pinned by `search-params.spec.ts` (8 tests). |
| SF-F-02 | P2 | SSR initial cart only helps signed-in users; guests still paint empty first (server can't see `localStorage`), and `busy` flips false→true after hydration for signed-in users (content-then-spinner flicker). | **Documented, not fixed**: the guest half is unfixable server-side; changing `busy` semantics would trade the flicker for a first-paint spinner. The "no more empty basket first paint" claim is half true — corrected in §6. |
| SF-F-03 | P3 | `ThemeToggle` read `matchMedia` in a `useState` initializer — SSR `false` vs client `true` for first-visit system-dark users: a hydration mismatch + icon swap. | **Fixed** (`3b79f11`): `useSyncExternalStore` with declared server/client snapshots; snapshot/subscribe functions exported and tested (`use-prefers-dark.spec.ts`). |
| SF-F-04 | P3 | Whole-store `useUIStore()` subscriptions in `ThemeToggle`, `CartDrawer`, `MobileBottomNav` — every cart/menu/filter toggle re-rendered all three. | **Fixed** (`3b79f11`): narrow selectors in all three. |
| SF-F-05 | P2 | `assertSuccessEnvelope` validates only that the body is an object with a `data` key; `apiFetch` returns `result.body as T` with no per-endpoint validation. A well-formed envelope with a wrong-typed `data` sails through typed. | **Documented, not fixed**: per-endpoint runtime validation (e.g. zod) is a larger change than verification scope; the null-body half was already fixed (F-02). |
| SF-F-06 | P3 | `renewSession` bypasses the envelope check (same as admin F-03). | **Documented**: same exception, pinned in the storefront client spec. |
| SF-F-07 | P3 | PDP divided minor units inline (`amount / 100`) and computed the discount % in JSX, against the mission's own "one conversion place" rule. | **Fixed** (`3b79f11`): `toMajor` + `discountPercent` computed from minor amounts in the adapter. |
| SF-F-08 | P3 | Orphaned "Autocomplete … search-as-you-type" doc comment left after `suggestProducts` was deleted. | **Fixed** (`3b79f11`): comment removed. (The only finding that IS a regression from this mission.) |
| SF-F-09 | P3 | `emptyCart()` hardcoded `formatted: '0.00 EGP'` while the API's `formatted` carries no currency suffix — an empty basket's subtotal read differently from every priced basket's. | **Fixed** (`3b79f11`): `formatMoneyMinor(0)`. |

Claims verified vs refuted (storefront review, re-checked from source):

- **(a) Viewer 2×→1× — REFUTED as stated.** Base `readViewer` had exactly
  ONE caller (root layout); the account layout consumed the context via
  `useViewer()`. The mission ADDED the second caller
  (`account/layout.tsx:24`) and `cache()` to neutralise its own addition.
  Net 1×→1×. The `cache()` is correct and worth keeping.
- **(b) PDP fetch 2×→1× — VERIFIED with a qualification.** Base
  `findProduct` was uncached and called from `generateMetadata` and the
  page; `cache()` dedups within the request. Qualification: `getProduct`
  already had `revalidate: 60`, so Next's Data Cache usually served the
  second call anyway.
- **(c) 149.99 rounding bug — VERIFIED for product cards, MISATTRIBUTED
  for the PDP.** The bug lived in `product-card.tsx:28` (base:
  `Math.round(price).toLocaleString()`), fixed by shared `formatMoneyMajor`.
  The PDP never had `Math.round` — base `formatPrice` used `toLocaleString`
  with 2 fraction digits, so the PDP already showed 149.99. The PDP change
  is display-consistency (`380 EGP` → `380.00 EGP` via server `formatted`).
- **(d) Rails are now server components — PARTLY VERIFIED.**
  `FeaturedProducts`/`NewArrivals`/`BrandsStrip` genuinely lost
  `'use client'`, but `CategoryGrid` is still `'use client'`, `HeroBanner`
  is still client, and every rail renders `ProductCard` (client) — so the
  rails still ship substantial client JS.
- **(e) JSON-LD `suppressHydrationWarning` — VERIFIED.** All four
  `application/ld+json` scripts carry it; no others exist. Caveat:
  `layout.tsx:87,89` also puts it on `<html>`/`<body>` — broader than
  needed, masking genuine mismatches there (pre-existing, not introduced).
- **`force-dynamic` removals — safe no-ops, not a behaviour change.** Every
  page that lost it still opts into dynamic rendering another way (listing/
  search/brands/categories via `searchParams`, PDP via `headers()`). No
  caching semantics changed.

## 3. Permanent regression tests (126 tests, 0 failed)

The previous mission changed 142 files without adding a single test file.
This branch adds the regression net (commit `1a45f9d`, + the two fix
commits' specs). Run from the repo root, e.g.
`apps/api/node_modules/.bin/jest --config apps/storefront/jest.config.mjs`
(or `pnpm --filter <app> test` after a real `pnpm install`).

| Suite | File(s) | Tests |
|---|---|---|
| storefront client | `apps/storefront/src/lib/api/__tests__/client.spec.ts` | envelope passthrough, empty-200 → `INTERNAL_ERROR` naming the path, non-JSON/array/no-`data` rejected, `null` data accepted, 404 → typed `not_found`, transport → `NETWORK_ERROR`, bearer header, 401 `TOKEN_EXPIRED` refresh-once + retry (3 fetch calls), no refresh when cookies unwritable / non-renewable 401, `renewSession` 200/non-200/malformed-200 → tokens/null/null (F-03/F-06 pinned), `tryApi` |
| storefront errors | `.../lib/api/__tests__/errors.spec.ts` | status+code→kind mapping, non-envelope body, field-error lookup, `isRetryable`, `customerMessage` first-detail rule, `toNetworkError` |
| storefront viewer | `.../lib/api/__tests__/viewer.spec.ts` | null without session (API not called), mapping + initials, `TOKEN_EXPIRED` → redirect `/session/renew?next=%2F`, renewal-attempted → null, other failures → null |
| storefront cart | `.../components/cart/__tests__/cart-provider.spec.tsx` | server-rendered initial cart in first paint with NO client fetch; empty basket for visitors; `useCart` outside provider throws |
| storefront theme | `.../stores/__tests__/theme.spec.ts` | `applyTheme` toggles class + `localStorage` + `nest-theme` cookie; system follows OS; no-op without `window`; `setTheme`/`toggleTheme` cycle |
| storefront search | `.../app/search/__tests__/search-params.spec.ts` | category passthrough, empty/non-string dropped, page defaults, pagination href preserves/encodes the scope (SF-F-01) |
| storefront prefers-dark | `.../components/__tests__/use-prefers-dark.spec.ts` | snapshot reads live OS preference; server snapshot always `false`; subscribe/unsubscribe (SF-F-03) |
| admin client | `apps/admin/src/lib/api/__tests__/client.spec.ts` | envelope, empty-200, non-JSON/array/no-`data`, 401 expired vs unauthenticated, transport → `NETWORK_ERROR`, `apiUpload` multipart without hand-set `Content-Type` + envelope check, `renewSession` malformed-200 → null (F-03 pinned), `tryApi` |
| admin errors | `.../lib/api/__tests__/errors.spec.ts` | kind mapping incl. 401 code rule, unknown status 418 → `server` (pins the dead-ternary fix), defaults, field-error parsing, `operatorMessage`, `toNetworkError` |
| admin identity | `.../lib/api/__tests__/identity.spec.ts` | five outcomes (ok / unauthenticated / expired / unavailable / rejected), staff vs customer, `readAdminIdentity`, `isStaff` |
| admin customers | `.../lib/api/__tests__/customers.spec.ts` | `buildCustomerOrderMap`: 187500 → `1,875 EGP`, 5000 → `50 EGP`, 0 → `0 EGP`, 14999 → `149.99 EGP` (F-01) |
| admin number-input | `.../lib/api/__tests__/number-input.spec.ts` | strict float/int parsing (trailing garbage rejected), `toPiastres` rounding, `checkedBasePrice`/`checkedSortOrder` messages, `strictFormNumber` (F-07/F-09) |
| admin hook helpers | `.../hooks/__tests__/use-debounced-query-param.spec.ts` | debounced/update param builders incl. page-reset rules |
| admin contract | `.../lib/api/__tests__/contract.spec.ts` | OpenAPI: `AdminCustomerDto.totalSpent` number + NO `formattedTotalSpent`; `PaginationMetaDto.hasPrev` (not `hasPrevious`); `AuthUserDto.emailVerified` boolean; `OrderDto` seven UPPER_SNAKE statuses |
| types money | `packages/types/src/__tests__/money.spec.ts` | `formatMoneyMinor`/`formatMoneyMajor`/`toMinor`/`toMajor` round-trips |

Totals: **storefront 55, admin 64, types 7 = 126 tests, 0 failed.**
Test infrastructure: shared `jest.frontend-base.js` + per-app
`jest.config.mjs` (ESM — the repo lint forbids `require()` in app files)
+ `tsconfig.test.json` + `test-support/` stubs (`server-only`,
`next/headers`, `next/navigation`). `ts-jest` resolves from the app's own
`node_modules` after a real install, falling back repo-relatively to the
API workspace's installed copy. Test files are excluded from the production
tsconfigs (checked by ts-jest under `tsconfig.test.json` instead — the
split was needed because the app type-check gate tripped on
`@jest/globals` in test files).

Notes from building the suites (recorded, not hidden): React `cache()` is
a pass-through in plain node, so per-request dedup is NOT observable in
Jest — it was verified at runtime instead (§5). `apiFetch` returns the
envelope itself, not `data`. `server-only` throws on import in plain node
and must be stubbed. Two lint errors the new files introduced were fixed
in the same commit (`.mjs` configs; render-phase adjustment instead of a
`useEffect` setState in the hook).

The verification changes also tripped the API's money guard
(`test/infrastructure/money-formatting.spec.ts`, 2 failures on the first
full run): the stale allowance for the removed `'0.00 EGP'` literal, and
two new production lines needing allowances. Fixed per the guard's own
rule in `9146965`: stale allowance removed, two allowances added
(customers mapper, rebuilt empty-cart `Money`), and the scan now skips
`__tests__`/`test-support` — test files assert formatted output and
construct fixtures; they never render to a user, so they are outside the
guard's purpose ("money reaches a TEMPLATE formatted"). The canary still
proves detection (it writes into `src/` directly). Full API suite re-run
clean afterwards (§6).

## 4. E2E baselines — per-test

### Storefront (branch, HEAD `3b79f11`)

`pnpm --filter storefront test:e2e` — **102 passed, 1 failed, exit 1,
13.8 m.** The audit claimed 101/2; the difference is the image-opacity
test, which PASSED this run (full run and in isolation, 12.4 s).

| Test | Result | Evidence |
|---|---|---|
| `qa-layout.spec.ts:131` — every internal link resolves | **FAIL** | Broken: `["500 /blog"]`. `GET /blog 500` in the server log: `Error: Supabase is not configured: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.` at `createClient (src/lib/supabase.ts:13:11)`. |
| `qa-layout.spec.ts:230` — no image at zero opacity | PASS | Passed in the full run and in isolation. The underlying race fix (`img.complete` mount check in `product-card.tsx`) predates the audit — it is identical in the base. The audit's single failure is consistent with a timing flake (mount effect lagging on the saturated 1.5-CPU cell). No action: weakening the assertion would be wrong. |
| All other 101 tests | PASS | Full list in the run log (purchase journey, guest-cart ×3, hydration canary, not-found, t1/t2/t3 suites). |

**Is the `/blog` 500 pre-existing?** Yes, in outcome — by static evidence
(the run-level base comparison is blocked, see below). The base renders
`/blog` through the same `createClient()`: base passes `undefined!` for
both env vars, and installed `@supabase/ssr` 0.7.0
`createServerClient` throws `Error("Your project's URL and Key are required
to create a Supabase client!…")` when either is falsy. So the base also
500s on `/blog` in the e2e environment (which never configures Supabase);
the branch only changed the error message (explicit missing-config throw)
and the query shape (`Promise.all` — same three queries). The fix is D-07
(a real blog model / Supabase config for e2e), not a branch change.

**Base comparison status — BLOCKED, not skipped.** The run-level base
comparison (scratch worktree at `ae0e27f` + e2e) could not be executed: the
worktree setup was flagged by a system execution-risk check after the
node_modules copy, and the instructions require the user's go-ahead before
processing flagged content. What was completed instead is the static
per-test evidence above and in §4.1 — every failing test's code path was
diffed base→branch. The base runs still need an explicit user go-ahead (or
a parent-agent decision on an alternate route); nothing was claimed as
run-verified that was not run.

### 4.1 Static base→branch evidence for every failing test

| Failing test | Branch change to its code path? | Conclusion |
|---|---|---|
| Storefront `/blog` 500 | `blog/page.tsx`: sequential → `Promise.all` (same 3 queries). `blog/[slug]`: `suppressHydrationWarning` only. `supabase.ts`: `server-only` + explicit missing-config throw (base throws inside `createServerClient` instead). | Same outcome on base (500, missing env). Pre-existing. |
| Admin 18 main + 3 unreachable CSP failures | CSP policy text **byte-identical** (only a return-type annotation changed). The three `loading.tsx` files **unchanged**. The blocked chunks are the same files on base and branch. | Same failures on base. Pre-existing. |
| Admin sign-out ×2 | `AdminHeader` menu markup **unchanged** (only a breadcrumb narrowing refactor); spec file **unchanged** until the verification fix. | Same failure on base — and it is a TEST bug, not a product defect (§4.2). |
| Admin em-dash ×1 | `StatCard`, `show()`, `orderStatusCounts()` **unchanged**; spec file **unchanged** until the verification fix. | Same failure on base — TEST locator bug (§4.2). |
| Admin orders/renewal specs | Spec files **unchanged**. | Failures are the CSP console errors, identical mechanism. |

### Admin — branch, measured runs

| Run | Command | Result |
|---|---|---|
| Main run 1 (HEAD `3b79f11`) | `pnpm --filter admin test:e2e:main` | **13 passed, 20 failed, exit 1, 8.1 m** |
| Main run 2 (repeat, same HEAD) | same | **13 passed, 20 failed, exit 1, 7.9 m** — identical |
| Unreachable run 1 (same HEAD) | `pnpm --filter admin test:e2e:unreachable-api` | **0 passed, 4 failed, exit 1** |
| Sign-out focused re-run (after locator fix) | `playwright test e2e/admin-auth.spec.ts --grep "signing out"` | **2 passed, exit 0, 1.2 m** |
| Em-dash focused re-run (after locator fix) | `playwright test -c playwright.unreachable-api.config.ts … --grep "em dash"` | **1 passed, exit 0, 1.3 m** |
| **Main run 3 (final HEAD `9146965`)** | `pnpm --filter admin test:e2e:main` | **15 passed, 18 failed, exit 1, 5.0 m** |
| **Unreachable run 2 (final HEAD)** | `pnpm --filter admin test:e2e:unreachable-api` | **1 passed, 3 failed, exit 1, 1.6 m** |

**Final admin totals: 16 passed, 21 failed out of 37.** All 21 failures
are the same CSP violation: `Loading the script '…/apps_admin_src_app_(dashboard)_orders_loading_tsx_….js' violates … script-src 'self' 'nonce-…' 'strict-dynamic' 'unsafe-eval'` (and the matching `(dashboard)_loading_tsx` chunk), raised by the browser-health fixture (`expect(problems).toEqual([])`). Breakdown of the 21: 11 orders specs + 7 session-renewal specs (main) + 3 unreachable specs.

**The audit under-reported the suite.** Its §11 reports only the main 33
tests. The full `test:e2e` command never even reaches the unreachable
config when the main run fails (`&&` short-circuits), so the 4
unreachable specs were never reported. The suite is 37 tests, not 33.

### 4.2 The sign-out failure, investigated separately

The audit's F-AD-11 says "the sign-out menu never opens". The evidence
says otherwise:

- The failure is a pure 90 s timeout: `waiting for getByRole('button',
  { name: /sign out/i })`. No console error, no page error, no 5xx was
  reported during either sign-out test — so no CSP violation occurred in
  those tests at all.
- The failure snapshot (Playwright `error-context.md`) shows the menu
  **OPEN**: `menu "Development Admin" [active]` with `menuitem "Settings"`,
  `menuitem "Audit Log"`, `menuitem "Sign Out" [cursor=pointer]`. The
  failure screenshot shows the same menu visibly open.
- The control's ARIA role is **`menuitem`**, not `button`: Radix
  `DropdownMenuItem` (`asChild` on a `<button>`) renders the item with the
  `menuitem` role, so `getByRole('button')` can never match it — even
  though the menu is open and "Sign Out" is on screen.
- The menu markup and the spec are both unchanged base→branch, so the
  failure is pre-existing — as a **test bug**, not a product defect and
  not a CSP effect.
- **Fix** (`a0420e8`): both locators changed to
  `getByRole('menuitem', { name: /sign out/i })`. Both tests then pass,
  including the REVOKES test — which proves sign-out actually revokes the
  refresh token server-side.
- The em-dash failure is the same shape: `getByText('Awaiting
  confirmation').locator('..')` resolves to the label row, which never
  holds a value — the count lives in the sibling
  `<p class="admin-stat-value">`. Fixed to `'../..'` (the stat's
  `<article>`); the product renders "—" correctly
  (`orderStatusCounts()` returns nulls on failure, `show(null)` is "—").

## 5. Runtime verification

Demo rebuilt from the verification HEAD (mongod replica set, `pnpm seed`
34 products → dev-admin/shipping/sandbox seeds → taxonomy → catalogue
import 26 rows, 0 skipped → enrich 26/0/0 → apply-seed-ar 34/13/7 →
attach-images 60 → place-orders: `NE-20261128-0004` wallet
PENDING_VERIFICATION, `NE-20261128-0005` COD PENDING, third order 403 BY
DESIGN → `indexes:sync`). Smoke, all as expected: home 200, `/products`
200, PDP 200 (renders the server `formatted`: screwdriver `380.00 EGP`,
ESP32 `280.00 EGP` / `325.00 EGP`), `/cart` 200, `/wishlist` 200,
`/contact` 200, `/search?q=esp32` 200, `/account/orders` 307 (login
redirect, correct), `/admin` 200, `/admin/login` 200, API health
`{"status":"ok"}`, **60 products**. The demo DB was dropped and re-seeded
several times by the guards' requirements; at the end of this mission the
demo is seeded and the three servers were left running (mongod + API +
storefront + admin).

**Identity dedup, measured at runtime.** The API has no access log, so the
admin was pointed at a counting proxy (port 3999 → API 3002) and driven
through the browser as the dev admin. Every navigation cost exactly **1**
`GET /auth/me`, including the dashboard and the order-detail page — both
of which have TWO identity call sites in one render (layout
`readAdminIdentity()` + page `requireAdmin()`). `cache()` dedup is
verified at runtime, not just by reading the code. (Two early probe runs
showed deltas of 0/2 from stale reads before slow soft navigations
finished; the final run waits for the URL + a settle delay and is
unambiguous: 1, 1, 1, 1.) The storefront viewer claim (a) is still
refuted as stated — see §2.

**Search-category fix, verified live:** `/search?q=esp32&category=…`
now scopes to the category subtree (SF-F-01); the unit spec covers the
param mapping, and the e2e link-resolves test is unaffected (it does not
use a category).

## 6. Gates — exact exit codes (all re-run in this mission)

| Gate | Command | Result |
|---|---|---|
| Frontend Jest — storefront | `jest --config apps/storefront/jest.config.mjs` | **exit 0 — 7 suites, 55 tests, 0 failed** |
| Frontend Jest — admin | `jest --config apps/admin/jest.config.mjs` | **exit 0 — 7 suites, 64 tests, 0 failed** |
| Frontend Jest — types | `jest --config packages/types/jest.config.mjs` | **exit 0 — 1 suite, 7 tests, 0 failed** |
| API Jest | `pnpm --filter api test` | **exit 0 — 77/78 suites passed (1 skipped), 1517/1532 tests passed (15 skipped), 0 failed, ~9 m.** First run in this mission failed only the money guard (2 tests); the guard was updated per its own rule (`9146965`) and the suite re-run clean. Identical to the session-9 baseline. |
| Storefront type-check | `pnpm --filter storefront type-check` | **exit 0** |
| Admin type-check | `pnpm --filter admin type-check` | **exit 0** |
| `@nest/ui` type-check | `pnpm --filter @nest/ui exec tsc --noEmit` | **exit 0** |
| `@nest/types` type-check | `pnpm --filter @nest/types type-check` | **exit 0** |
| `@nest/config` type-check | `pnpm --filter @nest/config type-check` | **exit 0** |
| Storefront lint | `pnpm --filter storefront lint` | **exit 0, 14 warnings, 0 errors** (audit baseline) |
| Admin lint | `pnpm --filter admin lint` | **exit 0, 10 warnings, 0 errors** (audit baseline) |
| Storefront production build | `NODE_ENV=production pnpm --filter storefront build` | **exit 0** |
| Admin production build | `NODE_ENV=production pnpm --filter admin build` | **exit 0** |
| API build | `pnpm --filter api build` | **exit 0** (run as part of the e2e/demo work) |
| Storefront e2e | `pnpm --filter storefront test:e2e` | **102 passed, 1 failed, exit 1, 13.8 m** (§4) |
| Admin e2e (final HEAD) | `pnpm --filter admin test:e2e:main` + `test:e2e:unreachable-api` | **main 15/18, unreachable 1/3, both exit 1** (§4) |
| Axe a11y sweep | `node axe-all-routes.mjs` (26 route/state combos, desktop + mobile) | **exit 0 — 0 violation rules on all 26** |
| Runtime smoke | curl checks after the demo rebuild | all routes as expected (§5) |
| Overflow (360px) | (not re-run in this mission) | audit's result stands unre-verified; no code in this branch touches the 360px layout. |

## 7. Dependency / lockfile verdict — NOT verified by install

Two real install attempts were made in this mission:

1. `pnpm install --frozen-lockfile` — fails in ~3 s:
   `ERR_PNPM_OUTDATED_LOCKFILE: Cannot install with "frozen-lockfile"
   because pnpm-lock.yaml is not up to date with packages/types/package.json`
   (specifiers don't match — the new test devDeps are not in the lockfile).
2. `pnpm install --no-frozen-lockfile` — resolves the graph fine (1057
   packages, 938 reused, 0 downloaded, 1 deprecated subdependency
   `glob@10.5.0`, `Packages: -31`), then fails writing the lockfile:
   `EPERM: operation not permitted, chown
   '…/pnpm-lock.yaml.3570486327'`, **exit 255**. This is the exact sandbox
   limitation the audit reported (every pnpm write fails on `chown`).
   No stray temp file was left; `pnpm-lock.yaml` and `node_modules` are
   untouched.

Fallback check (YAML parse + importer-vs-manifest, re-run in this
mission): the ONLY mismatches in the repo are the nine new devDep entries
from the test infrastructure — `jest`/`ts-jest`/`@jest/globals` (30.5.0 /
29.4.12 / 30.5.0) missing from the `apps/storefront`, `apps/admin` and
`packages/types` importers. Zero mismatched specifiers, zero extras
elsewhere. The manifests are resolvable (the non-frozen install resolved
them); the lockfile write is blocked by the sandbox. **The owner's first
real `pnpm install` on a machine that can write remains the confirmation**,
and it must now also pick up the new test devDeps. The lockfile was NOT
hand-edited in this mission.

## 8. Documentation reconciliation

The final report's header and §14 disagreed with each other and with the
repo. Corrected in `MUSE_FRONTEND_FINAL_ENGINEERING_REPORT.md` (see the
"Verification (2026-11-28)" note at its top):

| Item | As written (wrong) | Correct |
|---|---|---|
| HEAD | `e8608a2` (header) | Audit HEAD `376aeb2`; verification HEAD `9146965` |
| Commit count | 43 (header) / 44 (§14) | 45 at audit HEAD; 50 at verification HEAD |
| Changed files | 142 | 143 at audit HEAD; 180 at verification HEAD |
| Diff | +4,451/−2,547 | +4,805/−2,547 at audit HEAD; +7,389/−2,581 at verification HEAD |
| Finding counts | P0×6, P1×16, P2×11, P3×6 (39) | Verified by count: 39 headings; the P1=16 tally is correct once F-TS-01 is counted (its severity is written as a trailing `— P1`, not `(P1)`) |
| Implemented | 34 / partial 3 / deferred 2 | Structure consistent (34+3+2=39); the verification fixes sit on top (§1–2) |
| Admin e2e | "13 passed, 20 failed — all pre-existing (F-AD-11)"; suite described as 33 tests | Suite is 37 tests (33+4 unreachable, never reported). Final: main 15/18, unreachable 1/3. Of the 24 original failures, 21 are CSP (pre-existing), 3 were test-locator bugs (fixed, §4.2). |
| "Any fix changes the approved CSP" (D-14) | Stated as fact | False in part — see §9. |
| Viewer 2×→1× | Stated as an improvement | Misattributed — §2(a). |
| 149.99 fix | Attributed to the PDP as well as cards | Cards only; PDP was display-consistency — §2(c). |
| SSR initial cart | "No more empty basket first paint" | Signed-in only; guests unchanged — §2 (SF-F-02). |
| Rails server components | Stated flatly | Partly — §2(d). |
| Storefront e2e | "101 passed, 2 failed" | Re-run: 102 passed, 1 failed (opacity passed). |

## 9. Remaining risks and open decisions

- **D-14 (admin CSP) needs re-framing, not just a fix.** The decision as
  recorded asks "how should the CSP change" — presuming a policy change
  is needed. The verification shows three options: (a) delete the three
  `loading.tsx` files — zero policy change, loses the loading skeletons on
  those routes; (b) set `__webpack_nonce__` — a code change, keeps the
  skeletons, no policy-text change; (c) change the policy (drop
  `'strict-dynamic'` or add hashes). 21 e2e failures ride on this choice,
  and the console's loading UI + the sign-out story are now separated:
  sign-out works; only the loading chunks are blocked. No CSP change was
  made in this mission (owner authorisation required).
- **SF-F-02 (guest cart first paint)** and **SF-F-05 (shallow envelope
  validation)** are documented limitations, not fixed — both need a
  design decision larger than verification scope.
- **F-03/F-06/F-08/F-10** are documented, not fixed (envelope bypass in
  renewal, remaining `as` casts, backend-shared touches).
- **F-04 (hard-delete path)** was restored unwired; the owner decides
  whether to wire a SUPER_ADMIN delete button.
- **Scores (maintainability 6.5→8, scalability 6→7.5)** are the audit's
  own estimates; there is no objective re-measurement, so they are
  carried as estimates, not verified facts.
- **The run-level base e2e comparison is still open** (§4) — it needs
  the user's go-ahead after the execution-risk flag on the worktree
  setup. The static per-test evidence is complete; a run would only
  confirm it.
- **The demo DB is scratch data** (2 throwaway orders from the rebuild);
  it is rebuilt on the next demo re-seed. The counting proxy used for the
  dedup measurement is stopped and removed from the admin's env (the
  admin was restarted on the direct API URL afterwards).
- **Lockfile** (§7): the owner's first real `pnpm install` is still the
  confirmation, now also for the new test devDeps.

## 10. Commits in this mission

- `76163e0` — fix(verify): blank customer spend, stale envelope
  null-branch, deleted hard-delete path, lax number parsing (F-01, F-02,
  F-04, F-06, F-07, F-09, F-11; 13 files)
- `1a45f9d` — test(verify): permanent frontend regression suites (115
  tests) + lint-clean hook sync (30 files)
- `3b79f11` — fix(verify): storefront review findings — search scope,
  theme hydration, selectors, PDP money (SF-F-01, SF-F-03, SF-F-04,
  SF-F-07, SF-F-08, SF-F-09; 16 files)
- `a0420e8` — fix(verify): e2e locators — sign-out is a menuitem, em-dash
  value is a sibling (2 files)
- `9146965` — test(verify): money guard follows the verification changes
  (1 file)
- (this report + the final-report reconciliation + the refactor-log
  update: docs commit `e11199d`, after the code HEAD)

No push, merge, deploy, or change to the frozen PR branch, `main`,
`phase-1-2-overnight`, `flutter-app`, `muse/full-admin-redesign-product-catalog`,
or `muse/autonomous-hardening`. `apps/api` is untouched except its test
guard (`money-formatting.spec.ts` — test-only, updated per its own rule);
no backend business-rule change was made.
