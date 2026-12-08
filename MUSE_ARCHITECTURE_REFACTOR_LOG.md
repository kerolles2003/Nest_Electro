# Nest Electro — Frontend Architecture Refactor Log

Branch: `muse/frontend-architecture-hardening`
Base: `ae0e27f` (HEAD of `muse/autonomous-hardening`).

## Base-branch decision (2026-11-27)

- The brief asked to start from the latest verified UX-polish branch if one
  exists. No web UX-polish branch exists (`git branch -a | grep -i polish`
  matches only `flutter/phase-7-polish`, which is the Flutter app and out of
  scope). Falling back to `muse/autonomous-hardening` HEAD `ae0e27f`.
- Verified: `git rev-parse ae0e27f^{tree}` ==
  `git rev-parse 5a1fd5c^{tree}` == `f5cc31ad57196945e497b35cee23a30c77ade3d9`
  (`git diff --stat ae0e27f 5a1fd5c` is empty). The hardening tree and the
  `phase-1-2-overnight` tip `5a1fd5c` (merge of PR #2) are identical, so the
  branch starts from the newest verified web state.
- Never branched from `flutter-app` (796e3c6) — it contains the mobile app.

## Baseline gates (before any change, on ae0e27f)

| Gate | Command | Result |
|---|---|---|
| Storefront typecheck | `pnpm --filter storefront type-check` | exit 0 |
| Admin typecheck | `pnpm --filter admin type-check` | exit 0 |
| packages/ui standalone typecheck | `pnpm --filter @nest/ui exec tsc --noEmit` | exit 2 — 2 errors, pre-existing (see F-TS-01): `dropdown-menu.tsx:91` (`checked: CheckedState \| undefined` vs `exactOptionalPropertyTypes`), `toast.tsx:52` (same class: `message: string \| undefined` in a `Toast` literal). No gate uses standalone ui tsc. |
| Storefront lint | `pnpm --filter storefront lint` | exit 0 — 16 warnings, 0 errors (unused imports/vars; `react-hooks/set-state-in-effect` in CartProvider, FilterSidebar, ProductCard, WishlistButton, ThemeToggle, GuestCartMerge, product page) |
| Admin lint | `pnpm --filter admin lint` | exit 0 — 32 warnings, 0 errors (unused imports/vars; `set-state-in-effect` in CouponsTable, CustomersTable, ReviewsTable; `any` in `review.actions.ts:131`, `log-action.ts:85`) |

Scale: storefront 125 ts/tsx files / 14,019 lines; admin 79 files / 14,971
lines; packages/ui 25 files / 1,756 lines. Next.js 16.2.4, React 19.2.4.

## Severity scale

- **P0** — security issue, broken critical behaviour, serious architectural defect.
- **P1** — major maintainability, scalability, or reliability problem.
- **P2** — significant duplication, coupling, or structural inconsistency.
- **P3** — smaller cleanup / code-quality improvement.

## Refactor log

### F-TS-01 — packages/ui standalone tsc fails (2 errors, exactOptionalPropertyTypes) — P1

- **Files:** `packages/ui/src/dropdown-menu.tsx:91`,
  `packages/ui/src/toast.tsx:52`.
- **Problem:** the ui package's tsconfig enables
  `exactOptionalPropertyTypes`, but two files assign an explicit `undefined`
  to an optional prop: `checked={checked}` where `checked` is
  `CheckedState | undefined`, and a `Toast` literal with
  `message: string | undefined`. Standalone `tsc --noEmit` exits 2.
  Pre-existing since the base commit; no gate runs it, so it rotted silently.
- **Why it matters:** the shared design-system package does not typecheck on
  its own; every consumer inherits the lie that these props accept
  `undefined`. It also blocks adding a ui typecheck gate.
- **Fix:** `dropdown-menu.tsx` now omits the `checked` prop entirely when it
  is `undefined` (conditional spread) instead of passing an explicit
  `undefined`; `toast.tsx` builds the `Toast` literal with the `message` key
  omitted when there is no message. Also deleted `packages/ui/src/use-toast.ts`:
  a second, shadcn-style `useToast` that was imported nowhere (not in the
  barrel, not by either app), duplicated the `useToast` exported from
  `toast.tsx` with different behaviour (throw vs SSR dummy), and broke the
  standalone typecheck (TS4058: its return type named the unexported
  `ToastContextValue`).
- **Tests / verification:** `pnpm --filter @nest/ui exec tsc --noEmit` now
  exits 0 (was exit 2 with 3 errors: the two `exactOptionalPropertyTypes`
  errors plus TS4058). Storefront + admin typechecks re-run after the change
  in the verification pass.

### F-SF-01 — Dead Supabase wishlist actions; lib/supabase.ts has no server-only guard (P0)

- **File:** `apps/storefront/src/actions/wishlist.actions.ts` (whole file).
- **Problem:** talks to Supabase (`supabase.auth.getUser()`,
  `from('wishlists')`) under an auth model that no longer exists (API httpOnly
  cookies), returns raw DB error messages to the client, and pulls in
  `lib/supabase.ts`, which has no `server-only` guard.
- **Fix:** deleted `src/actions/wishlist.actions.ts` (0 callers, verified
  including e2e); added `import 'server-only'` to `lib/supabase.ts` (still
  used by the blog via `lib/services.ts`) and replaced the `!` env assertions
  with an explicit error naming the missing variables.
- **Tests / verification:** storefront `tsc --noEmit` exit 0 after the
  change. Committed as `1048cb7`.

### F-SF-02 — Root layout + force-dynamic defeat catalogue caching (P1)

- **Files:** `apps/storefront/src/app/layout.tsx:46`,
  `apps/storefront/src/components/Navbar.tsx:62`, 13 pages with
  `export const dynamic = 'force-dynamic'`.
- **Problem:** layout awaits `readViewer()` then Navbar awaits the category
  tree — two sequential API round-trips before first paint on every route —
  and `force-dynamic` nullifies the `revalidate: 60/300` in `endpoints.ts`.
- **Fix:** parallelise viewer + tree in the layout; drop `force-dynamic`
  from catalogue pages that only need `revalidate: 60` (keep it on
  auth/checkout/account pages).
- **Tests / verification:** DONE. The tree fetch moved from `Navbar.tsx`
  into a new `apps/storefront/src/lib/api/category-tree.ts` (same
  fail-soft behaviour — logs and renders without the menu — and the same
  doc comment), the Navbar is now a sync component taking `categories`
  as a prop, and the root layout starts `readViewer()` and
  `categoryTree()` together with one `Promise.all` instead of awaiting
  them sequentially (two API round-trips → one before first paint).
  `force-dynamic` was removed from the 5 catalogue pages (brands/[slug],
  categories/[slug], products/(listing), products/[slug], search) so the
  `revalidate: 60/300` on their endpoint fetches actually caches — those
  pages are dynamic for other reasons already (`searchParams` on the
  listing/search/brand/category pages, the CSP-nonce `headers()` read
  on the product page, and the layout's per-user `readViewer()` on all
  of them), so no page changes its dynamic/static character, only its
  data caching. The 10 user-specific pages keep `force-dynamic`
  (account ×4, checkout, login, register, forgot-password ×2,
  verify-email). Verified: `pnpm --filter storefront type-check` exit
  0; lint exit 0, 14 warnings (unchanged); live dev server home 200
  and `/products` 200 with the category header rendering.

### F-SF-03 — Blog is the last Supabase surface; two data sources, two type systems (P1)

- **Files:** `apps/storefront/src/lib/services.ts`,
  `apps/storefront/src/app/blog/page.tsx`,
  `apps/storefront/src/components/blog/RelatedPosts.tsx`,
  `apps/storefront/src/lib/api/view-model.ts`.
- **Problem:** blog reads Supabase directly while everything else uses the
  NestJS API; `view-model.ts` exists only to translate API DTOs back into
  legacy Supabase shapes. Two failure modes, two caching stories, two
  `Category`/`Brand` types.
- **Fix:** (pending — owner decision if the blog's home changes; the
  minimal safe step is `server-only` guards + deleting the 3 dead
  `getCached*` wrappers. Recorded as a candidate, not yet decided.)
- **Tests / verification:** DONE (minimal safe step). Deleted the three
  dead wrappers `getCachedCategoryBySlug` / `getCachedBrandBySlug` /
  `getCachedProductBySlug` from `apps/storefront/src/lib/services.ts`
  (zero callers verified — the catalogue pages moved to the NestJS API
  in F-SF-02); `getCachedBlogPostBySlug` stays — it is live from
  `blog/[slug]`'s `generateMetadata` + page. Added an explicit
  `import 'server-only'` to `services.ts` (the guard was previously only
  transitive via `lib/supabase.ts`). Verified: `pnpm --filter storefront
  type-check` exit 0; lint exit 0, 15 warnings (unchanged); home 200,
  /products 200 on the live dev server. `/blog` returns 500 on this dev
  server — pre-existing, NOT a regression: `env.sh` carries no Supabase
  variables, and the same 500 reproduces with this change stashed. The
  blog's real fix (a posts model in the API) is the Phase 8 / owner
  decision D-07; `view-model.ts` is untouched (pure type-only functions,
  no Supabase access).

### F-SF-04 — Product page double-fetch (P1)

- **File:** `apps/storefront/src/app/products/[slug]/page.tsx:98,109,157`.
- **Problem:** `findProduct()` runs in both `generateMetadata` and the page
  with no `React.cache()` — 2× `GET /products/:slug` per view.
- **Fix:** wrap the API `getProduct` call in `cache()` and call it from both
  places.
- **Tests / verification:** DONE. `findProduct` in
  `apps/storefront/src/app/products/[slug]/page.tsx` is now `cache(async
  (slug) => …)`; `generateMetadata` and the page share one `GET
  /products/:slug` per view. Verified: `pnpm --filter storefront type-check`
  exit 0.

### F-SF-05 — Cart fetched client-side after hydration; /cart and /wishlist render empty shells (P1)

- **Files:** `apps/storefront/src/components/cart/CartProvider.tsx:136-176`,
  `apps/storefront/src/app/cart/page.tsx`, `apps/storefront/src/app/wishlist/page.tsx`.
- **Problem:** layout passes only `signedIn`; the priced cart loads in an
  effect after hydration, so the badge/drawer always paint empty then fill.
- **Fix:** server-render the initial cart in the layout (pass `cart` as a
  prop alongside `viewer`) and let `CartProvider` hydrate from it.
- **Tests / verification:** DONE. The root layout now calls
  `readCartView([])` — the same server action the client calls, with no
  guest lines — alongside `readViewer()` and `categoryTree()` in the one
  `Promise.all`, and passes `initialCartView.cart` through `SiteProviders`
  into `CartProvider`, which initialises its state from it (and starts
  `busy=false` when a cart arrived). For a signed-in customer that is the
  account cart, so the badge, the drawer and `/cart` paint with real
  numbers; for a visitor it is the empty cart (no API call) and the
  client effect still re-prices the guest lines after hydration exactly
  as before. The post-hydration re-read is kept deliberately — prices
  move, and the server cart is a first paint, not a promise. `/cart`
  renders the real cart on first paint now (verified live: `/cart` 200,
  "Your cart is empty" from the server cart rather than "Loading your
  cart…"). The wishlist half has no server fix — there is no wishlist
  endpoint until Phase 8 — so it got the same hydration gate the guest
  cart already uses: the page shows "Loading your wishlist…" until the
  persisted store has hydrated, instead of flashing "0 items saved" and
  the empty state over a real list (verified live: `/wishlist` 200).
  Verified: `pnpm --filter storefront type-check` exit 0; lint exit 0,
  15 warnings (was 14 — the +1 is the `set-state-in-effect` warning on
  the wishlist hydration gate, the same pattern `CartProvider` already
  carries for the identical reason: the effect version is required for
  SSR safety, a lazy initializer would hydrate-mismatch).

### F-SF-06 — No runtime validation of API responses; envelope cast with `as T` (P1)

- **Files:** `apps/storefront/src/lib/api/client.ts:234`, `zod` installed but
  unused in `src/`.
- **Problem:** a malformed API payload is trusted as `T` and fails later in
  render.
- **Fix:** minimal envelope check in `apiFetch` (validate `data` presence /
  shape once, throw `ApiError` on mismatch). No per-endpoint schemas in the
  first pass.
- **Tests / verification:** DONE (with F-AD-03, same commit). Added
  `assertSuccessEnvelope` to `apps/storefront/src/lib/api/client.ts` and
  `apps/admin/src/lib/api/client.ts`, called from `apiFetch` (both) and
  `apiUpload` (admin) after the `>= 400` check. Verified against the API
  contract (`API-CONTRACT.md` §3) and the controllers: every 2xx is
  `{ data: … }`, no 204s — the only void endpoint is media destroy, whose
  call site is typed `Promise<void>` and never reads `data`. So an empty
  (`null`) body passes, while `undefined` (non-JSON body), arrays,
  primitives, and objects without `data` throw a typed server `ApiError`
  naming the path. `safeJson` now returns `undefined` (not `null`) for
  unparseable bodies so "no body" and "not JSON" stay distinguishable;
  both `toApiError`s already handle `undefined` safely. Runtime-verified
  against the live demo API: storefront home 200, product page 200 with the
  real product rendered, zero "Malformed API response" in the log — the
  check ran on every `apiFetch` (layout viewer + category tree + cached
  product fetch) with no false positives. Typechecks: storefront exit 0,
  admin exit 0.

### F-SF-07 — Checkout + blog waterfalls (P1)

- **Files:** `apps/storefront/src/app/checkout/page.tsx:109,114`,
  `apps/storefront/src/app/blog/page.tsx:69-71`,
  `apps/storefront/src/app/sitemap.ts:92-100`.
- **Problem:** `getPaymentMethods()` sequential after the quote (independent);
  blog's three queries sequential; sitemap pages sequentially up to 10,000
  products with `force-dynamic`.
- **Fix:** join payment methods into the first `Promise.all`; `Promise.all`
  the blog queries; concurrent small batches + revalidate for the sitemap.
- **Tests / verification:** DONE. Checkout starts the quote and the
  payment-methods fetch before awaiting either (failure semantics preserved:
  `tryApi` never throws, so the COD-only degradation and the quote-error
  shell are unchanged). Blog runs `listPosts` + `getAllCategories` +
  `getAllTags` in one `Promise.all`. Sitemap fetches page 1, then the
  remaining pages in concurrent batches of 5 using `meta.totalPages`
  (capped at `MAX_PRODUCTS`), instead of one sequential round-trip per page.
  The sitemap stays `force-dynamic` (a product publish must reflect
  immediately); the batching alone removes the sequential latency. Verified:
  `pnpm --filter storefront type-check` exit 0.

### F-SF-08 — Duplicated SearchBars, cart-line renderers, product rails (P2)

- **Files:** `apps/storefront/src/components/SearchBar.tsx` vs
  `apps/storefront/src/components/layout/header/search-bar.tsx`;
  `CartDrawer.tsx` vs `cart/CartView.tsx`;
  `home/FeaturedProducts.tsx` vs `home/NewArrivals.tsx`.
- **Fix:** one `SearchBar` with optional `categories`; shared `CartLines`
  component; shared `ProductRail` component.
- **Tests / verification:** DONE (with two reasoned scope changes).
  - SearchBar: unified. The header/hero bar and the search-page bar are
    now one component at `components/SearchBar.tsx` (`categories?` —
    a select when given, the static "All categories" label when not;
    `variant: 'header' | 'page'` keeps each placement's exact classes,
    placeholder and aria-label). `components/layout/header/search-bar.tsx`
    deleted; `MainHeader`, `HeroBanner`, `MobileMenu` (a fourth importer
    the first grep missed — caught by the live 500, see below) and the
    search page updated (`variant="page"`).
  - Cart lines: the literally duplicated `lineNotice()` is now one
    shared `components/cart/line-notice.ts`, used by both `CartDrawerLine`
    and `CartRow`. The two renderers themselves were NOT merged: their
    layouts genuinely differ (drawer: compact div, icon remove, unit
    price under the name; page: roomy `li`, SKU, line total + "each",
    labelled Remove button) — a shared component would be a
    variant-branched config object, not an abstraction.
  - Rails: the shared piece is the section heading, now
    `components/home/SectionHeading.tsx` (kicker/title/href/linkLabel),
    used by FeaturedProducts, NewArrivals and CategoryGrid. A full
    `ProductRail` was NOT built: the rails differ in card variant (grid
    vs list), grid, count (all vs first 8), stagger (100ms vs 50ms) and
    section wrapper — nine props for two call sites. BrandsStrip keeps
    its own heading (no link, different title size).
  - Verified: `pnpm --filter storefront type-check` exit 0; lint exit 0,
    15 warnings (unchanged); home 200, `/search?q=esp32` 200, `/cart`
    200. Playwright (headless, live dev server): added a product from
    the listing — drawer shows 1 `cart-line`, subtotal 380.00 EGP;
    `/cart` shows 1 `cart-page-line`, same subtotal. Lesson: after a
    file move, grep the WHOLE tree for the old path — `mobile-menu.tsx`
    was a fourth `search-bar` importer the first grep missed, and the
    typecheck did not catch the missing module; the live 500 did. The
    full e2e suite was not run: its config owns its servers and refuses
    to start while the demo API holds port 3002.

### F-SF-09 — God components with inner components (P2)

- **Files:** `apps/storefront/src/components/FilterSidebar.tsx` (489 lines,
  inner `FilterGroup`/`SearchableFilterGroup`),
  `apps/storefront/src/app/products/[slug]/page.tsx` (512 lines),
  `apps/storefront/src/components/account/AddressBook.tsx` (484 lines, inner
  `GovernorateField`), listing page `buildUrl`/`buildUrlExcluding`
  duplication.
- **Problem:** inner components are re-created per render (remounts, lost
  state); duplicated URL builders drift.
- **Fix:** hoist inner components to module scope / separate files; collapse
  `buildUrlExcluding` into `buildUrl`; render `Money.formatted` on the
  product page.
- **Tests / verification:** DONE (two of three as written; the first
  verified not-applicable). (1) Inner components: NONE EXIST — every
  helper in `FilterSidebar` (`FilterGroup`, `SearchableFilterGroup`,
  `CheckboxFilter`, `PriceRangeSlider`) and `AddressBook` (`AddressCard`,
  `AddressForm`, `GovernorateField`, `Field`) is already module-level;
  verified by grep for indented `function` declarations (zero hits).
  The audit's premise was stale; nothing to hoist. (2) `buildUrlExcluding`
  deleted; its 4 call sites are now `buildUrl(currentParams, { key:
  undefined })` — the merged value is `undefined` and the loop already
  skips nullish values, so the behaviour is identical by construction.
  (3) The product page's visible price now renders the server's
  `formatted` (`basePriceFormatted` / `salePriceFormatted` carried
  through the adapter); the divided numbers stay only because the
  JSON-LD needs schema.org `price` as a number. The page's doc comment
  was rewritten to record the trade-off that was taken deliberately
  (amount + currency are one string now; parsing `formatted` apart to
  keep the small-"EGP" design would reintroduce the violation).
  Verified: `pnpm --filter storefront type-check` exit 0; lint exit 0,
  15 warnings (unchanged); PDP 200 rendering "380.00 EGP" (no "380 EGP"
  remains); listing with `?category=tools` 200, active-filter remove
  link is `/products?sort=newest` — category dropped, sort kept.
  Visible change, intended: product-page prices gain the ".00" the cart
  already showed, so page, cart and checkout now agree.

### F-SF-10 — Dead code: home components, helpers, store fields (P3)

- **Files:** `CategoryCircles`, `BlogSection`, `PromoBanner`,
  `RecommendedProducts` (renders hardcoded fake `$` laptop prices),
  `ThemeToggle` (zero consumers), dead `getCached*` wrappers,
  `generateOrganizationJsonLd`, 4× `log*` fns, `imageDimensions`,
  `NewArrivalsSkeleton`, `BlogCardSkeleton`, `isSearchOpen`/`openSearch`,
  `suggestProducts` endpoint.
- **Problem:** ~600 lines of shipped-but-unreachable code, including a
  component that would show false prices if re-mounted.
- **Fix:** delete the verified-dead items. `ThemeToggle` is NOT deleted
  blindly — see F-SF-11 (the theme system is unwired, not unwanted).
- **Tests / verification:** DONE. Deleted, each verified zero-caller by
  grep over `apps/storefront/src` before removal: `CategoryCircles`,
  `BlogSection`, `PromoBanner`, `RecommendedProducts` (whole files —
  the last rendered hardcoded fake `$` laptop prices); `NewArrivalsSkeleton`
  and `BlogCardSkeleton` (their `ProductListSkeleton` import went with
  the first); `generateOrganizationJsonLd`; `imageDimensions` (plus the
  comment that referenced it); the `isSearchOpen`/`openSearch`/`closeSearch`
  store trio; the `suggestProducts` endpoint (+ its now-unused
  `ProductSuggestion` import); four of the five `log*` fns
  (`logCheckoutFailure`, `logStockConflict`, `logCartSyncFailure`,
  `logInventoryError`). KEPT, verified live: `logAuthFailure` (used by
  `proxy.ts`), the filter trio `isFilterOpen`/`openFilter`/`closeFilter`
  (used by `FilterSidebar`/`MobileFilterToggle`), `ThemeToggle` (wired
  under F-SF-11), the `getCached*` wrappers (already deleted under
  F-SF-03). Verified: `pnpm --filter storefront type-check` exit 0;
  lint exit 0, 14 warnings (was 15 — one left with a deleted file);
  home 200 on the live dev server.

### F-SF-11 — Theme system is unwired: ThemeToggle has zero consumers, persisted theme never applied on load (P2)

- **Files:** `apps/storefront/src/components/ThemeToggle.tsx`,
  `apps/storefront/src/stores/ui-store.ts:59-66,50-56`.
- **Problem:** `ThemeToggle` is imported nowhere; `setTheme` is never called
  outside the store. The module-level init only does
  `setState({ theme: saved })` without calling `applyTheme(saved)`, so a
  returning dark-mode user gets a light page until they toggle — and there is
  no toggle to press. `toggleTheme` also performs the DOM side effect inside
  the `set()` updater (impure, runs twice under StrictMode/dev).
- **Fix:** wire the toggle into the Navbar; fix init to apply the saved theme
  (blocking inline script in the layout to avoid FOUC, store kept in sync);
  move the DOM side effect out of the `set()` updater.
- **Tests / verification:** DONE. `ui-store.ts`: `toggleTheme` now computes
  the next theme from `get()`, calls `applyTheme`, then `set()` (the side
  effect is out of the updater); the module-level init now calls
  `applyTheme(saved)` as well as `setState`; `applyTheme` is exported. The
  root layout renders a blocking inline script (CSP-nonce, same pattern as
  the JSON-LD scripts) that applies the saved/system theme before first
  paint. `ThemeToggle` is wired into `MainHeader`'s action row, and its
  icon state is now derived during render (`theme` + a `systemDark` state
  fed by the media listener) instead of synced by an effect — which also
  removes its `set-state-in-effect` lint warning; the media-change handler
  now re-applies the class too, so an OS change while on `system` actually
  re-themes the page. Verified: `pnpm --filter storefront type-check` exit
  0; `pnpm --filter storefront lint` exit 0, 14 warnings (baseline 16, no
  ThemeToggle warning remains). Runtime on the live dev server: home 200,
  the `nest-theme` script is in the HTML, and the toggle button renders
  (`aria-label="Toggle theme"`). The dark-primary colour question (cyan vs
  crimson) is untouched — it is an owner decision under F-SH-09.
  **Follow-up — the no-flash mechanism was replaced twice (2026-11-27,
  found by the full storefront e2e run, 70/90 failing):** (1) the blocking
  inline `<script>` above mismatched hydration on EVERY page — the browser
  hides a script's `nonce` content attribute from the DOM once parsed
  (anti-exfiltration), so React's diff saw the DOM element WITHOUT the
  nonce the flight payload carries; `suppressHydrationWarning` on the
  element fixed normal pages but data-driven 404s still failed — they
  render an error-fallback shell in dev whose HTML lacks the script, so
  React creates it during hydration and warns ("Encountered a script tag
  while rendering React component"). (2) `next/script`
  `beforeInteractive` was tried and is WORSE — it renders the same React
  `<script>` element, same nonce mismatch, unsuppressed (9/9 targeted
  specs failed vs 3/9 with the raw script). (3) Final mechanism: NO
  script. `applyTheme` now writes a `nest-theme` cookie alongside
  `localStorage`, and the root layout reads the cookie server-side and
  renders the `dark` class into the HTML — plain HTML on every render
  path, no hydration issue on any of them. `system`/missing resolves on
  the client (the store init applies the OS preference after hydration);
  only a first-visit system-dark user can flash, and the init writes the
  cookie, so the next load is server-correct. Verified: targeted e2e
  (`hydration-canary` + `not-found`, 9 specs) **9 passed, 0 failed**;
  full storefront e2e re-run after it (see the final report).

### F-SF-12 — Whole pages/components client for one interactive island (P3)

- **Files:** `apps/storefront/src/app/contact/page.tsx` (whole page client
  for a `mailto:` form), `apps/storefront/src/app/account/layout.tsx`
  (whole account chrome client for `usePathname`), home rails
  (`FeaturedProducts`/`NewArrivals`/`BrandsStrip`/`CategoryGrid` client
  wrappers with no state), `CheckoutForm.tsx:8` (`import type` from a
  `server-only` module — safe only while type-only).
- **Fix:** server page + client form island for `/contact`; server account
  layout + tiny client nav; make the home rails server components; move
  `ManualPaymentInstructions` into `lib/api/types.ts`.
- **Tests / verification:** DONE. (1) `/contact` is now a server page
  (info column) + a `ContactForm` client island (draft, validation,
  mailto) — see also F-SF-13 for the a11y wiring. (2) The account layout
  is now a server component: it reads the viewer itself via `readViewer()`
  and renders only the navigation as a client island (`AccountNav`,
  mobile + desktop variants) — the active link is the one thing that
  needs `usePathname`. `readViewer()` is wrapped in React `cache()` so
  the layout's call is the same call the root layout already made, not
  a second `GET /auth/me` per account navigation. (3) The home rails
  `FeaturedProducts`, `NewArrivals` and `BrandsStrip` dropped
  `'use client'` — they hold no state and render client `ProductCard`s
  as children, which server components may do. `CategoryGrid` STAYS a
  client component: its `CategoryImage` holds image-error state
  (`useState`), which is real interactivity. (4)
  `ManualPaymentInstructions` moved from `endpoints.ts` to
  `lib/api/types.ts` (checkout section); `CheckoutForm` imports it from
  there and `endpoints.ts` imports it from `./types` — the type-only
  import from the server module is gone. Verified: `pnpm --filter
  storefront type-check` exit 0; lint exit 0, 14 warnings (unchanged);
  /contact 200, home 200, /account/orders 307 (redirect to login for an
  anonymous visitor — correct, not a 500). The logged-in account render
  was not driven in a browser here; the layout JSX moved verbatim and
  the viewer call is the cached one the root layout already makes.

### F-SF-13 — Contact form is a mailto hand-off with weak a11y (P2)

- **File:** `apps/storefront/src/app/contact/page.tsx`.
- **Problem:** submission opens the visitor's mail client (no backend, no
  rate limiting, dead click without a mail client); error messages not linked
  via `aria-describedby`/`aria-invalid`; labels lack `htmlFor`/`id`.
- **Fix:** (pending — whether a contact backend exists is an owner question;
  the a11y fixes are safe regardless. Record the backend question in
  MUSE_DEFERRED_OWNER_DECISIONS.md if no endpoint exists.)
- **Tests / verification:** DONE (a11y half). Every field now has an `id`
  its label points at (`htmlFor`), an error gets its own `id` that the
  input names via `aria-describedby`, `aria-invalid` marks the field, and
  the "email app opened" notice has `role="status"` — a screen reader
  announces the error with the field instead of leaving it as a coloured
  paragraph below it. The form also carries `noValidate` now: the native
  browser bubble used to pre-empt the custom validation on the email
  field, so the wired errors would never have been reached there. The
  mailto hand-off itself is unchanged. The backend question is already
  recorded — deferred decision D-06 (public contact channel): a
  monitored inbox, the WhatsApp number from D-02, or both; no new entry
  needed. Verified: `pnpm --filter storefront type-check` exit 0; lint
  exit 0, 14 warnings (unchanged); /contact 200 with `for="contact-name"`
  + `id="contact-name"` in the HTML.

## Admin findings (auditor report `/tmp/fe-audit/admin.md`, 2026-11-27)

Admin scale: 79 ts/tsx files / 14,971 lines; 27 `"use client"` files; 9
Server Action files (~1,565 lines); 2 route handlers. All pages are async
Server Components; every dashboard page calls `requireAdmin()`. Auth is
NestJS API via httpOnly cookies; coupons + reviews are the only legacy
Supabase surfaces in admin (no blog surface here). Counts: **P0 ×2, P1 ×4,
P2 ×3, P3 ×1**.

### F-AD-01 — Coupons & reviews bypass the API (anon-key Supabase); audit trail silently broken; hard deletes (P0)

- **Files:** `apps/admin/src/actions/coupon.actions.ts`,
  `apps/admin/src/actions/review.actions.ts`,
  `apps/admin/src/app/(dashboard)/coupons/page.tsx`,
  `apps/admin/src/app/(dashboard)/reviews/page.tsx`,
  `apps/admin/src/lib/audit/log-action.ts:43-83`,
  `apps/admin/src/lib/supabase.ts:9-10`.
- **Problem:** (a) All coupon/review reads and writes go through the anon-key
  Supabase client, so Row-Level Security is the only authorization boundary
  — the API's `RolesGuard` never sees them. `requireAdminActor()` proves the
  caller is staff to this server only. (b) `logAdminAction()` silently no-ops
  for every API admin: `adminId` is now a Mongo ObjectId, `UUID.test(adminId)`
  fails, it logs one warning per process and returns — so coupon
  create/update/toggle/delete and review moderate/delete are **unaudited**
  while the code and UI imply they are. (c) Deletes are hard deletes with no
  soft-delete/restore and only a native `confirm()` in the UI.
- **Why it matters:** unaudited destructive writes to production tables
  behind an anon key; a future RLS misconfiguration exposes the tables.
- **Fix:** the real fix is the Phase 8 migration (move coupons/reviews to the
  NestJS API like every other domain) — a backend change, out of scope for
  this mission (`apps/api` read-only). Frontend-only compensating steps in
  this mission: make the audit skip loud and attributable (see
  implementation notes in the commit); record the migration as a deferred
  owner decision. Do NOT silently keep implying these actions are audited.
- **Tests / verification:** DONE (frontend-only part). The skip was already
  loud (one warning per process, naming the reason); it is now
  attributable too — the warning context carries the acting admin's id
  (`{ action, entityType, adminId }`). The migration path is recorded in
  deferred decision **D-08**, extended with the security detail: the
  anon-key bypass (RLS as the only boundary), the unaudited destructive
  writes, the hard deletes behind a native `confirm()`, and the
  step-by-step migration (API models → `RolesGuard` endpoints → API
  audit → point the screens at the API → delete the Supabase-direct
  actions). What this mission could fix from the frontend is done:
  the queries are now fully typed (F-SH-10 — the casts that hid the
  untyped queries are gone) and the revalidation is real (F-AD-02).
  The remaining risk is backend-shaped and cannot be fixed here.
  Verified: `pnpm --filter admin type-check` exit 0; lint exit 0, 10
  warnings (unchanged).

### F-AD-02 — Dead `revalidatePath('/admin/coupons')` / `('/admin/reviews')`; UI papers over it with local state + full reloads (P0)

- **Files:** `apps/admin/src/actions/coupon.actions.ts:63,115,145,175`,
  `apps/admin/src/actions/review.actions.ts:48,78`;
  masked by `apps/admin/src/components/coupons/CouponsTable.tsx:181,211`
  (`window.location.reload()`), `:228,246` (local `setCoupons`),
  `apps/admin/src/components/reviews/ReviewsTable.tsx:131,149`
  (local `setReviews`).
- **Problem:** with `basePath: /admin`, `revalidatePath` takes route paths
  (`/coupons`), not URLs. The `/admin/…` paths name routes that don't exist
  and revalidate nothing — the codebase's own comments warn about exactly
  this (`product.actions.ts:197-205`). Tables survive only via a local
  `useState` copy of the rows patched on success, plus full reloads on
  coupon create/update.
- **Why it matters:** counts, tab badges, other pages, and other operators'
  views go stale after every coupon/review mutation; a filtered view shows
  wrong data with no error.
- **Fix:** change the six paths to `/coupons` / `/reviews`, delete the local
  `useState` row copies (render server props like `ProductTable` does), and
  delete the two `window.location.reload()` calls.
- **Tests / verification:** DONE. `coupon.actions.ts` 4×
  `revalidatePath('/admin/coupons')` → `revalidatePath('/coupons')`;
  `review.actions.ts` 2× `revalidatePath('/admin/reviews')` →
  `revalidatePath('/reviews')` (verified: no `revalidatePath('/admin…')`
  remains in `apps/admin/src`). `CouponsTable` and `ReviewsTable` no longer
  keep a `useState` copy of the server rows (props renamed `initialCoupons`
  → `coupons`, `initialReviews` → `reviews`, pages updated); all six
  mutation handlers now call `router.refresh()` after success instead of
  patching local state or `window.location.reload()`. Side benefit: the
  `status as any` cast in `ReviewsTable` is gone with the local patch.
  Verified: `pnpm --filter admin type-check` exit 0; grep confirms no
  `initialCoupons`/`initialReviews`/`setCoupons`/`setReviews`/
  `window.location.reload` remains in `apps/admin/src` (one comment mention
  in `OrderDetail.tsx:176` only).

### F-AD-03 — No runtime validation of any API response; the whole console trusts `as T` casts (P1)

- **Files:** `apps/admin/src/lib/api/client.ts:177` (`result.body as T`),
  `:226` (`body as T`); `apps/admin/src/lib/api/types.ts:12-29`.
- **Problem:** a single malformed API payload (missing `data`, wrong type,
  renamed field) becomes `undefined` property access inside a Server
  Component render — a 500/error boundary instead of a typed failure.
  `toApiError` validates only the *error* envelope. Same defect as F-SF-06
  in the storefront; fix both together.
- **Fix:** minimal envelope check in `apiFetch`/`apiUpload` (validate `data`
  presence/shape once, throw `ApiError` on mismatch); start with
  `AdminOrder`, `AdminProduct`, `AdminDashboardStats`.
- **Tests / verification:** DONE (with F-SF-06, same commit — see F-SF-06 for
  the full verification record). `assertSuccessEnvelope` added to
  `apps/admin/src/lib/api/client.ts`, called from `apiFetch` and `apiUpload`.
  Per-endpoint `data` schemas remain a follow-up; the envelope check is the
  first pass.

### F-AD-04 — Payment verification: no confirmation, weak amount input, busy-state leak on throw (P1)

- **Files:** `apps/admin/src/components/orders/OrderDetail.tsx:642-752`
  (panel), `:663-670` (`decide()`), `:128-180` (`perform()`), `:720-728`
  (amount input); `apps/admin/src/actions/admin-order.actions.ts:186-200`
  (accepts `0`).
- **Problem:** (a) Approving a manual transfer (mark paid) and rejecting it
  (customer-visible) are irreversible financial decisions with **no
  confirmation dialog** — every other destructive action has one. (b) Amount
  input is `type="text"` (no `type="number"`, `min`, `step`); `Number(amount)`
  gives `NaN` (rejected) or `0` for `''` (accepted by the `< 0` check — only
  the API amount-match saves it). No client-side "amount must equal total"
  check. (c) `decide()` and `perform()` set `busy`/`running` before `await`
  and clear it after, **not in `finally`** — a thrown action leaves buttons
  permanently disabled until navigation. (d) Panel is not a `<form>`.
- **Why it matters:** one fat-fingered approve/reject on a real transfer is
  a money error with a customer-visible consequence and no undo.
- **Fix:** wrap in a `<form>` with `type="number" min="0" step="0.01"
  required`, client-side "must equal order total" check, an `AdminDialog`
  confirm showing amount + order total, `try/finally` around the busy flags,
  and reject `amount <= 0` in the action.
- **Tests / verification:** DONE. In
  `apps/admin/src/components/orders/OrderDetail.tsx`: the amount row is now
  a `<form>` (Enter submits, native validation applies) with `type="number"
  min="0" step="0.01" required` and `aria-describedby` to the expected-total
  hint; Approve stays disabled until the entered amount equals the order
  total to the piastre (a cleared field can no longer submit 0); both
  Approve and Reject now open an `AdminDialog` confirm (amount + total for
  approve, customer-visible reason for reject) before any action runs; the
  reject row stays outside the form so Enter in the reason field cannot
  approve by accident; `decide()` and `perform()` (extracted `dispatch()`
  helper) clear `busy`/`running` in `finally`, so a thrown action no longer
  leaves the buttons disabled. In `admin-order.actions.ts`,
  `verifyPaymentAction` now rejects `amount <= 0`. Verified: `pnpm --filter
  admin type-check` exit 0; `pnpm --filter admin lint` exit 0, 29 warnings
  (baseline 32 — no new warnings in touched files; the rest are the
  pre-existing `any`s tracked under F-SH-10).

### F-AD-05 — `readIdentity()` called 2–3× per navigation with no dedup; identity + data fetch sequentially (P1)

- **Files:** `apps/admin/src/app/(dashboard)/layout.tsx`
  (`readAdminIdentity()`), every dashboard page (`requireAdmin()`), every
  action (`requireAdminActor()`); `apps/admin/src/lib/api/identity.ts:94`
  (no `cache()`); contrast `apps/admin/src/lib/services.ts:57` (Supabase
  client *is* `cache()`-deduped).
- **Problem:** each navigation costs 2× `GET /auth/me` (layout + page)
  before the page's own fetches start; actions add a third.
- **Why it matters:** latency on every admin navigation + needless API load.
- **Fix:** wrap `readIdentity()` in React `cache()` (per-request dedup, same
  pattern as `getCachedClient`).
- **Tests / verification:** DONE. `readIdentity` in
  `apps/admin/src/lib/api/identity.ts:94` is now `cache(async () => …)`; the
  layout's `readAdminIdentity()`, every page's `requireAdmin()`, and every
  action's `requireAdminActor()` all flow through it, so a navigation now
  costs one `GET /auth/me` instead of 2–3. The cache is per-request, so no
  staleness across navigations or actions. Verified: `pnpm --filter admin
  type-check` exit 0.

### F-AD-06 — Zero memoization; `ProductForm` (818 lines) re-renders whole form + image manager + specs editor on every keystroke (P1)

- **Files:** `apps/admin/src/components/products/ProductForm.tsx:132-134,269`
  (single-object state, no `memo`/`useMemo`/`useCallback` anywhere in
  `src/` — verified 0 hits), `OrderDetail.tsx`, `ProductTable.tsx`.
- **Problem:** `setForm({...current, [key]: value})` re-renders all sections
  and both child editors; children receive new inline callbacks/props each
  render and are not memoized, so `ProductImageManager` (365 lines) and
  `ProductSpecsEditor` re-render per keystroke. Same shape in every table
  (search input + table in one component).
- **Why it matters:** typing lag on the most-used form in the console;
  image-heavy edit pages are the worst case.
- **Fix:** split `ProductForm` into memoized section components
  (`PricingSection`, `SpecsSection`, `SlugField`), memoize
  `ProductImageManager`/`ProductSpecsEditor` with stable callbacks
  (`useCallback`), and/or split the form state per section. Measure before
  and after; do not memoize blindly.
- **Tests / verification:** DONE (measured subset — the two editors).
  `ProductImageManager` and `ProductSpecsEditor` are now `memo()`-wrapped;
  `ProductForm`'s `set` helper is a `useCallback` (it only closes over the
  stable `setForm`) and the specs editor receives a stable `onSpecsChange`
  instead of an inline arrow. The props were verified stable across text
  keystrokes by construction: `product` is the same page prop, `form.specs`
  keeps its array reference under `setForm`'s spread (only the changed field
  is replaced), and the callbacks are now stable. Measured for real with a
  temporary render-count probe (Playwright, headless Chromium, logged in
  as the dev admin, first product's edit page, 5 characters typed into the
  English name field; probe removed afterwards, diff verified identical
  to the memo patch): BEFORE 2 → 12 renders per editor (+10, i.e. 2 per
  keystroke); AFTER 2 → 2 (+0). Verified: `pnpm --filter admin
  type-check` exit 0; lint exit 0, 29 warnings (unchanged). NOT done:
  splitting `ProductForm`'s single-object state per section or extracting
  memoized section components — the editors were the measured hot spot
  and the form's own re-render per keystroke is the correct behaviour for
  a controlled form; see F-AD-08 for the remaining god-component split.

### F-AD-07 — Same search/filter/pagination/stat-tile skeleton copy-pasted across 7 tables (P2)

- **Files:** `ProductTable.tsx:105-119`,
  `CouponsTable.tsx:110-133,274-296`, `ReviewsTable.tsx:70-93,160-190`,
  `CustomersTable.tsx:82-97,120-134`, `InventoryTable.tsx:96,255-…`,
  `OrdersTable.tsx:82-…`, `QueueFilters.tsx:88-…`;
  `fieldErrorsFrom` ×2 (`product.actions.ts:180`,
  `category-brand.actions.ts:78`), `orNull` ×2 (`product.actions.ts:77`,
  `category-brand.actions.ts:72`).
- **Problem:** 7 copies of `useState(searchInput)` + `useEffect` debounce +
  `URLSearchParams` rebuild + `router.push`; 5 copies of the `statItems`
  tile array; 3 incompatible action-result shapes (`{ok,…}` vs
  `{success,…}`); 2 input conventions (typed object vs raw `FormData`).
- **Why it matters:** a fix to debounce timing, pagination reset, or error
  shape must be made 7× and will drift (it already has — see F-AD-02).
- **Fix:** extract `useDebouncedQueryParam(key, ms)` + a shared `TableShell`
  (stat tiles + filter chips + `Pagination`); move `fieldErrorsFrom`/`orNull`
  to `src/lib/api/action-utils.ts`; standardize all actions on
  `{ok, error?, fieldErrors?}` and typed-object inputs.
- **Tests / verification:** DONE (debounce hook half). New
  `apps/admin/src/hooks/use-debounced-query-param.ts` owns the debounced
  search input, the 350 ms effect, the page-reset, and `updateQueryParam`
  for the other filters; it takes the caller's `startTransition` so the
  search navigation shares the table's pending state (the tables also
  transition pagination/filter changes). Migrated all 5 tables that had
  the pattern — Coupons, Customers, Inventory, ProductTable (`param: 'q'`),
  Reviews — deleting ~107 lines of copies (two used a `useRef` timer,
  three a plain effect cleanup; the hook uses the cleanup form). The
  orders/audit tables use transitions but no debounce, so they are out of
  scope here. Verified: `pnpm --filter admin type-check` exit 0;
  `pnpm --filter admin lint` exit 0, 29 warnings (same count as before
  the change; the remaining warnings in the touched files — unused
  `Filter`/`ChevronDown`/`Mail`/`Eye` icons, unused `isPending` and
  `clearAllFilters` in CouponsTable — are pre-existing, verified against
  HEAD). Runtime check of the debounced search in the running admin is
  still to be done when the admin dev server is up.
- **Remainder, DONE this session:** `orNull` and `fieldErrorsFrom` —
  byte-identical in `product.actions.ts` and `category-brand.actions.ts`
  — now live once in `src/lib/api/action-utils.ts` (a plain module, not
  a `'use server'` file, so the helpers are not stripped from the client
  bundle — see `action-state.ts` for why that matters); both action
  files import them. Action-result shapes are now one shape: the two
  Supabase-direct modules (`coupon.actions.ts`, `review.actions.ts`)
  returned `{ success }` while every API-backed action returns `{ ok }`
  — all their returns are now `{ ok }`, and the six reader sites in
  `CouponsTable`/`ReviewsTable` read `result.ok` (Zod's `parsed.success`
  is untouched). Verified: admin type-check exit 0; lint exit 0, 29
  warnings (unchanged). NOT done: a shared `TableShell` — the five
  stat-tile arrays differ in labels, filters and counts enough that a
  shell would be a config object; the debounce hook already removed the
  copy that actually drifted (F-AD-02). Typed-object inputs: the
  coupon/review actions still take raw `FormData` (their callers build
  it); converting them is a separate, mechanical pass left open — the
  `ok` shape was the drift that mattered.

### F-AD-08 — `CategoriesManager`/`BrandsManager` near-duplicates; `ProductForm`/`OrderDetail`/`CouponsTable`/`ProductTable` are god components (P2)

- **Files:** `CategoriesManager.tsx` (583) / `BrandsManager.tsx` (546);
  `ProductForm.tsx` (818), `OrderDetail.tsx` (752), `CouponsTable.tsx`
  (590), `ProductTable.tsx` (589); dashboard `page.tsx` (454).
- **Problem:** taxonomy managers share form/dialog/table skeleton and differ
  only in fields + tree logic; the four god components each mix data display,
  forms, dialogs, and mutation dispatch. Local subcomponents
  (`FieldLabel`/`FieldError`/`SectionCard` in `ProductForm.tsx:752-818`,
  `PaymentVerificationPanel` in `OrderDetail.tsx:642-752`) are trapped in the
  same file.
- **Why it matters:** changes to the manager/form pattern require editing
  2–4 files; the files are too large to review safely.
- **Fix:** extract a generic `TaxonomyManager<T>` (or at least a shared
  `ManagerShell` + `EntityForm`); extract `PaymentVerificationPanel.tsx`,
  `CouponForm.tsx`, and `ProductForm` sections into their own files.
- **Tests / verification:** DONE (panel half + premise corrections).
  `PaymentVerificationPanel` (212 lines) moved out of `OrderDetail.tsx`
  (847 → 635 lines) into `components/orders/PaymentVerificationPanel.tsx`
  with its own imports; `OrderDetail` keeps only the `AdminDialog`-free
  imports it still uses (`verifyPaymentAction`/`rejectPaymentAction` moved
  with the panel; `OrderActionResult` stays for `dispatch()`).
  Premise corrections, verified by grep: `ProductForm`'s `SectionCard` /
  `FieldLabel` / `FieldError` / `SlugIndicator` / `SlugHint` are already
  module-level (lines 736+), not trapped inner components — nothing to
  hoist there. Verified: admin type-check exit 0; lint exit 0, 29
  warnings (unchanged). Still open: the generic `TaxonomyManager`,
  `CouponForm` extraction, and the `ProductForm` section split — see
  the assessment below.
- **Remainder, DONE this session (taxonomy + coupon form):**
  - A generic `TaxonomyManager<T>` was REJECTED after a real diff: the
    managers share a skeleton but differ in the domain logic that makes
    each file worth reading — categories have tree/parent/depth/sort
    rules and a refuse-to-delete semantic; brands have a website field,
    a logo-absence rule and an un-brand-on-delete semantic, with
    load-bearing doc comments explaining WHY each rule exists. What WAS
    shared, byte-identical in both (three of them in `ProductForm` too):
    `slugify` (now `src/lib/slugify.ts`), `Stat`, `Chip` and
    `fieldClass`+`fieldBase` (now in `components/ui/admin.tsx` — `Stat`
    differed only in class order, no visual difference). Both managers
    import them; 36 lines deleted from each.
  - `CouponForm.tsx` extracted from `CouponsTable` (560 → 423 lines):
    the form owns its draft state; the table keeps the list, filters,
    row actions and the create/update handlers, which now take the form
    object as a parameter. The form is keyed by the edited coupon
    (`key={initial.id ?? 'new'}`) so opening a different coupon remounts
    it with fresh state. Verified: admin type-check exit 0; lint exit 0,
    29 warnings (unchanged — one new unused-`X` warning from the move
    was removed with the import).
  - NOT done: splitting `ProductForm` itself into section files. Its
    sections share one state object and one `set` helper; extracting
    them would prop-drill the whole form state down (the thing the
    F-AD-06 memoization just fixed) — the honest next step is
    per-section state, which changes validation/submit flow and is a
    migration path, not a safe extraction.

### F-AD-09 — Product/category/brand/inventory actions have no local validation; one coercion can create a free product (P2)

- **Files:** `apps/admin/src/actions/product.actions.ts:121-171`
  (`toWriteBody`: `basePrice ?? 0`, `parseInt` dims), `:225-267` (no schema);
  `apps/admin/src/actions/category-brand.actions.ts:105-122` (silent NaN-drop
  on `sortOrder`); `apps/admin/src/actions/inventory.actions.ts:55-90`
  (reason has no min-length, unlike orders' ≥3 rule).
- **Problem:** only coupons/reviews use Zod, and even there
  `parseFloat(...) || 0` pre-coerces garbage to `0` before the schema runs
  (`coupon.actions.ts:29,82`). A cleared base-price input submits `''` →
  `toPiastres` → `null` → `?? 0` → a **0 EGP product** if the API accepts
  `0`; a cleared `sortOrder` silently drops the field instead of erroring.
- **Why it matters:** invalid data reaches the API and depends on its
  validation to be caught; the `?? 0` default is a silent wrong value, not
  an error.
- **Fix:** add Zod schemas in the action files (parse *raw strings* — no
  pre-coercion), with `basePrice` required > 0 and cross-field sale ≤ base;
  share the schema with the component for instant feedback. Minimal safe
  step: reject unparseable/missing `basePrice` instead of defaulting to 0;
  reject NaN `sortOrder`; require inventory reason ≥ 3 chars like orders.
- **Tests / verification:** DONE (minimal step). `product.actions.ts`:
  `toWriteBody` now takes the validated base price as a parameter; new
  `checkedBasePrice` rejects a missing/unparseable/≤ 0 base price with a
  field error before the API call (verified: the API DTO enforces `@Min(1)`
  "basePrice must be greater than zero", so the old `?? 0` could never have
  created a free product — it produced a confusing API 400 instead of a
  field error). `category-brand.actions.ts`: new `checkedSortOrder` — an
  empty sort order is still omitted, but a non-empty non-numeric one now
  fails with a field error instead of being silently dropped.
  `inventory.actions.ts`: the reason now requires ≥ 3 chars, matching the
  order moves. Verified: `pnpm --filter admin type-check` exit 0. Full Zod
  schemas shared with the components remain a follow-up.

### F-AD-10 — Dead exports, stale shapes, small inconsistencies (P3)

- **Files:** `apps/admin/src/lib/api/endpoints.ts:312,573,650,660`
  (`getCustomer`, `destroyMedia`, `inventoryReconciliation`,
  `getShippingRate` — zero callers),
  `apps/admin/src/actions/product.actions.ts:336`
  (`hardDeleteProductAction` — zero callers; `ProductTable` only
  soft-deletes), `apps/admin/src/app/template.tsx:3` (no-op passthrough),
  `apps/admin/src/lib/services.ts:122-145` (`getDashboardStats` legacy
  `{name_en, stock_quantity, reserved_quantity: 0}` mapping —
  `reserved_quantity` hard-coded `0`),
  `apps/admin/src/lib/api/types.ts:321` vs
  `apps/admin/src/lib/audit/log-action.ts:9` (two `AuditLogEntry` types),
  `apps/admin/src/components/products/ProductTable.tsx:102` (unguarded `as
  AdminProductSort` cast — add the `includes()` check the page-level parsers
  already do), `apps/admin/src/lib/supabase.ts:9-10`
  (`process.env[…]!` non-null assertions — throw a clear error if unset).
- **Why it matters:** dead code is the usual place the next bug hides
  (someone will call `hardDeleteProductAction` or `destroyMedia` assuming it
  is wired and tested); the dual `AuditLogEntry` invites importing the wrong
  one.
- **Fix:** delete the four unused endpoint functions +
  `hardDeleteProductAction` + `template.tsx` (or document why each is kept);
  replace the `getDashboardStats` legacy mapping with the API shape
  directly; unify `AuditLogEntry`; replace the two `!` assertions with a
  startup guard.
- **Tests / verification:** DONE. Zero callers verified by grep for all
  five dead exports before deleting them: `getCustomer`,
  `destroyMedia`, `inventoryReconciliation`, `getShippingRate` (all in
  `endpoints.ts`), `hardDeleteProductAction` + its `HardDeleteActionResult`
  (product.actions.ts), and the endpoint it alone called,
  `hardDeleteProduct`. The now-unused `HardDeleteResult` /
  `ReconciliationReport` imports were removed with them; the type
  definitions themselves stay in `lib/api/types.ts` (domain types, not
  misleading exports). `template.tsx` was a pure passthrough
  (`<>{children}</>`) — deleted via `git rm`. `getDashboardStats` no
  longer renames the API's low-stock items into legacy Supabase column
  names; the dashboard page now reads `item.name` / `item.onHand`
  directly (the rendered number is unchanged — `onHand` was already the
  figure shown). The Supabase insert-payload type in `log-action.ts` is
  renamed `AuditLogInsert`, so only one `AuditLogEntry` (the API's read
  shape) exists. `ProductTable`'s sort now uses the same `PRODUCT_SORTS`
  guard the page uses, so an invalid `?sort=` can no longer desync the
  select from the fetched list. Admin `lib/supabase.ts` now throws the
  same explicit "Supabase is not configured" error as the storefront
  instead of the two `!` assertions. Verified: `pnpm --filter admin
  type-check` exit 0; `pnpm --filter admin lint` exit 0, 29 warnings
  (unchanged).

### F-AD-11 — CSP `strict-dynamic` blocks Next.js's own `loading.tsx` chunks in the admin; sign-out menu never opens (P0, PRE-EXISTING — found by the e2e run, not by the auditors)

- **Files:** `packages/config/src/content-security-policy.ts:22`
  (`script-src 'self' 'nonce-…' 'strict-dynamic'`), `apps/admin/src/app/(dashboard)/loading.tsx`,
  `apps/admin/src/app/(dashboard)/orders/loading.tsx`, `apps/admin/src/app/(dashboard)/products/loading.tsx`,
  `apps/admin/src/components/layout/*` (sign-out menu).
- **Problem:** the admin e2e suite fails 20/33 tests, all on one defect:
  during client-side navigation the browser blocks Next.js's
  dynamically-loaded `loading.tsx` chunks —
  `apps_admin_src_app_(dashboard)_orders_loading_tsx_….js` and
  `apps_admin_src_app_(dashboard)_loading_tsx_….js` — because they carry
  no nonce and `'strict-dynamic'` disables host-based allowlisting
  (`'self'` is ignored). The harness fails every affected test on the
  console.error (18 tests). The other 2 (sign-out, `admin-auth.spec.ts:134,186`)
  time out waiting for the sign-out button after clicking the admin name —
  the menu never opens. The storefront e2e passes 101/103 under the SAME
  shared policy, so the mechanism is admin-specific (basePath and/or the
  `(dashboard)` loading boundaries), not the policy text itself.
- **Why it matters:** admin navigations log CSP violations in the
  browser; loading skeletons never render on those routes; and the
  sign-out menu does not open (an operator cannot sign out from the UI
  in the e2e's conditions).
- **Fix:** NOT attempted in this mission. Verified pre-existing: the
  identical CSP error (same chunks, same policy) and the identical
  sign-out timeout reproduce on the base `ae0e27f` in a scratch
  worktree (orders queue spec + sign-out spec, both failing there
  too). Nothing on this branch touches the policy text (F-SH-02
  changed only the import path and a return-type annotation; the
  policy is byte-identical to the base) or the loading files (last
  touched at the handoff commit `bb7c331`). Every fix changes the
  approved CSP — dropping `'strict-dynamic'`, adding the chunks' hashes,
  or changing nonce propagation — so it is an owner decision, recorded
  as **D-14**. The storefront's passing suite proves the shared CSP
  code itself is sound.
- **Tests / verification:** admin e2e on this branch: 13 passed, 20
  failed (all 20 traced to this defect: 18 CSP console-errors + 2
  sign-out timeouts). Baseline worktree at `ae0e27f` (hardlinked
  `node_modules`, removed afterwards): `admin-orders.spec.ts:54`
  fails with the identical CSP error; `admin-auth.spec.ts:134` fails
  with the identical 90s timeout at the same line. Storefront e2e on
  this branch: 101 passed, 2 failed (one flake, one pre-existing
  `/blog` 500 — see the final report).
- **Verification correction (2026-11-28, `MUSE_FRONTEND_VERIFICATION_REPORT.md` §4.2, HEAD `9146965`):**
  the sign-out half of this entry is WRONG, and the "every fix changes
  the CSP" sentence is WRONG. (1) The sign-out menu was never broken:
  the failure snapshot and screenshot show the menu OPEN with "Sign
  Out" on screen; the spec waited 90 s for a `button` where Radix
  renders a `menuitem`, so `getByRole('button')` could never match it.
  No console error, page error or 5xx occurred in either sign-out
  test — no CSP violation happened there at all. Both tests pass with
  the `menuitem` locator (commit `a0420e8`), including the REVOKES
  test, which proves sign-out revokes the refresh token server-side.
  The failure is a TEST bug, pre-existing on the base (menu markup +
  spec unchanged base→branch), not a product defect and not a CSP
  effect. (2) "Every fix changes the approved CSP" is false: deleting
  the three `loading.tsx` files removes the blocked chunks with zero
  policy change, and setting `__webpack_nonce__` is a code change, not
  a policy-text change — D-14 must be re-framed as a choice between
  (a) delete the loading files, (b) `__webpack_nonce__`, (c) change
  the policy. (3) Counts corrected: the suite is 37 tests, not 33
  (the 4 unreachable specs were never reported); final verified
  totals are main 15 passed / 18 failed, unreachable 1 passed /
  3 failed — all 21 failures the CSP loading-chunk violations. The
  CSP half of this entry stands: policy text byte-identical to base,
  same chunks, same errors, reproduced on the branch twice.
- **Blocker A resolution (2026-11-28, branch
  `muse/frontend-final-blockers`): the CSP half is now FIXED with no
  policy-text change and no owner security decision.** The three
  `loading.tsx` files were deleted; the loading UI moved into the
  dashboard layout as a `<Suspense fallback={<LoadingState
  title="Loading the console" />}>` around `{children}` (the fallback
  module already ships in the shell's shared chunk, so no new script is
  ever loaded for it). Investigated and measured first: (B)
  `__webpack_nonce__` is dead — Next 16.2.4 builds and serves with
  Turbopack, whose browser runtime has no nonce hook (zero "nonce" in
  the served runtime chunk; `loadChunkByUrl` sets only `src`, and it
  reuses an already-present `<script>` tag when one exists); (B-hoist)
  statically importing the three boundaries into the shell's client
  graph DID put their tags in the initial HTML, but WITHOUT the nonce,
  and rendering them instead of void-referencing them changed nothing
  (production build DID merge them into the entry chunks with
  `async: false`, but the e2e suite runs in dev, where the preinit
  emission stays nonce-less); (C) changing the policy was evaluated and
  NOT implemented — no approval exists. Admin e2e after the fix: main
  **32 passed / 1 failed**, unreachable **4 passed / 0 failed** (one
  unreachable run timed out once at 3/1 under memory pressure — the
  demo admin was OOM-killed mid-run — and passed 4/4 on re-run). The
  one remaining main failure (`admin-session-renewal.spec.ts:170`,
  dead refresh cookie not cleared after a failed renewal) is
  PRE-EXISTING: a full baseline re-run (15/18) shows the same body
  error (`toBeFalsy`, `"not.a.valid.token"`) as its primary failure,
  and the Playwright trace shows the browser reaching `/login` without
  ever requesting `/session/renew` — a separate session-renewal defect,
  not a CSP effect and not a regression from this change. Adjacent
  pre-existing finding (not fixed here): the proxy never runs for the
  basePath root — `GET /admin` returns 200 with NO
  `Content-Security-Policy` header and no guard redirect, while every
  other dashboard route carries the header (dev log shows no
  `proxy.ts` segment for `GET /`). Regression net: new
  `dashboard-loading-fallback.spec.tsx` (no `loading.tsx` under
  `apps/admin/src/app`; the fallback renders its skeleton).
- **Correction — `:170` (2026-11-28, final phase, `050b5f1`): the
  "PRE-EXISTING defect" reading above is WRONG, and so is the trace
  reading it rests on.** The failure was a **test race**, not a product
  defect: the spec read the cookie jar immediately after `goto`, before
  the client-side redirect chain had reached the renewal route that
  deletes the cookie (the dashboard shell streams first through the
  `Suspense` boundary from Blocker A). The trace claim — "reaching
  `/login` without ever requesting `/session/renew`" — misread the
  client-side navigation: the renew request goes out as a client fetch,
  not a document navigation. Proof: (1) a direct request to the renewal
  route with the broken cookies returns 303 to `/admin/login` with
  proper `Max-Age=0` deletions for both session cookies (measured by
  curl); (2) the fixed test — which only adds a wait for the login URL
  before the unchanged cookie assertion — **passes**, which is possible
  only if the browser did reach the renewal route (nothing else deletes
  the cookie). The clearing code path is byte-identical to the base.
  Admin E2E main after the fix: **33 passed / 0 failed**. Full
  investigation: `MUSE_FRONTEND_FINAL_VERIFICATION.md` §3. The proxy
  gap in the paragraph above was re-measured in the final phase (dev and
  production builds) and is now the open item in
  `MUSE_FRONTEND_SECURITY_DECISIONS.md`.

## Shared-layers findings (auditor report `/tmp/fe-audit/shared.md`, 2026-11-27)

Scope: `packages/ui/src` (25 files / 1,426 lines), `packages/types/src`
(1,973 lines), `packages/config/src` (257 lines), cross-cutting
`apps/storefront/src` + `apps/admin/src`. Counts: **P0 ×2, P1 ×5, P2 ×4,
P3 ×3 = 14 findings**.

### F-SH-01 — Shared types package holds the dead legacy model; the live API contract is hand-copied twice (P0)

- **Files:** `packages/types/src/enums.ts:1-7` (`OrderStatus:
  pending_payment|paid|processing`), `packages/types/src/domain.ts`
  (snake_case Supabase rows), `apps/storefront/src/lib/api/types.ts:335`,
  `apps/admin/src/lib/api/types.ts:68` (both `PLACED|CONFIRMED|…`),
  `packages/ui/src/status-badge.tsx:3` (map keyed to dead strings).
- **Problem:** the package named "shared types" exports a vocabulary the API
  no longer speaks, while the real contract is transcribed by hand in two
  places that already disagree (`PaginationMeta.hasPrev` vs `hasPrevious`;
  `AuthUser.emailVerified` vs `emailVerifiedAt`).
- **Why it matters:** a developer importing `OrderStatus` from `@nest/types`
  gets the wrong union and the code compiles; the shared badge silently
  renders real statuses with its muted fallback. Drift between the two
  transcriptions is undetectable.
- **Fix:** move the API wire types (`OrderStatus`, `Money`,
  `Envelope/PagedEnvelope/PaginationMeta`, `AuthUser`, `SessionTokens`) into
  `packages/types` (or generate them from `docs/api/openapi.v1.json`), delete
  the legacy `enums.ts` values or rename them `Legacy*`, and delete one of
  the two `lib/api/types.ts` copies. Minimal safe step in this mission:
  reconcile the concrete disagreements against the served OpenAPI document
  and mark the legacy exports deprecated.
- **Tests / verification:** DONE (minimal safe step). Reconciled against
  the served OpenAPI document (`docs/api/openapi.v1.json`) AND the live
  API: `PaginationMetaDto` sends `hasPrev` (live `GET /products` meta
  confirms) — the storefront was right, the admin's `hasPrevious` was
  wrong; `AuthUserDto`/`AdminCustomerDto` send `emailVerified: boolean`
  — the admin's `emailVerifiedAt: string | null` was wrong in all three
  declarations (`PaginationMeta`, `AuthUser`, `AdminCustomerSummary`),
  and `emailVerifiedAt` is a DB-internal field the wire never carries.
  All three admin declarations fixed; the fields were declared but never
  read, so no call-site changes were needed. The shared `StatusBadge`
  map was also missing three live order statuses — `placed`,
  `confirmed`, `delivery_failed` rendered with the muted fallback;
  added (placed → warning, confirmed → primary, delivery_failed →
  destructive). The admin's badge wraps the shared one, so one fix
  covers both. The legacy `OrderStatus` / `PaymentStatus` /
  `FulfillmentStatus` consts + type aliases in `packages/types/src/enums.ts`
  are now marked `@deprecated` with pointers to the live unions
  (`ModerationStatus` is live and untouched). NOT done: moving the wire
  types into `packages/types` or generating them from OpenAPI, and
  deleting one `lib/api/types.ts` copy — that is a cross-app migration
  (the two copies have already diverged in more than these fields, and
  unifying them means choosing one home for the storefront's and the
  admin's different slices). Verified: type-check exit 0 for
  `@nest/types`, `@nest/ui`, storefront, admin.

### F-SH-02 — Shared CSP is unreachable through the package; both proxies bypass the boundary with a relative path (P0)

- **Files:** `packages/config/package.json` (`exports` has `./tailwind`,
  `./env`, `./constants` — no CSP entry),
  `apps/storefront/src/proxy.ts:4`, `apps/admin/src/proxy.ts:5` (`from
  '../../../packages/config/src/content-security-policy'`).
- **Problem:** the only shared security header in the repo is imported by a
  `../../../` path into `packages/*/src`, bypassing the package contract;
  moving either file breaks both proxies, and `proxy.ts` runs on every
  request.
- **Why it matters:** CSP is security-critical; an import that silently
  breaks on a move/rename fails closed only if someone notices.
- **Fix:** add `"./csp": "./src/content-security-policy.ts"` to
  `packages/config/package.json` `exports` and change both `proxy.ts`
  imports to `@nest/config/csp`.
- **Tests / verification:** DONE (commit `f-sh-02`, see below). Added the
  `./csp` export; `apps/storefront/src/proxy.ts:4` and
  `apps/admin/src/proxy.ts:5` now import `{ cspRequest }` from
  `@nest/config/csp` — no more `../../../packages/config/src/…` bypass.
  Verified: `pnpm --filter storefront type-check` exit 0 and `pnpm --filter
  admin type-check` exit 0 after the change. No runtime behaviour change
  (same module, same export); the CSP itself is untouched.

### F-SH-03 — Duplicate `BlogPost`/`BlogFilters` interfaces merge silently in `packages/types` (P1)

- **Files:** `packages/types/src/domain.ts:249` vs `:297` (`BlogPost`), `:270`
  vs `:313` (`BlogFilters`); second `BlogPost` drops `title_ar, content_ar,
  deleted_at, updated_at`.
- **Problem:** two declarations of the same interface in one file merge
  instead of erroring, so the file contradicts itself with no diagnostic.
  Compounded by `packages/types` having no `tsconfig.json` and no standalone
  type-check.
- **Why it matters:** a consumer reading the second declaration believes
  those fields don't exist; the merged type has them. Any future edit to one
  copy silently changes the merged type.
- **Fix:** delete the second `BlogPost`/`BlogFilters` block (`:293-317`), add
  a `tsconfig.json` extending the base to `packages/types` (and
  `packages/config`), and add a `type-check` script.
- **Tests / verification:** DONE. Deleted the second `BlogPost`/`BlogFilters`
  declarations — the merged type equalled the first (wider) declaration
  exactly, so no consumer's type changed. Added `tsconfig.json` (extends
  `../../tsconfig.base.json`, `noEmit`) + `"type-check": "tsc --noEmit"` to
  both `packages/types` and `packages/config`. New gates pass:
  `pnpm --filter @nest/types type-check` exit 0 and
  `pnpm --filter @nest/config type-check` exit 0. The config gate surfaced
  one real error (TS2742: `cspRequest`'s inferred return type was not
  portable for declaration emit); fixed with an explicit
  `{ forwarded: Headers; policy: string }` return annotation. Both packages
  are now type-checked standalone for the first time.

### F-SH-04 — Two disagreeing `couponSchema`s (shared zod unused; admin re-declares with weaker rules) (P1)

- **Files:** `packages/types/src/schemas.ts:80` (`code min(3).toUpperCase(),
  value positive(), starts_at/expires_at datetime()`) vs
  `apps/admin/src/actions/coupon.actions.ts:10` (`code min(1), value min(0),
  dates plain string`); `review.actions.ts:10` (`status:
  enum(['pending','approved','rejected'])` — legacy lowercase) vs `enums.ts`
  `ModerationStatus`.
- **Problem:** the shared validators have zero importers; the admin's local
  copies accept values the shared ones reject (empty-ish codes, zero-value
  coupons, non-datetime strings).
- **Why it matters:** validation is a correctness boundary — two sources of
  truth that disagree means the API, the admin, and the shared package each
  enforce a different coupon.
- **Fix:** check the API's coupon DTO (read-only) to establish which rules
  are true, then import `couponSchema` from `@nest/types` in
  `coupon.actions.ts` (adjusting the `FormData` coercion to match) and delete
  the local schema; same for the review status (use `ModerationStatus`).
- **Tests / verification:** DONE, with the direction reversed for coupons.
  There IS no API coupon DTO — coupons are Phase 8, no API model exists —
  so the Supabase `coupons` table is the only truth, and its columns carry
  no constraints beyond nullability (`value: number`, `code: string`).
  The shared schema (`code min(3)`, `value positive()`, `datetime()`
  dates) would have REJECTED coupons the table accepts, while the admin's
  local schema matches the table — so importing the shared one would have
  been the wrong fix. Verified zero importers of the shared
  `couponSchema`/`CouponInput` and deleted them from
  `packages/types/src/schemas.ts` (with a comment pointing at F-AD-01 /
  Phase 8); the admin's local schema is now the single validator. The
  review-status half went the other way: the shared `ModerationStatus`
  values ARE the lowercase strings the admin's local enum used, so
  `review.actions.ts` now derives its zod enum from
  `ModerationStatus.PENDING/APPROVED/REJECTED` instead of re-declaring
  the literals. Verified: `pnpm --filter @nest/types type-check` exit 0,
  admin type-check exit 0, storefront type-check exit 0.

### F-SH-05 — Price formatting disagrees between shared card and product page (rounding bug) + no shared money helper (P1)

- **Files:** `packages/ui/src/product-card.tsx:27` (`Math.round(price)
  .toLocaleString()`), `apps/storefront/src/app/products/[slug]/page.tsx:81-82`
  (2dp `en-EG`, with a comment at `:54-63` documenting the card's
  149.99→150 bug), `apps/admin/src/components/products/ProductTable.tsx:73`
  (`money(minor)`), `apps/storefront/src/lib/api/view-model.ts:163-164`
  (`amount/100`).
- **Problem:** the same product shows different prices in the grid vs its own
  page; minor/major conversion is re-implemented at 4+ boundaries despite the
  `Money` contract saying "the client never does money arithmetic".
- **Why it matters:** money displayed wrong is a trust/compliance bug, not a
  cosmetic one; the codebase already paid for the ×100 variant of this bug
  twice (comments in `customers/page.tsx:51,70`,
  `CustomersTable.tsx:27,58`).
- **Fix:** one `formatMoney(money: Money)` (+ `toMajor(minor)`) in `@nest/ui`
  or `@nest/types`; make `ProductCard` use it and delete its local
  `formatPrice`.
- **Tests / verification:** DONE. New `packages/types/src/money.ts`
  (exported from the `@nest/types` barrel — domain-owned, so every layer
  can import it without inversion): `formatMoneyMajor` / `formatMoneyMinor`
  (fractions only when there are any; `en-EG`), `toMajor`, `toMinor`
  (rounds, not truncates). Consumers switched: `packages/ui`
  `ProductCard` (its `Math.round` bug is gone — 149.99 no longer shows as
  150), the storefront product page, the admin `ProductTable` `money()`
  (now "280 EGP" instead of "280.00 EGP", matching the storefront rule),
  `view-model.ts` (`toMajor`), admin `product.actions.ts` `toPiastres` and
  `shipping-rates.actions.ts` (both now use `toMinor`). Verified: typechecks
  exit 0 for `@nest/types`, `@nest/ui`, storefront, admin. Runtime against
  the live demo: screwdriver page renders `380` (not `380.00`); the
  1.50 EGP capacitor renders `1.50` (the old card showed `2`).
  Full-Jest follow-up (2026-11-27, after the first full run on this
  branch): the repo-wide money guard
  (`apps/api/test/infrastructure/money-formatting.spec.ts`) failed on
  this change — its allowlist still covered the old ProductTable
  `money()` closing line (`})} EGP\``) and the PDP's three
  `formatPrice` renderings, which F-SF-09 removed. The guard is
  checked in both directions, so the fix is the guard's own workflow:
  the ProductTable allowance now covers the new line
  (`` `${formatMoneyMinor(minor)} EGP` ``) with an updated reason,
  and the three stale PDP allowances are deleted with their lines.
  The guard passes 4/4 after the update; the full suite was re-run
  clean after it (see the final report).

### F-SH-06 — ~35 of ~65 `ui` exports are dead; the barrel ships an unused shadcn starter (P1)

- **Files:** `packages/ui/src/index.ts:1-23`; never imported: `Breadcrumb*`,
  `Tabs*`, `Table*`, `Separator`, `Label`, `Textarea`, `Select`,
  `ProductGrid`, `SectionHeader`, `buttonVariants`, `badgeVariants`,
  `DialogHeader/Footer`, most `DropdownMenu*` parts, `ToastContext`.
- **Problem:** the kit is a copied starter, ~30% adopted. Every consumer
  resolves the whole barrel, both `globals.css` must carry the `@source`
  workaround, and dead components still need to be kept compiling.
- **Why it matters:** maintenance surface, confusion about which components
  are canonical (developers write native `<button>`/`<input>` instead — 56/91
  native buttons vs 5 `Button` imports per app), and the dead `Table`/`Tabs`
  invite re-implementation.
- **Fix:** delete the never-imported modules (or move them to a clearly-marked
  `ui/experimental` folder) and remove them from `index.ts`; keep the 10
  actually-used components. Verify zero importers first; re-run typecheck +
  builds after.
- **Tests / verification:** DONE (module-deletion half). Word-boundary
  grep over `apps/` + `packages/ui/src` for every exported name
  (`Breadcrumb*`, `Tabs*`, `Table*`, `Separator`, `Label`, `Textarea`,
  `Select`, `SectionHeader`, `ProductGrid`) found zero real importers —
  the hits were `{/* Table */}` comments, `aria-label="Breadcrumb"`,
  Radix's `DropdownMenuPrimitive.Separator/Label`, UI strings like
  "Select Category", and the ADMIN-LOCAL `SectionHeader`
  (`@/components/ui/admin`, a different component — see F-SH-12).
  Deleted the 9 modules (`git rm`) and their 9 barrel lines; the barrel
  now exports 14 modules. Verified: `pnpm --filter @nest/ui exec tsc
  --noEmit` exit 0, storefront type-check exit 0, admin type-check exit
  0. Remaining dead exports inside the KEPT modules (`buttonVariants`,
  `badgeVariants`, `DialogHeader/Footer`, most `DropdownMenu*` parts,
  `ToastContext`) were not deleted — they are exported names of live
  modules, and removing them is a separate, smaller pass.

### F-SH-07 — Apps don't extend `tsconfig.base.json`; `packages/types`/`config` have no tsconfig at all (P1)

- **Files:** `tsconfig.base.json` (`noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`), `apps/storefront/tsconfig.json`,
  `apps/admin/tsconfig.json` (stock Next template, no `extends`),
  `packages/types/`, `packages/config/` (no `tsconfig.json`).
- **Problem:** the apps are less strict than the shared package; indexed
  access and optional-property exactness are unchecked exactly where
  hand-transcribed API types live; the shared packages are never type-checked
  standalone (which is how F-SH-03 survived).
- **Why it matters:** `noUncheckedIndexedAccess` would have caught
  `statusStyles[normalized]`-style `undefined` paths and `Record<string, …>`
  lookups in the badge/order-stats code; as-is, `undefined` flows into class
  strings silently.
- **Fix:** add `"extends": "../../tsconfig.base.json"` (with Next overrides)
  to both app tsconfigs, and add minimal tsconfigs + `type-check` scripts to
  `packages/types` and `packages/config`. Count the errors the stricter
  settings surface first; fix them if few, otherwise document the migration.
- **Tests / verification:** DONE — both apps now extend the base and all
  51 errors the stricter flags surfaced were fixed, none suppressed.
  Counted first: storefront 33, admin 18. The two app tsconfigs gained
  `"extends": "../../tsconfig.base.json"` plus explicit
  `noUncheckedIndexedAccess` / `exactOptionalPropertyTypes` and overrides
  for the base's package settings (`declaration`/`sourceMap`/
  `declarationMap: false`; the apps keep their own Next `target`/`lib`/
  `module`/`moduleResolution`). Fixes, by pattern:
  - `exactOptionalPropertyTypes` (TS2375, ~30): optional props that
    callers already pass `| undefined` to were widened honestly —
    `AuthField.error`, `Field.error` + `GovernorateField.error`,
    `AddressBook`/`AddressCard`/`AddressForm` `redirectTo` (and
    `isFirstAddress`/`onCancel`), `LoginForm.redirectTo`,
    `CategoryPills.activeCategory`, admin `FormField.error`,
    `ProductFormInput.expectedUpdatedAt`, `OrderDetail.viewerEmail`,
    shared `BlogFilters` (all three) and `BlogPost.author`.
  - `RequestInit.body` (TS2769, both clients): `body: undefined` is
    rejected by the exact-optional `RequestInit` — now spread
    conditionally (`...(body === undefined ? {} : { body: … })`), same
    request either way.
  - `noUncheckedIndexedAccess` (TS2322/TS2532/TS18048): the e2e cart
    spec now guards that two purchasable products exist before
    assigning them; `AdminHeader` tests `segments[0]` itself instead
    of `segments.length` (same condition); `OrdersTable` treats an
    absent count (`undefined`) like `null` — an em dash, not 0.
  - Real narrowing instead of a cast: the listing page's sort had an
    `as ProductQuery['sort']` that let `undefined` through (a hand-edited
    `?sort=` fell back to `'newest'` at runtime while the type claimed a
    valid sort) — replaced by an `isApiSort` type guard.
  - Conditional spreads in the legacy Supabase layer (surfaced because
    the storefront's program includes it): `storage.provider.ts`
    `contentType`, `order.service.ts` `variant_id`/`coupon_id`/`notes`
    — absent keys instead of explicit `undefined`/`null`.
  - `CategoryGrid` passes `priority={priority ?? false}` (the default
    is false, so the render is unchanged).
  - `Sidebar.onNavigate` defaults to a no-op (next/link's `onClick`
    does not accept `undefined`; a no-op behaves like no handler).
  Verified: `pnpm --filter storefront type-check` exit 0,
  `pnpm --filter admin type-check` exit 0, `@nest/types` exit 0,
  `@nest/ui` exit 0, `@nest/config` exit 0; storefront lint 14 warnings
  and admin lint 29 warnings (both unchanged, 0 errors).

### F-SH-08 — Theme tokens defined twice (850 + 1,234 lines of `globals.css`), preset dead, values drifted (P2)

- **Files:** `packages/config/src/tailwind.preset.ts` (v3, imported nowhere,
  stale `#1d4ed8`/Inter), `apps/storefront/src/app/globals.css`,
  `apps/admin/src/app/globals.css` (primary `#cf3549` vs `#c43047`, success
  `#16a34a` vs `#166534`, warning `#b45309` vs `#92400e`,
  `--color-foreground-muted` swapped between apps, heading font Albert Sans
  vs Urbanist).
- **Problem:** no single source of truth for tokens; drift is only caught by
  reading two 1,000-line files side by side; the v3 preset is dead weight
  that misleads.
- **Why it matters:** brand inconsistency across the two apps and every token
  change must be made twice, with contrast re-measured twice.
- **Fix:** delete `tailwind.preset.ts` (or rewrite it as the v4 `@theme`
  source), and extract the shared `@theme inline` block into one CSS file
  imported by both `globals.css`, leaving only per-app overrides. The
  deletion is safe now; the token unification needs an owner-confirmed
  decision on which drifted values are deliberate (contrast) vs accidental.
- **Tests / verification:** DONE (preset half). Verified zero importers of
  `nestPreset`/`tailwind.preset.ts` in the repo (the only reference was its
  own `"./tailwind"` export in `packages/config/package.json`, removed with
  it). Deleted `packages/config/src/tailwind.preset.ts` (`git rm`) and the
  export entry. Verified: `pnpm --filter @nest/config type-check`,
  storefront and admin type-checks all exit 0. The `tailwindcss` v3
  devDependency in `packages/config/package.json` is now unused too, but
  removing it needs a lockfile refresh (`pnpm install`) — folded into
  F-SH-11. Token unification (the 850 + 1,234 lines of `globals.css`)
  remains deferred to the owner.

### F-SH-09 — Dark mode exists only in the storefront, is incomplete, and the shared kit isn't dark-safe (P2)

- **Files:** `apps/storefront/src/app/globals.css:155` (`.dark`, primary →
  cyan `#00d4ff`), `apps/storefront/src/stores/ui-store.ts:24,69` (class
  toggle + `localStorage` read at import),
  `apps/storefront/src/components/ThemeToggle.tsx:7`,
  `packages/ui/src/toast.tsx:75-76` (hard-coded white/`#1a1a2e`),
  `apps/admin/src/app/globals.css` (`color-scheme: light`, no `.dark`).
- **Problem:** dark mode flips the brand colour to cyan (a second brand,
  undocumented as a decision), flashes light on load for dark users, and the
  shared `Toast` (and hard-coded `#EABE12` stars in
  `product-card.tsx:46`) ignore it; the admin has no dark mode at all.
- **Why it matters:** half the product (admin) can't be used in dark mode,
  and the half that can is inconsistent — toasts render light-on-dark, the
  primary colour changes hue.
- **Fix:** decide dark-primary (keep crimson, don't switch to cyan) in one
  place, move the theme init into a blocking inline script in `layout.tsx`
  (no flash), and replace the toast's inline style with theme tokens; then
  add the same `.dark` block to the admin (or explicitly record "admin is
  light-only"). The dark-primary choice is an owner decision; the toast-token
  fix and the no-flash init (see F-SF-11) are safe now.
- **Tests / verification:** DONE (engineering half). The toast-token fix
  and the no-flash init both landed under F-SF-11 / F-SH-13 (commit
  ed86f27): the toast uses `bg-background text-foreground` theme tokens
  instead of hard-coded white/`#1a1a2e`, and the root layout renders a
  blocking inline script that applies the saved/system theme before
  first paint. What remains is genuinely the owner's call, recorded as
  deferred decision **D-13**: (1) dark primary — keep crimson (one brand
  colour) or keep the cyan switch (a deliberate second accent, needs
  documenting); (2) admin dark mode, or an explicit "admin is
  light-only". The `#EABE12` hard-coded stars in `product-card.tsx:46`
  are untouched — they are a fixed gold star colour, not a theme token,
  and read fine on both themes.

### F-SH-10 — Admin's Supabase escape hatches: 20 `any`s, all `(supabase as any)` (P2)

- **Files:** `apps/admin/src/app/(dashboard)/reviews/page.tsx:53,76,80,85,90,95`,
  `coupons/page.tsx:53,90,94,99,104,107`,
  `actions/coupon.actions.ts:45,98,129,159`,
  `actions/review.actions.ts:31,62`,
  `components/reviews/ReviewsTable.tsx:131`,
  `lib/audit/log-action.ts:85`.
- **Problem:** the admin talks to Supabase directly from pages/actions
  (bypassing the API layer every other admin action uses) and casts the
  client to `any` because the generated `Database` type doesn't cover the
  queried tables/columns.
- **Why it matters:** untyped queries are invisible to `tsc` — a renamed
  column or table fails at runtime, in the admin console, with no compile
  error. The storefront has 0 type-position `any`s; the admin has all 20.
- **Fix:** regenerate `packages/types/src/database.ts` from the live Supabase
  schema (or type the two queries' results explicitly), then remove the casts
  one file at a time; longer-term, route coupon/review reads through the API
  like the other admin screens (Phase 8, see F-AD-01).
- **Tests / verification:** DONE — and the regeneration was NOT needed.
  The generated `database.ts` already covers `coupons`, `reviews` and
  `admin_audit_logs` fully; the casts were leftover cruft, and removing
  them surfaced 5 real errors tsc had been blind to:
  1. `coupon.actions.ts` insert/update spread zod-parsed optionals as
     explicit `undefined`, which the generated `Insert`/`Update` types
     reject under `exactOptionalPropertyTypes` — fixed with conditional
     spreads that omit absent optionals (same pattern as F-SH-07).
  2. The legacy `Review` type in `packages/types/src/domain.ts` claimed
     non-null `is_verified_purchase` / `helpful_count` / `created_at`
     and an enum `moderation_status`, while the DB Row has all four
     nullable (and `moderation_status` is untyped text) — widened to
     match the Row. Writes are still validated against the
     `ModerationStatus` enum in `review.actions.ts`.
  3. `ReviewsTable` called `formatRelativeTime(review.created_at)` with
     a now-honestly-nullable date (`new Date(null)` is epoch 1970 —
     garbage output) — now renders an em dash for a missing date.
  4. `log-action.ts` inserted a `user_agent` key the
     `admin_audit_logs` table does not have, and passed `changes:
     unknown` where the column wants `Json` — the key is dropped (no
     caller ever passed it; the insert never runs today — the UUID
     guard returns early for Mongo admins) and `changes` goes through
     a JSON round-trip at the single insert site, which drops
     `undefined` keys and keeps only real JSON data.
  5. One last `: any` in the coupons page's `reduce` — the query result
     is typed now, so the annotation is gone.
  Result: **zero `as any` / `: any` in `apps/admin/src`** (the storefront
  already had 0). Verified: `pnpm --filter admin type-check` exit 0;
  `pnpm --filter @nest/types type-check` exit 0; `pnpm --filter admin
  lint` exit 0, **10 warnings** (baseline 32 → 29 after F-AD-02…F-AD-10 →
  10 now; the remaining 10 are pre-existing unused imports/vars). The
  Phase 8 migration (route these screens through the API) is still the
  long-term fix — see F-AD-01.

### F-SH-11 — `@supabase/ssr` version split + unused deps (`zod` in storefront, `supabase-js` everywhere, `@nest/*` in admin) (P2)

- **Files:** `apps/storefront/package.json` (`@supabase/ssr ^0.5.1`, `zod
  ^3.23.0`), `apps/admin/package.json` (`@supabase/ssr ^0.7.0`, `zod
  ^3.23.8`), root `package.json` (`@supabase/supabase-js ^2.105.1` vs apps'
  `^2.45.4`).
- **Problem:** the session/cookie library differs by two minors between the
  two apps that share a session model; `zod` (storefront, 0 imports),
  `@supabase/supabase-js` (both apps, 0 direct imports), `@nest/config /
  services / providers` (admin `src/`, 0 imports) are declared but unused;
  admin lacks `server-only` while the storefront enforces it
  (`lib/api/client.ts:1`).
- **Why it matters:** version drift on auth/session code is a correctness
  risk; unused deps are confusion + install weight; the missing `server-only`
  in admin means its server-only boundary is convention, not enforced.
- **Fix:** align `@supabase/ssr` (and `zod`) to one version in both apps,
  remove `zod` from the storefront and the unused `@nest/*` declarations
  from admin, add `server-only` to admin and `import 'server-only'` to its
  `lib/api/client.ts`. Package changes need a lockfile refresh (`pnpm
  install`); verify the registry is reachable from the sandbox first — if
  not, record the exact edits for the owner to apply.
- **Tests / verification:** DONE, with one environment caveat (below).
  Verified each claim first: `zod` has 0 imports in the storefront;
  `@supabase/supabase-js` has 0 direct imports in either app; the admin
  imports nothing from `@nest/services` / `@nest/providers` (its
  `services.ts` only mentions them in a comment explaining they are NOT
  used) — but `@nest/config` IS used by the admin (`proxy.ts` imports
  `@nest/config/csp`, F-SH-02), so it stays, and the storefront DOES use
  services/providers (`lib/services.ts`, the legacy Supabase layer), so
  they stay there too. Corrections to the finding: the admin's
  `lib/api/client.ts` ALREADY has `import 'server-only'` — it was
  resolving via hoisting; the package.json addition makes it a real
  declared dependency. Changes: storefront `@supabase/ssr` ^0.5.1 →
  ^0.7.0 (the admin's version; the `createServerClient` call shape is
  identical in both apps), removed `zod` + `@supabase/supabase-js`
  from the storefront; admin removed `@nest/services`,
  `@nest/providers`, `@supabase/supabase-js`, added `server-only`
  ^0.0.1, and its `next.config.ts` transpilePackages drops services/
  providers; root `package.json` dropped its unused
  `@supabase/supabase-js` ^2.105.1 (no root code imports it); the
  `tailwindcss` v3 devDependency left over from F-SH-08 is removed
  from `packages/config/package.json`. Registry IS reachable (`pnpm
  view` works), but **`pnpm install` cannot complete in this sandbox:
  every pnpm write fails on `chown` (EPERM outside a user namespace,
  EINVAL inside `unshare -r` — the sandbox blocks the syscall).** The
  lockfile was therefore hand-edited (importer sections only, 6
  insertions / 26 deletions) and verified without pnpm: YAML parses;
  a script comparing all 10 importers against their manifests finds
  no mismatch except `packages/ui`'s auto-installed Radix peer deps
  (`react`/`react-dom`, pre-existing `autoInstallPeers` behaviour,
  not an edit); every version string the importers reference exists
  in `packages:`/`snapshots:` (the new `0.7.0` and `server-only`
  resolutions were already in the tree — the admin and storefront
  respectively already use them). Orphaned `packages:`/`snapshots:`
  entries (`@supabase/ssr@0.5.2` etc.) are left in place; a real
  `pnpm install` prunes them. **Caveat: the sandbox's `node_modules`
  is still the pre-change tree — the owner's first `pnpm install` on
  his machine is the real confirmation that the new lockfile
  installs cleanly; if it fails, the package.json edits are the
  small, revertible part.** Verified with the current tree:
  storefront + admin type-check exit 0; storefront lint 14 warnings,
  admin lint 10 warnings (both unchanged); `@nest/config` type-check
  exit 0.

### F-SH-12 — `SectionHeader` name collision + heading-level chaos (`<h1>` in a section component, `<h3>` in `CardTitle`) (P3)

- **Files:** `packages/ui/src/section-header.tsx:24` (`<h1>`),
  `packages/ui/src/card.tsx:38` (`<h3>`),
  `apps/admin/src/components/ui/admin.tsx:29` (second `SectionHeader`,
  `<h2>`, no `className`),
  `packages/ui/src/product-card.tsx:11` (`titleAs` — the only component
  that lets the caller choose).
- **Problem:** two different components share a name; heading levels are
  hard-coded per component, so a page can easily have multiple `<h1>`s or
  skipped levels (the `ProductCard` comment documents the axe violation this
  causes).
- **Why it matters:** accessibility (screen-reader outline) and silent
  wrong-import bugs.
- **Fix:** delete the admin-local `SectionHeader` and use the shared one
  (adding a `level?`/`as?` prop like `ProductCard.titleAs`); change the
  shared one to render `<h2>` by default with an `as` prop, and give
  `CardTitle` the same prop.
- **Tests / verification:** DONE, with the direction reversed. The shared
  `SectionHeader` was deleted under F-SH-06 (zero importers — the admin
  never used it), so the admin-local one is now the only `SectionHeader`
  and the name collision is gone with it. Its heading level was the real
  remaining issue: it hard-coded `<h2>`, but `ChartContainer` renders it
  inside an `AdminCard`, where the level should be `<h3>` (the page's
  `<h1>` → section `<h2>` → card `<h3>` chain, matching `CardTitle`'s
  `<h3>`). Added a `level?: 2 | 3` prop (default 2); `ChartContainer`
  now passes `level={3}`. The dashboard page's four section uses keep
  the default `<h2>`. Verified: `pnpm --filter admin type-check` exit
  0; `pnpm --filter admin lint` exit 0, 29 warnings (unchanged).

### F-SH-13 — `useToast` exists twice with different failure semantics; `Toast` has no `warning` (P3)

- **Files:** `packages/ui/src/use-toast.ts:6` (always throws outside
  provider) vs `packages/ui/src/toast.tsx:111` (returns dummy no-op on
  server, throws on client); `toast.tsx:7` (`type:
  "success"|"error"|"info"`, no `"warning"`), `:56-60` (`setTimeout` with
  no cleanup).
- **Problem:** two hooks, one name, different contracts; the barrel exports
  only one, so importing the other file directly gives different behaviour
  in SSR. The missing `warning` variant means callers fake it with `info`.
- **Why it matters:** a developer who finds `use-toast.ts` first gets a hook
  that crashes during SSR where the barrel one would not.
- **Fix:** delete `use-toast.ts` (already done under F-TS-01), keep the
  `toast.tsx` version, add `"warning"` to the union (with icon + colour
  maps), and clear the dismiss timer on unmount.
- **Tests / verification:** DONE. `use-toast.ts` was already deleted under
  F-TS-01. `Toast["type"]` now includes `"warning"` (`AlertTriangle`,
  `text-warning`, `border-l-warning`, default title "Warning"); the
  auto-dismiss timers are tracked in a ref and cleared in a `useEffect`
  cleanup on unmount. Also fixed the F-SH-09 dark-mode half of this file:
  the hard-coded inline `backgroundColor: 'white'` / `color: '#1a1a2e'`
  is gone — the toast now uses `bg-background text-foreground` theme-token
  classes (both apps define them, including the storefront `.dark` block),
  so it no longer renders light-on-dark. Verified: `pnpm --filter @nest/ui
  exec tsc --noEmit` exit 0.

### F-SH-14 — Type-only layer inversion: `lib/api/viewer.ts` imports a type from a client provider (P3)

- **Files:** `apps/storefront/src/lib/api/viewer.ts:9` (`import type {
  Viewer } from '@/components/providers/SiteProviders'`),
  `apps/storefront/src/components/providers/SiteProviders.tsx:23` (`export
  interface Viewer`).
- **Problem:** a server-only `lib/api` module depends on a
  components/providers module for a type (erased at compile, so no runtime
  cycle — verified: no runtime cycles in the 229-file graph — but the
  layering is backwards).
- **Why it matters:** the next person to add a runtime import along the same
  path creates a real `lib → components → lib` cycle; the `Viewer` type is
  also undiscoverable (it's not in `lib/api/types.ts` next to `AuthUser`).
- **Fix:** move `Viewer` into `apps/storefront/src/lib/api/types.ts` and
  import it from there in both files.
- **Tests / verification:** DONE. `Viewer` now lives in
  `apps/storefront/src/lib/api/types.ts:71` (next to `AuthUser`), using the
  shared `Role` union instead of re-declaring
  `'CUSTOMER'|'ADMIN'|'SUPER_ADMIN'` inline; `viewer.ts` and
  `SiteProviders.tsx` both import it as a type from there, and no `lib/`
  file imports from a components module anymore. Verified: `pnpm --filter
  storefront type-check` exit 0; grep confirms a single `Viewer`
  declaration.

---

## Verification appendix (2026-11-28, HEAD `9146965`)

Independent verification of the audit above — full record in
`MUSE_FRONTEND_VERIFICATION_REPORT.md`. Two read-only review subagents
(storefront, admin + shared) plus live re-runs of every gate. 20 further
defects found (11 admin F-01…F-11, 9 storefront SF-F-01…SF-F-09); 17
fixed in this branch, 3 documented as limitations. Permanent regression
tests added: 126 (storefront 55, admin 64, types 7), 0 failed.

### Admin verification findings (all fixed unless noted)

- **F-01 (P1)** — `AdminCustomerSummary.formattedTotalSpent` not in
  `AdminCustomerDto`; "Total spent" column blank. Fixed: field removed,
  `buildCustomerOrderMap` formats `totalSpent` via shared
  `formatMoneyMinor` (`lib/customers.ts`).
- **F-02 (P2)** — envelope null-body pass-through → `null as T` →
  `TypeError` on `.data`. Fixed: removed from both clients; empty 200 is
  `INTERNAL_ERROR` naming the path.
- **F-03 (P2)** — `renewSession` bypasses the envelope. Documented
  (fail-safe), pinned in tests.
- **F-04 (P2)** — `hardDeleteProduct` path deleted as dead code; was the
  only SUPER_ADMIN permanent-delete path. Fixed: endpoint + action
  restored, unwired.
- **F-05 (P2)** — F-AD-11 overclaims (sign-out causality unproven; "every
  fix changes the CSP" false). Settled by evidence — see the F-AD-11
  correction above.
- **F-06 (P3)** — debounced search input never re-synced from the URL.
  Fixed: render-phase adjustment (a `useEffect` setState tripped
  `react-hooks/set-state-in-effect`).
- **F-07 (P3)** — `parseInt`/`parseFloat` accept trailing garbage.
  Fixed: strict parsers in `lib/api/number-input.ts`.
- **F-08 (P3)** — unchecked `as` casts remain. Documented.
- **F-09 (P3)** — `parseFloat(...) || 0` makes mistyped coupon values
  0-value coupons. Fixed: `strictFormNumber` → `undefined` so zod rejects.
- **F-10 (P3)** — backend-shared packages touched (`storage.provider.ts`,
  `order.service.ts`). Documented (behaviour-preserving on inspection).
- **F-11 (P3)** — dead ternary fixed; inventory `fieldErrors` point
  refuted (the dialog never reads them).

### Storefront verification findings

- **SF-F-01 (P1)** — search page dropped the category scope (silently
  unscoped results). Fixed: `app/search/search-params.ts` + page wiring;
  pagination preserves the scope.
- **SF-F-02 (P2)** — SSR initial cart helps signed-in users only; guests
  still paint empty; busy flicker. Documented (guest half unfixable
  server-side).
- **SF-F-03 (P3)** — `ThemeToggle` `matchMedia` initializer → hydration
  mismatch for first-visit system-dark users. Fixed:
  `useSyncExternalStore` with declared snapshots.
- **SF-F-04 (P3)** — whole-store `useUIStore()` in ThemeToggle,
  CartDrawer, MobileBottomNav. Fixed: narrow selectors.
- **SF-F-05 (P2)** — shallow envelope validation (no per-endpoint
  `data` check). Documented (needs zod-scale work).
- **SF-F-06 (P3)** — storefront `renewSession` envelope bypass.
  Documented, pinned in tests.
- **SF-F-07 (P3)** — PDP inline `/100` + discount % in JSX. Fixed:
  `toMajor` + `discountPercent` from minor amounts in the adapter.
- **SF-F-08 (P3)** — orphaned Autocomplete comment after
  `suggestProducts` deletion (the only finding that IS a regression from
  this mission). Fixed: comment removed.
- **SF-F-09 (P3)** — `emptyCart()` hardcoded `formatted: '0.00 EGP'`.
  Fixed: `formatMoneyMinor(0)`.

### Verification commits

- `76163e0` fix(verify): F-01, F-02, F-04, F-06, F-07, F-09, F-11.
- `1a45f9d` test(verify): 115-test regression suites + lint-clean hook
  sync (jest infra, specs, tsconfig split).
- `3b79f11` fix(verify): SF-F-01, SF-F-03, SF-F-04, SF-F-07, SF-F-08,
  SF-F-09.
- `a0420e8` fix(verify): e2e locators — sign-out `menuitem`, em-dash
  `../..`.
- `9146965` test(verify): money guard follows the verification changes
  (stale `'0.00 EGP'` allowance removed; 2 allowances added; scan skips
  `__tests__`/`test-support`).

### Deferred decisions touched by verification

- **D-14 (F-AD-11) — RE-FRAMED.** The question as recorded presumes a
  policy change is needed. Options: (a) delete the three `loading.tsx`
  files (zero policy change, lose loading skeletons); (b) set
  `__webpack_nonce__` (code change, keeps skeletons); (c) change the
  policy. Sign-out works and is no longer part of this decision.
- **D-13** (dark-mode scope) unchanged. **D-08** (Phase 8) unchanged.
- New: **F-04** — wire the restored hard-delete path to a SUPER_ADMIN
  button, or leave it unwired (owner decision).
