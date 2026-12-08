# Frontend Architecture Audit — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening` (cut from `ae0e27f`,
  HEAD of `muse/autonomous-hardening`; tree identical to
  `phase-1-2-overnight` tip `5a1fd5c`)
- **Scope:** `apps/storefront`, `apps/admin`, `packages/ui`,
  `packages/config` (where it touches the frontend), `packages/types`
  (where it touches the frontend). **Out of scope:** `apps/mobile`
  (Flutter) — untouched. `apps/api` — read-only.
- **Method:** three read-only audit passes (storefront, admin, shared
  layers — reports in `/tmp/fe-audit/`), then incremental fixes, one
  finding per commit, each verified by type-check, lint and a live
  runtime check before committing. The per-finding record is
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`; this document is the summary.
- **Scale:** Next.js 16.2.4, React 19.2.4. Storefront 125 files /
  14,019 lines; admin 79 files / 14,971 lines; `packages/ui` 25 files /
  1,756 lines (before this mission).

## Verdict

The frontend is **sound in structure and now measurably tighter**.
There is no giant provider, no Redux/Zustand sprawl, no framework
migration needed, and no functionality was removed to simplify
anything. The real problems were concentrated in four places, all
fixed or honestly bounded:

1. **The admin's Supabase-direct screens** (coupons/reviews) bypassed
   the API, were untyped (`as any`), and unaudited — the casts are
   gone and the 5 real errors they hid are fixed; the backend
   migration itself is Phase 8 (D-08).
2. **The shared types package** spoke a dead legacy vocabulary while
   the live contract was hand-copied twice and already disagreeing —
   the disagreements are reconciled against the served OpenAPI
   document; the legacy exports are deprecated.
3. **Server/client boundaries** were loose: whole pages were client
   components for one island, `force-dynamic` defeated catalogue
   caching, the viewer was fetched 2–3× per navigation — all
   tightened with measurements, not guesses.
4. **Strictness was half-on:** the apps didn't extend the base
   tsconfig, `packages/types`/`config` had no type-check at all, and
   the admin carried 20 `any`s. All five type-check gates now pass.

## Findings inventory — 39 total

| Severity | Count | Implemented | Deferred / owner decision |
|---|---|---|---|
| P0 | 6 | 4 (SF-01, AD-02, SH-02 + SH-01 minimal step) | 2 (AD-01: Phase 8 migration, D-08; AD-11: admin CSP defect, D-14 — pre-existing) |
| P1 | 16 | 15 | 1 partial (SF-03: blog backend, D-07) |
| P2 | 11 | 9 | 2 partial (SH-08 token unification; SH-09 dark-mode scope, D-13) |
| P3 | 6 | 6 | 0 |
| **Total** | **39** | **34 + 3 partial** | **—** |

"Implemented" means the fix is in the branch and verified.
"Partial" means the safe frontend step is done and the remainder is a
documented migration path or an owner decision — not silently dropped.

### P0 — security / broken / serious defects

| ID | Finding | Outcome |
|---|---|---|
| F-SF-01 | Dead Supabase wishlist actions returned raw DB errors; `lib/supabase.ts` had no `server-only` guard | Deleted the actions; guard added |
| F-AD-01 | Coupons/reviews bypass the API (anon key); audit trail silently broken; hard deletes | Frontend part done (typed queries, loud + attributable skip); migration recorded in D-08 |
| F-AD-02 | Dead `revalidatePath('/admin/…')` masked by local-state copies + `window.location.reload()` | Paths fixed; tables read server props; `router.refresh()` |
| F-SH-01 | Shared types hold the dead legacy model; live contract hand-copied twice, already disagreeing | Reconciled vs served OpenAPI (`hasPrev`, `emailVerified`); legacy enums `@deprecated`; badge map fixed |
| F-SH-02 | Shared CSP unreachable through the package; both proxies bypass with `../../../` | `"./csp"` export added; both proxies import `@nest/config/csp` |
| F-AD-11 | CSP `strict-dynamic` blocks Next.js's own `loading.tsx` chunks in the admin; sign-out menu never opens | **Pre-existing, verified on the base** (`ae0e27f` worktree, same errors); any fix changes the approved CSP — owner decision D-14 |

### P1 — maintainability / scalability / reliability

| ID | Finding | Outcome |
|---|---|---|
| F-TS-01 | `packages/ui` standalone `tsc` failed (2 errors + 1 surfaced) | Fixed; dead `use-toast.ts` deleted; gate exit 0 |
| F-SF-02 | Root layout + `force-dynamic` on 13 pages defeat catalogue caching | Layout parallelised; `force-dynamic` removed from 5 catalogue pages |
| F-SF-03 | Blog is the last Supabase surface; two data sources/types | Dead wrappers deleted; backend is D-07 (Phase 8) |
| F-SF-04 | Product page double-fetch (`generateMetadata` + page) | `cache()`d `findProduct` — one `GET /products/:slug` per view |
| F-SF-05 | Cart fetched client-side after hydration; empty shells | Server-rendered initial cart; wishlist hydration gate |
| F-SF-06 | No runtime validation of API responses (`as T`) | `assertSuccessEnvelope` in both clients, runtime-verified |
| F-SF-07 | Checkout + blog waterfalls; sequential sitemap paging | Parallel fetches; sitemap in concurrent batches of 5 |
| F-AD-03 | Admin trusts `as T` on every API response | Same envelope assertion as F-SF-06 |
| F-AD-04 | Payment verification: no confirm, weak amount input, busy-state leak | Confirm dialogs; amount must equal total to the piastre; `finally` clears busy |
| F-AD-05 | `readIdentity()` 2–3× per navigation | React `cache()` — one `GET /auth/me` per navigation |
| F-AD-06 | Zero memoization; `ProductForm` re-renders editors per keystroke | `memo()` + stable callbacks; measured 12 → 2 renders per 5 keystrokes |
| F-SH-03 | Duplicate `BlogPost`/`BlogFilters` merge silently | Second declaration deleted; `tsconfig` + `type-check` added to both packages |
| F-SH-04 | Two disagreeing `couponSchema`s | Shared one deleted (it would reject valid rows); admin's is the single validator; review enum derived from shared `ModerationStatus` |
| F-SH-05 | Price formatting disagrees; shared card rounds 149.99 → 150 | `packages/types/src/money.ts`; all consumers switched |
| F-SH-06 | ~35 of ~65 `ui` barrel exports dead | 9 never-imported modules deleted; barrel 23 → 14 modules |
| F-SH-07 | Apps don't extend `tsconfig.base.json`; `types`/`config` have no tsconfig | All extend the base; 51 surfaced errors fixed, none suppressed |

### P2 — duplication / coupling / structure

| ID | Finding | Outcome |
|---|---|---|
| F-SF-08 | Duplicated SearchBars, cart-line renderers, product rails | One SearchBar; shared `lineNotice()` + `SectionHeading`; renderers/rails NOT merged (layouts genuinely differ) |
| F-SF-09 | God components with inner components | Premise false for the named files (helpers already module-level); `buildUrlExcluding` deleted; PDP uses server `formatted` price |
| F-SF-11 | Theme system unwired; toggle had zero consumers; persisted theme never applied | Toggle wired; cookie-read server render (no inline script — see log); side effect out of the `set()` updater |
| F-SF-13 | Contact form is a mailto hand-off with weak a11y | Labels/ids, `aria-describedby`, `aria-invalid`, `role="status"`, `noValidate`; backend is D-06 |
| F-AD-07 | Same search/filter/pagination skeleton in 7 tables | `use-debounced-query-param` hook; 5 tables migrated, ~107 lines deleted |
| F-AD-08 | Near-duplicate taxonomy managers; god components | Shared `slugify`/`Stat`/`Chip`/field classes; `PaymentVerificationPanel` + `CouponForm` extracted; generic manager REJECTED (domain rules differ) |
| F-AD-09 | Actions lack local validation; `?? 0` could (notionally) create a free product | `checkedBasePrice` / `checkedSortOrder` / reason ≥ 3 chars; API's `@Min(1)` was already the real guard |
| F-SH-08 | Theme tokens defined twice; preset dead; values drifted | Dead v3 preset deleted; token unification deferred to the owner |
| F-SH-09 | Dark mode storefront-only, incomplete, shared kit not dark-safe | Toast tokens + no-flash init done; colour/scope decisions are D-13 |
| F-SH-10 | Admin's 20 `any`s, all `(supabase as any)` | All 20 removed; 5 real errors fixed; **zero `any` left in `apps/admin/src`** |
| F-SH-11 | `@supabase/ssr` split 0.5.1/0.7.0; unused deps | Aligned to 0.7.0; unused deps removed; lockfile hand-edited (sandbox can't `chown` — see log) |

### P3 — cleanup

| ID | Finding | Outcome |
|---|---|---|
| F-SF-10 | Dead home components, helpers, store fields | 4 components, 2 skeletons, endpoint, 4 log fns deleted |
| F-SF-12 | Whole pages client for one island | Contact + account layouts are server components; 3 home rails dropped `'use client'`; `ManualPaymentInstructions` moved to `lib/api/types.ts` |
| F-AD-10 | Dead exports, stale shapes, small inconsistencies | 5 dead exports + `template.tsx` deleted; `AuditLogInsert` renamed; sort guard unified |
| F-SH-12 | `SectionHeader` collision + heading chaos | Shared one was dead (deleted under F-SH-06); admin-local one gained `level?: 2 \| 3` |
| F-SH-13 | `useToast` twice; `Toast` has no `warning` | Duplicate deleted (F-TS-01); `warning` type + auto-dismiss cleanup + theme tokens |
| F-SH-14 | Type-only layer inversion (`viewer.ts` → client provider) | `Viewer` moved into `lib/api/types.ts` |

## What was deliberately NOT done

- **No framework migration, no app rewrite.** The architecture (Next.js
  App Router, server components + client islands, Server Actions,
  Zustand for client stores) is the right shape for this product's
  size; the fixes work inside it.
- **No generic abstraction where the call sites genuinely differ.**
  Cart drawer vs page line renderers, product rails, taxonomy
  managers, the five table stat-tiles — each was diffed before
  deciding; merging them would have produced a config object, not an
  abstraction. The log records each rejection and why.
- **No backend change.** `apps/api` is read-only in this mission.
  Every finding whose real fix is backend-shaped (F-AD-01, the blog
  model, coupon/review domains) is recorded with its migration path
  instead of being faked in the frontend.
- **No functionality removed.** Every deletion was verified
  zero-caller by grep (and, where the typecheck couldn't see it, by a
  live 500 — see F-SF-08's `MobileMenu` lesson in the log).

## Scores

| Score | Before | After |
|---|---|---|
| Maintainability | 6.5/10 | **8/10** |
| Scalability | 6/10 | **7.5/10** |

The ceilings are the deferred items: the Phase 8 backend migration
(F-AD-01), the blog model (F-SF-03/D-07), token unification (F-SH-08),
and the single-copy API contract (F-SH-01 remainder). None of those is
a frontend-only fix, and none was faked.

## Companion documents

- `MUSE_COMPONENT_ARCHITECTURE_REPORT.md` — component boundaries,
  extraction decisions, god components, dead code.
- `MUSE_STATE_AND_PROVIDER_AUDIT.md` — providers, context, stores,
  hooks, URL state, server/client boundaries.
- `MUSE_TYPESCRIPT_QUALITY_REPORT.md` — strictness, `any` counts,
  contract transcription, envelope validation.
- `MUSE_CODE_QUALITY_FINDINGS.md` — duplication, coupling, dependency
  hygiene, dead code.
- `MUSE_ARCHITECTURE_REFACTOR_LOG.md` — the per-finding record (file,
  problem, why, severity, fix, tests, verification).
- `MUSE_FRONTEND_FINAL_ENGINEERING_REPORT.md` — the final report with
  exact gate results (brief §14).
