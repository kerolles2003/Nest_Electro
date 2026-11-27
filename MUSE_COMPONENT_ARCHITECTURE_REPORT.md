# Component Architecture Report — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **Scope:** `apps/storefront`, `apps/admin`, `packages/ui`
- **Method:** read-only audit passes first (`/tmp/fe-audit/`), then
  incremental extraction/deletion, one finding per commit. Every
  extraction decision was made from a real diff of the call sites, not
  from a pattern. Full per-finding record:
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`.

## The shape, before and after

Both apps are Next.js App Router with the same layering:

```
app/                routes (server components by default)
  (dashboard)/      admin route group
components/         feature components (client only where interactive)
  ui/               app-local primitives (admin) / shadcn wrappers
lib/
  api/              typed API client, endpoints, view-models
  services.ts       legacy Supabase layer (storefront) — Phase 8 tail
actions/            Server Actions (admin) / storefront actions
stores/             Zustand client stores (storefront)
```

That layering is sound and was **not** changed. What changed is what
sits inside it: dead modules removed, god components split where the
split is real, client islands shrunk to the interactive part, and
shared pieces extracted only where two or more call sites genuinely
share them.

## Component boundaries — what moved and why

### Server components by default (F-SF-12)

Before: whole pages were `'use client'` because one island inside
them needed the browser. After:

- `/contact` is a server page (info column) + a `ContactForm` client
  island (draft, validation, mailto hand-off).
- `/account/*` layout is a server component that reads the viewer
  itself; only `AccountNav` is a client island (it needs `usePathname`
  for the active link).
- The home rails `FeaturedProducts`, `NewArrivals`, `BrandsStrip`
  dropped `'use client'` — they hold no state and render client
  `ProductCard`s as children, which server components may do.
- `CategoryGrid` **stays** a client component: its `CategoryImage`
  holds image-error state (`useState`), which is real interactivity.
  The distinction is the rule: a component is a client component iff
  something inside it needs the browser.

### Extraction decisions (the honest ones)

| Extracted | From | Why it was a real abstraction |
|---|---|---|
| `use-debounced-query-param` hook | 5 admin tables (F-AD-07) | Byte-identical debounce + page-reset + transition logic; ~107 lines deleted |
| `SectionHeading` | 3 home rails (F-SF-08) | Identical kicker/title/link heading |
| `line-notice.ts` | `CartDrawerLine` + `CartRow` (F-SF-08) | Literally duplicated function |
| `PaymentVerificationPanel` | `OrderDetail.tsx` 847 → 635 lines (F-AD-08) | 212-line cohesive unit with its own imports and actions |
| `CouponForm` | `CouponsTable` 560 → 423 lines (F-AD-08) | Owns its draft state; keyed remount on edit target |
| `slugify`, `Stat`, `Chip`, `fieldClass`/`fieldBase` | taxonomy managers + `ProductForm` (F-AD-08) | Byte-identical helpers |
| `orNull`, `fieldErrorsFrom` | two action files (F-AD-07) | Byte-identical helpers, now in `lib/api/action-utils.ts` |
| `money.ts` (`formatMoneyMajor/Minor`, `toMajor`, `toMinor`) | 6 call sites (F-SH-05) | One money rule; fixed the `Math.round` 149.99 → 150 bug |
| `category-tree.ts` | `Navbar.tsx` (F-SF-02) | The tree fetch is data loading, not rendering |
| `AccountNav`, `ContactForm` | account layout, contact page (F-SF-12/13) | The only interactive islands in server pages |

### Splits that were REJECTED — and why

| Proposed split | Why it was rejected |
|---|---|
| Generic `TaxonomyManager<T>` for categories/brands (F-AD-08) | The managers share a skeleton but differ in the domain logic that makes each file worth reading: tree/parent/depth/sort rules and refuse-to-delete (categories) vs website field, logo-absence rule, un-brand-on-delete (brands), each with load-bearing doc comments explaining WHY. A generic would hide the rules behind props. |
| Merged cart-line renderer (F-SF-08) | Drawer (compact div, icon remove, unit price under name) vs page (roomy `li`, SKU, line total + "each", labelled Remove) — a shared component would be a variant-branched config object, not an abstraction. |
| Full `ProductRail` (F-SF-08) | Rails differ in card variant, grid, count, stagger, section wrapper — nine props for two call sites. Only the heading was shared. |
| Shared `TableShell` for the 5 admin tables (F-AD-07) | The stat-tile arrays differ in labels, filters and counts enough that a shell would be a config object; the debounce hook already removed the copy that actually drifted. |
| Splitting `ProductForm` into section files (F-AD-08) | Sections share one state object and one `set` helper; extracting them would prop-drill the whole form state down — the thing F-AD-06's memoization just fixed. The honest next step is per-section state, a migration, not an extraction. |
| Merging the two `lib/api/types.ts` copies (F-SH-01) | The two transcriptions have already diverged in more than the fixed fields; unifying them means choosing one home for the storefront's and the admin's different slices — a cross-app migration, not a safe extraction. |

### God components — the measured picture

- `ProductForm` (818 lines, admin): NOT split, and NOT memoised as a
  whole. The measured hot spot was its two editors
  (`ProductImageManager`, `ProductSpecsEditor`), which are now
  `memo()`-wrapped with stable callbacks: **12 → 2 renders per 5
  keystrokes**, measured with a temporary Playwright render-count
  probe (probe removed afterwards). The form's own re-render per
  keystroke is the correct behaviour for a controlled form.
- `OrderDetail.tsx` (847 → 635 lines): the verification panel is out;
  the remainder is one order's detail view and is cohesive.
- `FilterSidebar` (489 lines), product page (512), `AddressBook`
  (484): the audit's premise — inner components re-created per
  render — was **false**. Every helper is already module-level
  (verified by grep for indented `function` declarations: zero hits).
  Nothing to hoist; the finding is recorded as not-applicable rather
  than "fixed".
- `CategoriesManager` / `BrandsManager`: near-duplicates by skeleton,
  distinct by domain rules (see rejection above). The shared
  byte-identical parts are extracted; the rules stay in place.

## Dead code removed (F-SF-10, F-SH-06, F-AD-10)

Each item was verified zero-caller by grep over the whole tree before
removal (and, for the SearchBar move, by a live 500 that caught a
fourth importer the first grep missed — see the log's lesson).

- **Storefront components:** `CategoryCircles`, `BlogSection`,
  `PromoBanner`, `RecommendedProducts` (the last rendered hardcoded
  fake `$` laptop prices), `NewArrivalsSkeleton`,
  `BlogCardSkeleton`.
- **Shared UI modules (9):** breadcrumb, tabs, table, product-grid,
  separator, section-header, label, textarea, select — plus their 9
  barrel lines. Barrel now exports 14 modules (was 23).
- **Helpers/endpoints:** `generateOrganizationJsonLd`,
  `imageDimensions`, `suggestProducts` endpoint, `logCheckoutFailure`,
  `logStockConflict`, `logCartSyncFailure`, `logInventoryError`,
  `buildUrlExcluding`, the three dead `getCached*BySlug` wrappers,
  the dead wishlist actions file.
- **Admin exports:** `getCustomer`, `destroyMedia`,
  `inventoryReconciliation`, `getShippingRate`,
  `hardDeleteProductAction` (+ `hardDeleteProduct` endpoint),
  `template.tsx` (pure passthrough `<>{children}</>`).
- **Store fields:** `isSearchOpen`/`openSearch`/`closeSearch` trio.

Kept after verification: `logAuthFailure` (used by `proxy.ts`), the
filter trio (used by `FilterSidebar`/`MobileFilterToggle`),
`ThemeToggle` (wired under F-SF-11), `getCachedBlogPostBySlug`
(live from the blog page).

## Component API quality

- **Props are honest now.** The strict-flags pass (F-SH-07) widened
  ~30 optional props that callers already passed `| undefined` to
  (`AuthField.error`, `AddressForm.redirectTo`, `CategoryPills.activeCategory`,
  …) instead of letting the types lie.
- **One action-result shape.** The Supabase-direct actions returned
  `{ success }` while every API-backed action returns `{ ok }` — all
  six reader sites now read `result.ok` (F-AD-07).
- **One money rule.** `toMinor` rounds, never truncates; `formatMoney`
  shows fractions only when there are any (F-SH-05).
- **One search bar.** Header/hero/search-page bars are one component
  with a `variant: 'header' | 'page'` and an optional `categories`
  select (F-SF-08).
- **Forms validate in the open.** `CouponForm` owns its draft state;
  the table keeps list/filter/row actions; the form is keyed by the
  edited coupon so opening a different one remounts with fresh state
  (F-AD-08). The payment amount row is a real `<form>` with native
  validation, and Approve stays disabled until the amount equals the
  total to the piastre (F-AD-04).

## Remaining component debt

- `ProductForm` per-section state (the migration that would let the
  sections split cleanly) — changes validation/submit flow; not a
  safe extraction today.
- The two `lib/api/types.ts` copies — unify into `packages/types`
  (or generate from `docs/api/openapi.v1.json`) when the apps'
  slices are reconciled.
- `globals.css` token unification (850 + 1,234 lines, values drifted)
  — owner decision; the dead v3 preset is already gone.
- The blog: `view-model.ts` is a pure type-only translation layer
  between two type systems; it disappears when the blog gets an API
  model (D-07).
