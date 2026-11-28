# Frontend Final Blockers Report — Nest Electro (web)

- **Branch:** `muse/frontend-final-blockers`
- **Base:** `ae0e27f` (HEAD of `muse/autonomous-hardening`; tree identical to
  `phase-1-2-overnight` tip `5a1fd5c`)
- **Mission start (code HEAD):** `9146965` ("test(verify): money guard follows
  the verification changes"; docs HEAD `1bc050c`)
- **Final code HEAD:** `050b5f1` ("test(admin): wait for the renewal chain
  before asserting the dead cookie is gone (:170)")
- **Docs HEAD:** the commit that adds this file (see `git log` and §G; the
  mission's final report to the parent agent records its exact hash)
- **Date:** 2026-11-28. No push, merge, deploy, rebase, amend, or history
  rewrite — local commits only. Working tree clean except the intentionally
  untracked `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` (frozen PR handoff) and
  `apps/mobile/` (Flutter, out of scope). No new dependencies, providers, or
  abstractions; `apps/api` source untouched (its build + Jest are gates only).

This is the final phase of the frontend-architecture mission: the two
remaining blockers from verification (admin CSP loading chunks, `/blog` 500),
the dependency verdict, full gates, full E2E, the last admin failure, and
sign-off. It supersedes `MUSE_FRONTEND_FINAL_ENGINEERING_REPORT.md` for all
final numbers (that report carries a short reconciliation note at its top
pointing here). The independent verification record for this mission is
`MUSE_FRONTEND_FINAL_VERIFICATION.md`; the one remaining security item (the
`/admin` proxy gap) is recorded in `MUSE_FRONTEND_SECURITY_DECISIONS.md`.

## §8A — Executive summary

**What was fixed.**

- **Blocker A — admin CSP (`1c2ed9a`).** The three admin `loading.tsx`
  files are deleted; the same `LoadingState` skeleton now renders as a
  `Suspense` fallback around `{children}` in the dashboard layout. The CSP
  policy text is untouched — no owner security decision was needed, and D-14
  is resolved. `__webpack_nonce__` was proven a dead end (Turbopack's
  browser runtime has no nonce hook). Admin E2E went from 15 passed / 18
  failed (main) to 32/1, unreachable 4/0.
- **Blocker B — `/blog` 500 (`115f3e2`).** `/blog` and `/blog/[slug]` now
  render an honest 200 "blog currently unavailable" state when Supabase is
  unconfigured (warn-level logging) instead of a 500. Configured behaviour
  is unchanged. Storefront E2E went from 102/1 to 105/0. Storefront Jest
  67/67 (55 + 12 new), admin 66/66, types 7/7. D-07 stays open — the real
  blog model is still an owner decision; the fail-soft decides none of it.
- **The last admin failure — `:170` (`050b5f1`, this mission).** The
  "dead refresh cookie not cleared" failure was a **test race, not a product
  defect**: the spec read the cookie jar immediately after `goto`, before
  the client-side redirect chain had reached the renewal route that deletes
  the cookie. The product code was proven correct by direct HTTP probe (the
  renewal route returns proper `Max-Age=0` deletions). Fix: wait for the
  login URL first, as the sibling test already does; the assertion is
  unchanged. Admin E2E main is now **33 passed / 0 failed**, unreachable
  **4/0**.

**What remains.**

- **Blocker C — dependencies: NOT fully reproducible on this machine.**
  Sandbox infrastructure, not the graph. `pnpm install --frozen-lockfile`
  exits 1 (`ERR_PNPM_OUTDATED_LOCKFILE`); `pnpm install
  --no-frozen-lockfile` exits 255 twice (EPERM `chown` on temp files — the
  overlay mount in a user namespace only allows chown to 0:0). Importer
  check: exactly 9 missing entries (`jest`/`ts-jest`/`@jest/globals` × 3
  importers), 0 mismatched specifiers, 0 extras. Lockfile byte-identical
  (sha256 `5cfdc18a…111df`), no temp files left, `node_modules` intact. The
  owner's first real `pnpm install` must (1) complete exit 0 non-frozen,
  (2) add exactly the 9 importer entries, (3) then pass `--frozen-lockfile`,
  (4) frontend Jest still passes. See §8D.
- **D-07 (blog model)** — open owner decision (real API model, configured
  Supabase, or remove from navigation).
- **The `/admin` proxy gap** (new finding, recorded in
  `MUSE_FRONTEND_SECURITY_DECISIONS.md`): the proxy never runs for the
  basePath root, so unauthenticated `GET /admin` is served with **no
  `Content-Security-Policy` header and no guard redirect** (200 streamed
  shell; the browser still lands on `/login` via the client-side redirect,
  and `requireAdmin` still guards — no auth bypass). Every other dashboard
  route carries the header and 307s. Mechanism unknown from the matcher
  text alone; needs a fix decision, not an emergency.
- **One known flaky test** — storefront
  `guest-cart-journey.spec.ts:398` ("merge INTERRUPTED part-way and
  retried") failed once in this mission (102/1 run: expected 5, got 7) and
  passed in isolation and in a full re-run (105/0). No code in its path
  changed between the runs; the cause is the documented concurrent-merge
  race in dev (two module evaluations). Not fixed, not weakened — recorded
  in the verification record.
- **Run-level base E2E comparison** — still not executed (see §8G /
  verification record §6): the static per-test evidence stands, and the
  worktree route was not re-attempted after the prior mission's
  execution-risk flag — `git diff` already gives the same static evidence
  with zero execution risk.
- **Pre-existing documented limitations** (unchanged): SF-F-02 (guest cart
  first paint), SF-F-05 (shallow envelope validation), F-03/F-06 (renewal
  envelope bypass), F-08 (remaining `as` casts), F-10 (backend-shared
  touches), F-04 (hard-delete path restored unwired), Phase 8 (D-08).

**Overall readiness.** Every gate in §8E is green at the final code HEAD:
frontend Jest 140/140, API Jest 1517/1532 (15 skipped, 0 failed), 5/5
type-checks, both lints (0 errors), 3/3 production builds, storefront E2E
105/0, admin E2E 33/0 + 4/0, axe 26/26 with 0 violations, smoke all as
expected, 360px overflow clean. The frontend is **ready for the owner's
review and merge** on the code side; the two things that still need a real
machine/owner are the `pnpm install` confirmation (Blocker C) and the open
owner decisions (D-07 blog model, D-08 Phase 8, the `/admin` proxy gap).
Nothing in this mission was hidden, weakened, or inflated: every failure
encountered is named with its cause in §8E and the verification record.

## §8B — CSP investigation (Blocker A)

**The defect.** The admin's CSP is
`script-src 'self' 'nonce-…' 'strict-dynamic'` (dev adds `'unsafe-eval'`).
With `'strict-dynamic'`, host-based allowlisting (`'self'`) is ignored, so
a script without the request nonce is blocked. Next 16/Turbopack emits the
admin's three `loading.tsx` chunks' `<script>` tags through React's
preinit path **without the request nonce**, so every dashboard navigation
logged a CSP violation and the loading skeletons never rendered. 21 admin
E2E failures rode on it (18 main + 3 unreachable); the storefront passes
under the same shared policy, so the mechanism is admin-specific, not the
policy text. The policy text is byte-identical to the base `ae0e27f` (only
a return-type annotation changed in `content-security-policy.ts`).

**The three approaches, investigated and measured (not assumed).**

| # | Approach | What it does | Security effect | Verdict |
|---|---|---|---|---|
| A | **Delete the three `loading.tsx` files; render the same `LoadingState` as a `Suspense` fallback around `{children}` in the dashboard layout** | No new script is ever loaded for the loading UI — the fallback module already ships in the shell's shared chunk | **No policy change at all.** `strict-dynamic` and nonces stay exactly as approved; the attack surface is unchanged (one fewer dynamically-loaded chunk) | **CHOSEN and implemented (`1c2ed9a`)** |
| B | Set `__webpack_nonce__` so the runtime tags dynamic scripts with the nonce | Code change, keeps the per-route skeletons, no policy-text change | Would preserve the approved policy — *if it worked* | **Dead end, proven.** Next 16 builds and serves with Turbopack, whose browser runtime has **no nonce hook at all**: zero occurrences of "nonce" in the served runtime chunk; its loader sets only `src`. A related hoist attempt (statically importing the three boundaries into the shell's client graph) DID put their tags in the initial HTML, but WITHOUT the nonce in dev; the production build merged them into the entry chunks, but the E2E suite runs in dev, where the preinit emission stays nonce-less |
| C | Change the policy — drop `'strict-dynamic'` or add the chunks' hashes | Policy-text change | **Weakening.** Dropping `'strict-dynamic'` re-enables host-based allowlisting, so `'self'` would allow the chunks — but also any same-origin script, which is the protection `strict-dynamic` exists to provide. Hashes are brittle across builds (every rebuild changes them) | **Evaluated and NOT implemented** — no owner approval exists for a policy change, and approach A removes the need |

**Chosen implementation (`1c2ed9a`, 7 files, +184/−10).**
`apps/admin/src/app/(dashboard)/loading.tsx`,
`.../orders/loading.tsx`, `.../products/loading.tsx` deleted (3 lines
each). `apps/admin/src/app/(dashboard)/layout.tsx` wraps `{children}` in
`<Suspense fallback={<LoadingState title="Loading the console" />}>`.
Regression net: `dashboard-loading-fallback.spec.tsx` (new, 80 lines)
pins that the fallback renders the same skeleton. D-14 and the F-AD-11
appendix record the resolution. **Side effect, recorded honestly:** with
the `Suspense` boundary, a `requireAdmin()` redirect thrown while
rendering a dashboard page is now delivered as a client-side redirect
after the shell streams, instead of a server 307. For browsers the outcome
is identical (they land on `/login`); for non-browser clients,
unauthenticated `GET /admin` now returns the 200 shell instead of a 307
(measured in smoke, production build). This side effect is also what
exposed the `:170` test race (see §8E / verification record §3).

## §8C — Blog investigation (Blocker B)

**Root cause.** `/blog` and `/blog/[slug]` are the last Supabase-backed
routes. `createClient()` (`apps/storefront/src/lib/supabase.ts`) throws
when `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are
absent, and the E2E environment never sets them — so the storefront E2E
link crawl failed with `500 /blog` (`qa-layout.spec.ts:131`), the suite's
only failure at 102/1. The base has the same outcome (it throws inside
`createServerClient` for the same missing env); the branch only changed
the error message and the query shape (`Promise.all` — same three
queries). Pre-existing in outcome, not a branch regression.

**Implemented solution (`115f3e2`, 11 files, +570/−20).** New
`isSupabaseConfigured()` pure env check, so callers decide *before*
`createClient()` throws. Both blog pages catch the lookup failure and
render `BlogUnavailable` — **200, "The blog is currently unavailable",
with links onward** — instead of a 500. Deliberately NOT the healthy "No
posts found" empty state, and no posts are invented. `generateMetadata`
falls back to a "Blog Unavailable" title rather than throwing. Logging is
split by cause: **unconfigured warns** (a deployment state; error-level
would log once per request and trip the E2E browser-health fixture, which
treats any `console.error` as a broken page); **configured-but-broken
errors**. New `BlogUnavailable` component + 12 Jest tests
(`blog-page-unavailable`, `blog-post-page-unavailable`,
`supabase-config`, `blog-unavailable` component spec) + new E2E spec
`e2e/blog-unavailable.spec.ts` (2 tests) and `/blog` added to the
`qa-layout` route list.

**Production behaviour:** configured Supabase — unchanged (real posts,
real 404s). Unconfigured — honest 200 unavailable notice, warn-level
server log per request. **Test behaviour:** storefront E2E 105/0; the
unconfigured behaviour is pinned by the new specs and must be replaced by
a live-blog spec if Supabase is ever configured for E2E. **D-07 stays
open:** whether the blog gets a real model in the API, a configured
Supabase project, or is removed from navigation — the fail-soft decides
none of that; it only stops the unconfigured state from looking like a
server error.

## §8D — Dependency verification (Blocker C)

Verdict (verified from the report and re-checked from disk in this mission,
not from memory): **the dependency graph is NOT fully reproducible on this
machine — sandbox infrastructure, not the graph.** Nothing was hand-edited
in the lockfile in this mission or the verification mission; the lockfile
diff vs the base is the audit's own hand-edit (F-SH-11, importers only,
+6/−26), unchanged since.

| Check | Command / evidence | Result |
|---|---|---|
| Toolchain | `pnpm --version`, `node --version` | pnpm **9.0.0** (matches the `packageManager` pin), Node **v24.22.1** |
| Frozen install | `pnpm install --frozen-lockfile` | **exit 1**, `ERR_PNPM_OUTDATED_LOCKFILE`: `pnpm-lock.yaml` is not up to date with `packages/types/package.json` (the new test devDeps are not in the lockfile) |
| Non-frozen install | `pnpm install --no-frozen-lockfile` (twice) | **exit 255 twice**, `EPERM: operation not permitted, chown` — run 1 on `node_modules/.modules.yaml.<rand>`, run 2 on `pnpm-lock.yaml.<rand>` |
| Root cause | pnpm's `write-file-atomic` chowns temp files to the target's uid:gid (0:65534); on this overlay mount in a user namespace only chown to 0:0 succeeds. No pnpm config avoids it | Sandbox limitation, confirmed by two independent runs failing at the same write step after a successful resolve (1057 packages, 938 reused, 0 downloaded) |
| Importer check (re-run in this mission) | YAML parse + importer-vs-manifest comparison, all importers | **Exactly 9 missing entries** — `jest` 30.5.0, `ts-jest` 29.4.12, `@jest/globals` 30.5.0 missing from the `apps/storefront`, `apps/admin`, and `packages/types` importers. **0 mismatched specifiers, 0 extras** elsewhere |
| Lockfile integrity (re-checked in this mission) | `sha256sum pnpm-lock.yaml` | `5cfdc18af8db33a615c3cc8c9d7bb88bc8a686b22fad71ba57d9e111bd1111df` — byte-identical to the verdict; `git status` shows it unmodified; no temp files left; `node_modules` intact (`.bin` shims were rewritten by the attempts — git-ignored, no repo-visible change) |
| Cosmetic anomaly | `jest --version` prints **30.4.2** while the jest packages report **30.5.0** | Unexplained version skew in the shim; the suites themselves are the real check and all pass (140/140) |

**What the owner's first real `pnpm install` must do** (on a machine that
can write): (1) complete exit 0 non-frozen; (2) add exactly the 9 importer
entries above; (3) then pass `--frozen-lockfile`; (4) frontend Jest still
passes (67/66/7). Until then the graph is verified by the importer check
and by the fact that every gate in §8E runs against the installed
`node_modules` — but **full reproducibility is NOT claimed**.

## §8E — Full test matrix (exact commands + results)

All commands run from the repo root on branch
`muse/frontend-final-blockers` at the final code HEAD `050b5f1` (except
where a run is explicitly labelled with its HEAD). `pnpm` is the
`~/workspace/bin` shim (9.0.0); Node v24.22.1. One heavy task at a time;
no lint/build ran in parallel with a full Jest run. The demo DB
(`nest_browser_check`) was dropped before the API Jest run and the E2E
runs (scratch-DB guard) and re-seeded afterwards; the demo is left running
and seeded at the end of this mission.

| Gate | Exact command | Result |
|---|---|---|
| Frontend Jest — storefront | `apps/storefront/node_modules/.bin/jest --config apps/storefront/jest.config.mjs` | **exit 0 — 11 suites, 67 tests, 0 failed** (expect 67 ✓) |
| Frontend Jest — admin | `apps/admin/node_modules/.bin/jest --config apps/admin/jest.config.mjs` | **exit 0 — 8 suites, 66 tests, 0 failed** (expect 66 ✓) |
| Frontend Jest — types | `apps/api/node_modules/.bin/jest --config packages/types/jest.config.mjs` | **exit 0 — 1 suite, 7 tests, 0 failed** (expect 7 ✓) |
| API Jest | `source ~/workspace/mongo-test/jest-env.sh && pnpm --filter api test` | **exit 0 — 77/78 suites passed (1 skipped), 1517/1532 tests passed (15 skipped), 0 failed, 533.7 s.** Identical to the session-9 baseline |
| Storefront type-check | `pnpm --filter storefront type-check` | **exit 0** |
| Admin type-check | `pnpm --filter admin type-check` | **exit 0** |
| `@nest/ui` type-check | `pnpm --filter @nest/ui exec tsc --noEmit` | **exit 0** |
| `@nest/types` type-check | `pnpm --filter @nest/types type-check` | **exit 0** |
| `@nest/config` type-check | `pnpm --filter @nest/config type-check` | **exit 0** |
| Storefront lint | `pnpm --filter storefront lint` | **exit 0, 14 warnings, 0 errors** (audit baseline) |
| Admin lint | `pnpm --filter admin lint` | **exit 0, 10 warnings, 0 errors** (audit baseline) |
| Storefront production build | `NODE_ENV=production pnpm --filter storefront build` | **exit 0** (all routes; `/blog`, `/products/[slug]`, `/cart`, `/wishlist` included) |
| Admin production build | `NODE_ENV=production pnpm --filter admin build` | **exit 0** (all routes; no `loading.tsx` chunks in the output — the three files are gone) |
| API build | `pnpm --filter api build` | **exit 0** |
| Storefront E2E — run 1 (HEAD `115f3e2`) | `pnpm --filter storefront test:e2e` | **exit 1 — 102 passed, 1 failed, 2 skipped (serial cascade), 12.8 m.** The 1 failure is the `guest-cart-journey:398` flake (see below); the 2 skipped are the serial-file cascade after it |
| Storefront E2E — isolated re-run of the failing test | `playwright test e2e/guest-cart-journey.spec.ts --grep "INTERRUPTED"` | **exit 0 — 1 passed (1.2 m)** |
| Storefront E2E — run 2 (full, HEAD `050b5f1`) | `pnpm --filter storefront test:e2e` | **exit 0 — 105 passed, 0 failed, 11.9 m** |
| Admin E2E main — run 1 (HEAD `115f3e2`) | `pnpm --filter admin test:e2e:main` | **exit 1 — 32 passed, 1 failed, 4.4 m.** The 1 failure is `admin-session-renewal.spec.ts:170` (see below) |
| Admin E2E main — isolated `:170` re-run (before fix) | `playwright test e2e/admin-session-renewal.spec.ts --grep "does not leave a dead session"` | **exit 1 — 1 failed**, same `toBeFalsy` failure (`Received: "not.a.valid.token"`) |
| Admin E2E main — isolated `:170` re-run (after fix) | same command | **exit 0 — 1 passed (41.9 s)** |
| Admin E2E main — run 2 (full, HEAD `050b5f1`) | `pnpm --filter admin test:e2e:main` | **exit 0 — 33 passed, 0 failed, 4.2 m** |
| Admin E2E unreachable — attempt 1 | `pnpm --filter admin test:e2e:unreachable-api` | **exit 1 — did not start.** The scratch-DB guard refused (`Test server contains non-test databases`): the manual API run for the `:170` probe had recreated the empty `nest_browser_check` DB. Environmental, not a product failure; the DB was dropped and the run repeated |
| Admin E2E unreachable — attempt 2 | same command | **exit 0 — 4 passed, 0 failed, 1.1 m** |
| Axe a11y sweep | `node axe-all-routes.mjs` (26 route/state combos, desktop + mobile) | **exit 0 — 0 violation rules on all 26** |
| Runtime smoke | curl checks after the demo rebuild (see §8E detail below) | all routes as expected |
| Overflow (360px) | `QA_BASE_URL=http://127.0.0.1:3000 node e2e/qa/overflow.mjs / 360` and `/products 360` | **scrollWidth 360 = viewport on both** (exit 0). The only wider elements are inside the brands marquee (`section.overflow-hidden` > `div.marquee-track`), an animated strip intentionally wider than the viewport and clipped by its ancestor — it does not cause page-level horizontal scroll |

**The two failures encountered in this mission, and what they were.**

1. **Storefront `guest-cart-journey.spec.ts:398` — "a merge INTERRUPTED
   part-way and retried does not double anything" (run 1 only).** Expected
   server cart `{product: 5}`, got `{product: 7}`. Cause: a **timing flake
   in the test's own race**, not a regression — no code in its path changed
   between the 105/0 Blocker B run and this run (merge code last touched in
   `f65e5b4`), and the test passes in isolation and in a full re-run
   (105/0). Mechanism (from the code's own comments in
   `merge-guest-cart.ts`): the merge's in-flight guard is per module
   evaluation, and the dev bundler can evaluate the module twice; two
   concurrent invocations can race so the second plans against a cart the
   first one's apply already wrote (3 + 2, then 5 + 2 = 7). The test's abort
   rule only kills applies carrying `"quantity":5`, so a re-planned 7 is
   not aborted. Not fixed and not weakened in this mission — a real fix
   belongs to the merge concurrency design (cross-evaluation guard), which
   is out of scope for a blockers/sign-off phase. Recorded here so the
   flake is not mistaken for green-by-luck: run 1 failed on it, run 2
   passed.
2. **Admin `admin-session-renewal.spec.ts:170` — "does not leave a dead
   session in the browser" (run 1 only).** `expect(cookieValue(page,
   REFRESH_COOKIE)).toBeFalsy()` received `"not.a.valid.token"`. Cause: a
   **test race, exposed by Blocker A** (see §8B side effect). The spec read
   the jar immediately after `goto('/orders')`, but the cookie deletion
   happens in the renewal route, which the browser reaches only after the
   client-side redirect — the dashboard shell streams first, so the
   redirect is a flight instruction and the renewal round trip runs after
   `goto` resolved. The product code is correct: a direct request to the
   renewal route with the broken cookies returns 303 to `/admin/login`
   carrying proper deletions for both session cookies (empty value,
   `Path=/`, `Max-Age=0`, HttpOnly, SameSite=lax — measured by curl in
   this mission), and the sibling "goes to sign-in" test, which waits for
   the URL, passes. The code path is byte-identical to the base `ae0e27f`
   (`session.ts`, renew route, `renewal.ts` unchanged; `identity.ts` only
   gained the `cache()` wrap). **Fixed minimally in `050b5f1`:** await the
   login URL before the cookie assertion, exactly as the sibling test
   does. The assertion itself is unchanged — nothing is weakened. Full
   main re-run after the fix: 33/0.

**Smoke detail (production builds, demo re-seeded — 60 products, orders
`NE-20261128-0004`/`-0005`).** Home 200, `/products` 200, PDP
`/products/esp32-devkit-v1` 200 (renders server `formatted`: `280.00 EGP`
/ `325.00 EGP`), `/cart` 200, `/wishlist` 200, `/contact` 200,
`/search?q=esp32` 200, `/blog` 200 (body contains "blog is currently
unavailable"), `/blog/does-not-exist` 200 (unavailable state, not 404 —
the slug page fails soft the same way), `/account/orders` 307 (login
redirect, correct), `/admin` 200, `/admin/login` 200, API health
`{"status":"ok"}`, **60 products**. Also measured in smoke: unauthenticated
`GET /admin` carries **no `Content-Security-Policy` header** (the proxy
gap — see §8A and `MUSE_FRONTEND_SECURITY_DECISIONS.md`); `/admin/orders`
307s with the header present. No temp debugging code remains
(`debugger`: none; the only `console.log` in app source is the storefront
logger's own output switch). Working tree: only the `:170` spec change
(now committed as `050b5f1`); `test-results/` dirs are git-ignored.

## §8F — Final architecture assessment

Scores are given only where this mission (or the verification it builds on)
measured something. Where a number is the audit's own estimate with no
objective re-measurement, it is labelled **estimate** and the audit's
number is carried, not improved. Nothing here inflates the audit's
6.5→8 / 6→7.5.

| Dimension | Evidence (measured in this mission / verification) | Score |
|---|---|---|
| **Maintainability** | Dead code with zero callers removed (9 `ui` modules, 4 home components, 5 admin exports, dead actions, duplicate schemas); one shared money module, one debounce hook (5 copies deleted), shared `Stat`/`Chip`/field classes, `SectionHeading`, `category-tree.ts`. Against: two `lib/api/types.ts` copies remain (migration, F-SH-01 remainder); token unification untouched (850 + 1,234 lines of `globals.css`, values drifted); remaining unchecked `as` casts (F-08, documented). No objective re-measurement exists, so the audit's number is carried as-is | **8/10 — audit estimate, NOT re-measured** (from 6.5) |
| **Scalability** | Per-request `cache()` dedup measured at runtime: exactly 1 `GET /auth/me` per admin navigation (counting proxy), 1 `GET /products/:slug` per PDP view; catalogue `force-dynamic` removed from 5 pages with data caches applying; sitemap in concurrent batches of 5; checkout/blog fetches parallelised. Ceilings: wishlist has no server endpoint until Phase 8; coupons/reviews still Supabase-direct (D-08); no load test was run on the frontend in this mission | **7.5/10 — audit estimate, NOT re-measured** (from 6) |
| **Type safety** | **Measured:** 5/5 type-check gates exit 0 (storefront, admin, `@nest/ui`, `@nest/types`, `@nest/config`); admin `any`: 20 → 0 (verified by count); 51 strictness errors fixed with zero suppressions (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`); no `as unknown as`, no `@ts-ignore`. Qualification: unchecked `as` casts remain (`formData.get(...) as string`, `as 'percentage' \| 'fixed'`) — F-08 — so "type-safe" needs that qualification; contract transcription reconciled against live OpenAPI (F-SH-01) | **Strong — measured.** 9/10 on the gates; the remaining point is the F-08 casts |
| **Component architecture** | God components split where measured (`OrderDetail` 847→635, `CouponsTable` 560→423); `ProductForm` (818 lines) NOT split — the measured hot spot was its two editors, now `memo()`-wrapped (12→2 renders per 5 keystrokes, Playwright probe); rejected splits each carry a reason in the log (generic `TaxonomyManager<T>`, merged cart-line renderer, full `ProductRail`, shared `TableShell`). Rails are server components except `CategoryGrid`/`HeroBanner` (still client, with reasons). No new component-count metric was taken in this mission | **Good — evidence-based, no number claimed.** The splits that happened are the ones a probe justified; the ones that didn't are documented, not skipped |
| **State management** | Two contexts (`Viewer`, `Cart`), three Zustand stores, URL state for filters/sort/pagination; no new store library. Server state stays on the server (initial cart server-rendered; `readViewer`/`readIdentity`/`findProduct` `cache()`d). Documented limits: guest cart still paints empty first (SF-F-02 — server can't see `localStorage`); narrow selectors fixed the whole-store re-render issue (SF-F-04); wishlist gates on hydration | **Good — evidence-based, no number claimed** |
| **Server / client boundaries** | `server-only` enforced (storefront `lib/supabase.ts` + `lib/services.ts`; admin client already had it); no secrets client-side (only client-baked URL is `NEXT_PUBLIC_MEDIA_BASE_URL`); API calls server-only; theme via `nest-theme` cookie read server-side (plain HTML on every render path, after two failed mechanisms were measured and discarded). The one boundary the mission did NOT move: the blog's Supabase layer and the admin's Supabase-direct coupon/review actions (D-07/D-08) | **Strong — measured by the boundary checks in verification §2/§5** |
| **Accessibility** | **Measured:** axe sweep re-run in this mission — **26 route/state combos (desktop + mobile), 0 violation rules, exit 0**. Theme toggle, 44px touch targets (e2e-pinned), 360px overflow re-checked in this mission (scrollWidth 360 = viewport on `/` and `/products`) | **Strong — measured.** 0 axe violations across the sweep |
| **Performance** | **Measured (verification, not re-run in this mission):** `ProductForm` editors 12→2 renders per 5 keystrokes; PDP fetch 2→1; admin identity 2–3→1 per navigation; home first paint 2 sequential → 1 `Promise.all`. No frontend load test or bundle-size comparison was run in this mission, and the production builds were not profiled — so no latency/throughput number is claimed here | **Improved — measured at the fetch/render level; no end-to-end perf number claimed** |
| **Testability** | **Measured:** 140 frontend Jest tests (67 + 66 + 7, all passing), 142 E2E tests (105 storefront + 33 main + 4 unreachable, all passing at final HEAD), API Jest 1517 passing. The regression net added by verification (126 tests) plus the 12 blog tests and the loading-fallback spec pin the blockers' changes. Against: one known flaky E2E test (`guest-cart-journey:398`, run-1 failure / run-2 pass — see §8E); the run-level base E2E comparison is still not executed (static evidence only); `pnpm install` itself is unverified (Blocker C) | **Strong — measured.** The suite is the safety net and it is green; the flake and the install gap are the honest deductions |
| **Security** | **Measured:** CSP policy text byte-identical to base; `strict-dynamic` + nonces intact after Blocker A (no weakening — approach A); no secrets client-side; `RolesGuard` on every `admin/*` API route; renewal route refuses open redirects (e2e-pinned); sign-out revokes the refresh token server-side (e2e-pinned). **Open:** the `/admin` proxy gap (no CSP header, no guard redirect on the basePath root — see §8A); Phase 8 (D-08/F-AD-01): coupon/review reads+writes still go through the anon-key Supabase client (RLS is the only authorisation boundary) and are **unaudited** while the UI implies they are (`logAdminAction` refuses every write for API admins); hard deletes with no soft-delete/restore behind a native `confirm()` | **Improved but not clean — measured.** The CSP is resolved without weakening; D-08 and the `/admin` gap are the remaining items, both recorded, neither hidden |

## §8G — Git evidence

- **Base SHA:** `ae0e27f` (HEAD of `muse/autonomous-hardening`; tree
  identical to `phase-1-2-overnight` tip `5a1fd5c`).
- **Starting SHA (this mission):** code HEAD `9146965`, docs HEAD `1bc050c`.
- **Final HEAD (code):** `050b5f1` — "test(admin): wait for the renewal
  chain before asserting the dead cookie is gone (:170)".
- **Final HEAD (docs):** the commit adding this report, the verification
  record, the security-decisions note, and the reconciliation edits (see
  `git log --oneline -1` on this branch; the exact hash is recorded in the
  mission's final report to the parent agent). Code and docs HEADs are kept
  distinct deliberately, following the verification mission's convention.
- **Commits created on this branch in this mission:**
  - `1c2ed9a` — Blocker A: replace admin `loading.tsx` chunks with a layout
    `Suspense` fallback (7 files, +184/−10)
  - `115f3e2` — Blocker B: blog renders an honest unavailable state instead
    of 500 when Supabase is unconfigured (11 files, +570/−20)
  - `050b5f1` — `:170` test-race fix (1 file, +15/−0)
  - *(docs commit)* — this report + verification record + security-decisions
    note + engineering-report reconciliation note + D-14/F-AD-11 updates
- **Files changed in this mission (code):** 17 files across the three code
  commits (7 + 11 − 1 overlap in the docs files is 0 — the two blocker
  commits touch disjoint code; the D-14/F-AD-11 doc updates ride in the
  docs commit). Full list: `git diff 1bc050c <final-code-HEAD> --name-only`.
- **Diff summary vs base (`git diff --stat ae0e27f HEAD` at the docs HEAD):**
  **196 files changed, +9,556/−2,599** (at code HEAD `9146965` it was 180
  files, +7,389/−2,581; this mission: 17 code files + 3 new reports +
  3 reconciled records).
- **Working-tree status at sign-off:** clean except the intentionally
  untracked `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` (frozen PR handoff —
  never staged, committed, or discarded) and `apps/mobile/` (Flutter — out
  of scope, never staged). `test-results/` directories are git-ignored.
  `pnpm-lock.yaml` unmodified in this mission (sha256 `5cfdc18a…111df`).
- **Protected branches untouched:** verified by `git log` — `main`,
  `phase-1-2-overnight`, `flutter-app`, and
  `muse/frontend-architecture-hardening` show no commits from this mission
  (see verification record §7). No push, merge, deploy, rebase, amend, or
  history rewrite was performed at any point.
