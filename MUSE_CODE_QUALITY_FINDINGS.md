# Code Quality Findings — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **Scope:** `apps/storefront`, `apps/admin`, `packages/ui`,
  `packages/types`, `packages/config`
- **Method:** read-only audit passes first, then fixes with a real
  diff of the call sites before any abstraction. Per-finding record:
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`.

## Duplication — what was shared, what was not, and why

The rule applied throughout: a shared abstraction needs **multiple
real use cases that agree**, not a shared skeleton. Every candidate
was diffed first.

### Shared (real agreement)

| Abstraction | Use cases | Effect |
|---|---|---|
| `use-debounced-query-param` (admin hook) | 5 tables | ~107 lines of copies deleted (F-AD-07) |
| `money.ts` (`formatMoneyMajor/Minor`, `toMajor`, `toMinor`) | 6 call sites across storefront, admin, `packages/ui` | One money rule; fixed the `Math.round` 149.99 → 150 bug (F-SH-05) |
| `slugify`, `Stat`, `Chip`, `fieldClass`/`fieldBase` | taxonomy managers + `ProductForm` | 36 lines deleted from each manager (F-AD-08) |
| `orNull`, `fieldErrorsFrom` | 2 action files | Byte-identical helpers, one home (F-AD-07) |
| `assertSuccessEnvelope` | Both API clients + admin `apiUpload` | One envelope rule (F-SF-06/F-AD-03) |
| `SectionHeading` | 3 home rails | One heading (F-SF-08) |
| `line-notice.ts` | `CartDrawerLine` + `CartRow` | One literally-duplicated function (F-SF-08) |
| `category-tree.ts` | Root layout (was: `Navbar`) | Data loading out of the component (F-SF-02) |

### NOT shared (genuine differences — each rejection is in the log)

| Candidate | Why not |
|---|---|
| Generic `TaxonomyManager<T>` | Domain rules differ (tree/parent/depth/sort + refuse-to-delete vs website/logo/un-brand-on-delete), each with load-bearing WHY comments |
| Merged cart-line renderer | Drawer vs page layouts genuinely differ; a shared component would be a variant-branched config object |
| Full `ProductRail` | Card variant, grid, count, stagger, wrapper differ — nine props for two call sites |
| Shared `TableShell` | Stat-tile arrays differ in labels, filters, counts |
| `ProductForm` section split | Sections share one state object + one `set` helper; extraction would prop-drill the whole form down |
| One `lib/api/types.ts` copy | The two transcriptions have diverged beyond the fixed fields; unification is a migration |
| Theme-token unification (850 + 1,234 lines of `globals.css`) | Values drifted; unifying is an owner decision, not a safe mechanical merge |

### Duplication that turned out not to exist

- **"God components with inner components" (F-SF-09):** every helper
  in `FilterSidebar` and `AddressBook` is already module-level
  (verified: zero indented `function` declarations). The premise was
  stale; recorded, not "fixed".
- **`ProductForm`'s `SectionCard`/`FieldLabel`/`FieldError`/
  `SlugIndicator`/`SlugHint`:** already module-level (lines 736+),
  not trapped inner components.
- **The `getCached*BySlug` wrappers:** three were dead (deleted),
  one (`getCachedBlogPostBySlug`) is live — the audit's grouping was
  wrong, the deletion was selective.

## Coupling

| Coupling found | Fix |
|---|---|
| Both proxies bypass the shared-CSP boundary with `../../../packages/config/src/…` | `"./csp"` export; both import `@nest/config/csp` (F-SH-02) |
| `lib/api/viewer.ts` imports the `Viewer` type from a client provider | Type moved to `lib/api/types.ts` (F-SH-14) |
| Admin actions import `supabase` helpers that cast to `any` | Casts gone; queries typed against the generated `Database` (F-SH-10) |
| `CouponForm` state entangled with `CouponsTable` list/filter state | Form extracted; table keeps list/filter/row actions; handlers take the form object as a parameter (F-AD-08) |
| `PaymentVerificationPanel` entangled with `OrderDetail` | Extracted with its own imports and actions (F-AD-08) |
| Storefront `lib/services.ts` (legacy Supabase) entangled with catalogue pages | Pages moved to the NestJS API (F-SF-02); dead wrappers deleted (F-SF-03) |
| `next.config.ts` transpilePackages listed packages the admin never imports | services/providers removed from the list (F-SH-11) |

### Coupling that remains by design

- **Storefront `lib/services.ts`** still exists: the blog is the last
  Supabase surface. It is a Phase 8 tail (D-07), not an accident —
  the file is marked, the blog page carries the honest state, and the
  dead wrappers around it are gone.
- **Admin coupon/review actions** still talk to Supabase directly:
  Phase 8 migration (D-08). The queries are typed now; the
  authorization gap is the backend's to close.
- **Two `lib/api/types.ts` copies:** the storefront's and the admin's
  slices differ; unifying them is a migration (F-SH-01 remainder).

## Dead code — totals

- **9 shared UI modules** deleted (breadcrumb, tabs, table,
  product-grid, separator, section-header, label, textarea, select);
  barrel 23 → 14 modules (F-SH-06).
- **4 storefront components + 2 skeletons** deleted, plus
  `generateOrganizationJsonLd`, `imageDimensions`,
  `suggestProducts`, 4 log fns, the `isSearchOpen` store trio
  (F-SF-10).
- **5 admin exports + `template.tsx`** deleted (F-AD-10).
- **1 dead actions file** (wishlist actions, F-SF-01) + 3 dead
  `getCached*` wrappers (F-SF-03) + `buildUrlExcluding` (F-SF-09).
- **1 dead Tailwind v3 preset** (`tailwind.preset.ts`) + its package
  export (F-SH-08); the `tailwindcss` v3 devDependency followed in
  F-SH-11.
- **1 duplicate `use-toast.ts`** deleted (F-TS-01); 1 duplicate
  `BlogPost`/`BlogFilters` declaration deleted (F-SH-03); 1 duplicate
  `couponSchema` deleted (F-SH-04).

Every deletion was verified zero-caller by grep before removal. One
lesson is recorded in the log: after a file move, grep the WHOLE
tree for the old path — `mobile-menu.tsx` was a fourth `search-bar`
importer the first grep missed, and the typecheck did not catch the
missing module; the live 500 did.

## Dependency hygiene (F-SH-11)

| Change | Why |
|---|---|
| `@supabase/ssr` 0.5.1 → 0.7.0 (storefront) | Align with the admin; the `createServerClient` call shape is identical in both apps |
| Remove `zod` from the storefront | 0 imports |
| Remove `@supabase/supabase-js` from both apps | 0 direct imports (still present transitively via `@supabase/ssr` and the legacy packages) |
| Remove `@nest/services` / `@nest/providers` from the admin | 0 imports (the admin's `services.ts` only mentions them in a comment explaining they are NOT used) |
| Add `server-only` to the admin | Its `lib/api/client.ts` already imported it — resolving via hoisting; now a declared dep |
| Remove root `@supabase/supabase-js` ^2.105.1 | No root code imports it |
| Remove `tailwindcss` v3 from `packages/config` | Leftover from the deleted preset (F-SH-08) |

Kept after verification: `@nest/config` in the admin (`proxy.ts`
imports `@nest/config/csp`); `@nest/services` / `@nest/providers`
in the storefront (`lib/services.ts` uses them).

**Environment caveat:** the registry is reachable, but `pnpm
install` cannot complete in this sandbox — every pnpm write fails on
`chown` (EPERM, and EINVAL inside `unshare -r`). The lockfile was
hand-edited (importer sections only, +6/−26) and verified without
pnpm: YAML parses; a script comparing all 10 importers against their
manifests finds no mismatch except `packages/ui`'s auto-installed
Radix peer deps (pre-existing `autoInstallPeers` behaviour); every
referenced version exists in `packages:`/`snapshots:`. Orphaned
entries (`@supabase/ssr@0.5.2`, …) are left for a real install to
prune. **The owner's first `pnpm install` on his machine is the real
confirmation.**

## Error / loading / empty states

- **Consistent envelope errors:** both clients throw a typed server
  `ApiError` naming the path for malformed responses (F-SF-06).
- **Payment verification:** confirm dialogs for approve/reject, amount
  must equal the total to the piastre, busy state cleared in
  `finally` (F-AD-04).
- **Contact form:** errors wired with `aria-describedby` +
  `aria-invalid`, notice with `role="status"` (F-SF-13).
- **Reviews table:** a missing `created_at` renders an em dash
  instead of `new Date(null)` → epoch 1970 (F-SH-10).
- **Catalogue fetch failure:** the category tree fails soft — logs
  and renders without the menu (F-SF-02, preserved behaviour).
- **Audit skip:** loud (one warning per process) and attributable
  (acting admin id in the context) instead of silent (F-AD-01).

## Performance — measured, not guessed

| Measurement | Before | After |
|---|---|---|
| `ProductForm` editors re-render per 5 keystrokes (Playwright probe) | 2 → 12 (+10) | 2 → 2 (+0) (F-AD-06) |
| `GET /products/:slug` per product-page view | 2 | 1 (F-SF-04) |
| `GET /auth/me` per admin navigation | 2–3 | 1 (F-AD-05) |
| `GET /auth/me` per account navigation | 2 (layout + account layout) | 1 (F-SF-12) |
| Round-trips before first paint (home) | 2 sequential | 1 `Promise.all` (F-SF-02) |
| Storefront lint warnings | 16 | 14 |
| Admin lint warnings | 32 | 10 |

No blind memoization was added: `memo()` went only on the two
editors the probe proved were re-rendering, with stable callbacks
verified by construction. The form's own re-render per keystroke is
correct behaviour for a controlled form and was left alone.

## Remaining debt (prioritised)

1. **Phase 8 migration** (F-AD-01/D-08) — coupons/reviews to the API.
   Backend work; the frontend is ready (typed queries, real
   revalidation).
2. **Blog model** (F-SF-03/D-07) — an API posts model removes the
   last Supabase surface and the `view-model.ts` translation layer.
3. **Single-copy API contract** (F-SH-01 remainder) — move wire types
   to `packages/types` or generate from OpenAPI.
4. **Token unification** (F-SH-08 remainder) — 850 + 1,234 lines of
   `globals.css`, values drifted; owner decision.
5. **Dark-mode scope** (F-SH-09/D-13) — dark primary colour + admin
   dark mode (or explicit light-only).
6. **`ProductForm` per-section state** — the migration that would let
   the sections split cleanly.
7. **Typed-object inputs for coupon/review actions** — their callers
   still build raw `FormData`; converting them is a separate,
   mechanical pass (the `ok` shape was the drift that mattered).
