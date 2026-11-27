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

- **File:** `apps/storefront/src/actions/wishlist.actions.ts` (whole file).
- **Problem:** talks to Supabase (`supabase.auth.getUser()`,
  `from('wishlists')`) under an auth model that no longer exists (API httpOnly
  cookies), returns raw DB error messages to the client, and pulls in
  `lib/supabase.ts`, which has no `server-only` guard.
- **Fix:** delete the file; add `server-only` to `lib/supabase.ts` (blog still
  uses it — see F-SF-03).
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

### F-SF-04 — Product page double-fetch (P1)

- **File:** `apps/storefront/src/app/products/[slug]/page.tsx:98,109,157`.
- **Problem:** `findProduct()` runs in both `generateMetadata` and the page
  with no `React.cache()` — 2× `GET /products/:slug` per view.
- **Fix:** wrap the API `getProduct` call in `cache()` and call it from both
  places.
- **Tests / verification:** (pending)

### F-SF-05 — Cart fetched client-side after hydration; /cart and /wishlist render empty shells (P1)

- **Files:** `apps/storefront/src/components/cart/CartProvider.tsx:136-176`,
  `apps/storefront/src/app/cart/page.tsx`, `apps/storefront/src/app/wishlist/page.tsx`.
- **Problem:** layout passes only `signedIn`; the priced cart loads in an
  effect after hydration, so the badge/drawer always paint empty then fill.
- **Fix:** server-render the initial cart in the layout (pass `cart` as a
  prop alongside `viewer`) and let `CartProvider` hydrate from it.
- **Tests / verification:** (pending)

### F-SF-06 — No runtime validation of API responses; envelope cast with `as T` (P1)

- **Files:** `apps/storefront/src/lib/api/client.ts:234`, `zod` installed but
  unused in `src/`.
- **Problem:** a malformed API payload is trusted as `T` and fails later in
  render.
- **Fix:** minimal envelope check in `apiFetch` (validate `data` presence /
  shape once, throw `ApiError` on mismatch). No per-endpoint schemas in the
  first pass.
- **Tests / verification:** (pending)

### F-SF-07 — Checkout + blog waterfalls (P1)

- **Files:** `apps/storefront/src/app/checkout/page.tsx:109,114`,
  `apps/storefront/src/app/blog/page.tsx:69-71`,
  `apps/storefront/src/app/sitemap.ts:92-100`.
- **Problem:** `getPaymentMethods()` sequential after the quote (independent);
  blog's three queries sequential; sitemap pages sequentially up to 10,000
  products with `force-dynamic`.
- **Fix:** join payment methods into the first `Promise.all`; `Promise.all`
  the blog queries; concurrent small batches + revalidate for the sitemap.
- **Tests / verification:** (pending)

### F-SF-08 — Duplicated SearchBars, cart-line renderers, product rails (P2)

- **Files:** `apps/storefront/src/components/SearchBar.tsx` vs
  `apps/storefront/src/components/layout/header/search-bar.tsx`;
  `CartDrawer.tsx` vs `cart/CartView.tsx`;
  `home/FeaturedProducts.tsx` vs `home/NewArrivals.tsx`.
- **Fix:** one `SearchBar` with optional `categories`; shared `CartLines`
  component; shared `ProductRail` component.
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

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
- **Tests / verification:** (pending)

### F-SF-13 — Contact form is a mailto hand-off with weak a11y (P2)

- **File:** `apps/storefront/src/app/contact/page.tsx`.
- **Problem:** submission opens the visitor's mail client (no backend, no
  rate limiting, dead click without a mail client); error messages not linked
  via `aria-describedby`/`aria-invalid`; labels lack `htmlFor`/`id`.
- **Fix:** (pending — whether a contact backend exists is an owner question;
  the a11y fixes are safe regardless. Record the backend question in
  MUSE_DEFERRED_OWNER_DECISIONS.md if no endpoint exists.)
- **Tests / verification:** (pending)
