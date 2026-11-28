# Frontend Final Verification — Nest Electro (web)

- **Branch:** `muse/frontend-final-blockers`
- **Code HEAD verified:** `050b5f1` (Blocker A `1c2ed9a` + Blocker B
  `115f3e2` + `:170` fix `050b5f1`)
- **Base:** `ae0e27f`
- **Date:** 2026-11-28. No push, merge, deploy, or history rewrite.
- **Note on lost run logs:** a runtime restart during the demo re-seed
  wiped `/tmp`, including the raw E2E logs. Every number below was read off
  the delivered tool outputs before the restart and is reproduced here
  exactly; where a per-file breakdown is given, it was re-derived after
  the restart with `playwright test --list` (which runs nothing) and
  matches the runner's totals (105 storefront, 33 + 4 admin).

This record is the independent verification for the final-blockers mission.
It checks the blockers' fixes, re-runs every gate, and investigates the
two failures encountered. Nothing was weakened to get green: the one test
change in this mission (`:170`) adds a wait for the state the test asserts
about; the assertion itself is unchanged.

## §1 — Gates (exact commands + exit codes)

All commands from the repo root. `pnpm` is the `~/workspace/bin` shim
(9.0.0); Node v24.22.1. The demo DB (`nest_browser_check`) was dropped
before the API Jest run and the E2E runs (scratch-DB guard) and re-seeded
afterwards.

| Gate | Command | Result |
|---|---|---|
| Frontend Jest — storefront | `apps/storefront/node_modules/.bin/jest --config apps/storefront/jest.config.mjs` | **exit 0 — 11 suites, 67 tests, 0 failed** |
| Frontend Jest — admin | `apps/admin/node_modules/.bin/jest --config apps/admin/jest.config.mjs` | **exit 0 — 8 suites, 66 tests, 0 failed** |
| Frontend Jest — types | `apps/api/node_modules/.bin/jest --config packages/types/jest.config.mjs` | **exit 0 — 1 suite, 7 tests, 0 failed** |
| API Jest | `source ~/workspace/mongo-test/jest-env.sh && pnpm --filter api test` | **exit 0 — 77/78 suites (1 skipped), 1517/1532 tests (15 skipped), 0 failed, 533.7 s** |
| Storefront type-check | `pnpm --filter storefront type-check` | **exit 0** |
| Admin type-check | `pnpm --filter admin type-check` | **exit 0** |
| `@nest/ui` type-check | `pnpm --filter @nest/ui exec tsc --noEmit` | **exit 0** |
| `@nest/types` type-check | `pnpm --filter @nest/types type-check` | **exit 0** |
| `@nest/config` type-check | `pnpm --filter @nest/config type-check` | **exit 0** |
| Storefront lint | `pnpm --filter storefront lint` | **exit 0, 14 warnings, 0 errors** |
| Admin lint | `pnpm --filter admin lint` | **exit 0, 10 warnings, 0 errors** |
| Storefront production build | `NODE_ENV=production pnpm --filter storefront build` | **exit 0** |
| Admin production build | `NODE_ENV=production pnpm --filter admin build` | **exit 0** |
| API build | `pnpm --filter api build` | **exit 0** |
| Axe a11y sweep | `node axe-all-routes.mjs` (26 combos) | **exit 0 — 0 violation rules on all 26** |
| Overflow 360px | `QA_BASE_URL=http://127.0.0.1:3000 node e2e/qa/overflow.mjs / 360` and `/products 360` | **exit 0 — scrollWidth 360 = viewport on both** |

No gate was skipped, and no gate failed. The API Jest run is identical
to the session-9 baseline (77/78, 1517/1532, 0 failed).

## §2 — E2E per-test tables

### Storefront — `pnpm --filter storefront test:e2e` (105 tests)

Per-file counts from `playwright test --list` (authoritative; matches the
runner's "Running 105 tests").

| File | Tests | Run 1 (HEAD `115f3e2`) | Run 2 (HEAD `050b5f1`) |
|---|---|---|---|
| `blog-unavailable.spec.ts` | 2 | 2 passed | 2 passed |
| `guest-cart-journey.spec.ts` | 8 | 5 passed, **1 failed** (`:398`), 2 skipped (serial cascade) | 8 passed |
| `guest-cart-login.spec.ts` | 2 | 2 passed | 2 passed |
| `guest-cart-merge.spec.ts` | 19 | 19 passed | 19 passed |
| `hydration-canary.spec.ts` | 2 | 2 passed | 2 passed |
| `not-found.spec.ts` | 7 | 7 passed | 7 passed |
| `purchase-journey.spec.ts` | 2 | 2 passed | 2 passed |
| `qa-layout.spec.ts` | 7 | 7 passed | 7 passed |
| `t1-catalogue.spec.ts` | 20 | 20 passed | 20 passed |
| `t1-chrome.spec.ts` | 4 | 4 passed | 4 passed |
| `t1-taxonomy.spec.ts` | 6 | 6 passed | 6 passed |
| `t2-flip.spec.ts` | 13 | 13 passed | 13 passed |
| `t3-collapse.spec.ts` | 13 | 13 passed | 13 passed |
| **Total** | **105** | **102 passed, 1 failed, 2 skipped — exit 1, 12.8 m** | **105 passed, 0 failed — exit 0, 11.9 m** |

**Run-1 failure:** `guest-cart-journey.spec.ts:398` — "a merge
INTERRUPTED part-way and retried does not double anything":
`expect(serverCart).toEqual({[product.id]: 5})` received `7`. See §4 for
the cause analysis (timing flake in the test's own race; passes in
isolation and on full re-run). The 2 skipped tests are the serial-file
cascade after the failure (`:504` "a merge whose plan was already applied
is not applied twice", `:537` "the merged cart is what the cart PAGE
shows") — they were not run, not failed, and both pass in run 2.

**Isolated re-run of the failing test** (between the two full runs):
`playwright test e2e/guest-cart-journey.spec.ts --grep "INTERRUPTED"` —
**1 passed, exit 0, 1.2 m.**

### Admin main — `pnpm --filter admin test:e2e:main` (33 tests)

| File | Tests | Run 1 (HEAD `115f3e2`) | Run 2 (HEAD `050b5f1`, after `:170` fix) |
|---|---|---|---|
| `admin-auth.spec.ts` | 9 | 9 passed | 9 passed |
| `admin-identity.spec.ts` | 1 | 1 passed | 1 passed |
| `admin-orders.spec.ts` | 11 | 11 passed | 11 passed |
| `admin-session-renewal.spec.ts` | 9 | 8 passed, **1 failed** (`:170`) | 9 passed |
| `hydration-canary.spec.ts` | 3 | 3 passed | 3 passed |
| **Total** | **33** | **32 passed, 1 failed — exit 1, 4.4 m** | **33 passed, 0 failed — exit 0, 4.2 m** |

**Run-1 failure:** `admin-session-renewal.spec.ts:170` — "does not leave
a dead session in the browser": `expect(cookieValue(page,
REFRESH_COOKIE)).toBeFalsy()` received `"not.a.valid.token"`. See §3 for
the full investigation (test race; fixed in `050b5f1`).

**Isolated `:170` re-runs:** before the fix — **1 failed, exit 1** (same
`toBeFalsy` failure); after the fix — **1 passed, exit 0, 41.9 s.**

### Admin unreachable — `pnpm --filter admin test:e2e:unreachable-api` (4 tests)

| File | Tests | Attempt 1 | Attempt 2 |
|---|---|---|---|
| `admin-identity-unreachable.spec.ts` | 4 | did not start (see below) — exit 1 | 4 passed — exit 0, 1.1 m |

**Attempt 1 did not start:** Playwright's webServer failed at
`test-db --ensure-clean` — "Test server contains non-test databases;
shared/developer instances are forbidden." Cause: the manual API run for
the `:170` probe ( §3) had recreated the empty `nest_browser_check` DB.
Environmental, not a product failure. The DB was dropped
(`node drop-db.mjs nest_browser_check`) and the run repeated clean.

## §3 — The `:170` finding (full investigation)

**Test:** `apps/admin/e2e/admin-session-renewal.spec.ts:170`, "a session
that cannot be renewed › does not leave a dead session in the browser".

**Setup:** sign in as the dev admin; overwrite both session cookies
(`nest_admin_at`, `nest_admin_rt`) with the syntactically plausible but
rejected value `not.a.valid.token`; `goto('/admin/orders')`; assert the
refresh cookie is falsy afterwards.

**Observed failure (run 1 and isolated re-run, identical):**
`Error: expect(received).toBeFalsy() — Received: "not.a.valid.token"` at
`spec.ts:180`. The sibling test in the same describe block ("goes to
sign-in rather than looping or crashing", which waits for the URL
`/admin/login$`) passes — so the browser DOES land on the sign-in page;
only the cookie assertion fails.

**Verdict: TEST BUG (race) — not a product defect, not environmental,
and pre-existing in the sense that the code path is unchanged from the
base. It was EXPOSED, not introduced, by Blocker A.**

**Code-path trace (read from source, then measured):**

1. `/orders` renders. The dashboard layout calls `readAdminIdentity()`
   → `readIdentity()` → `readSession()` non-null (cookies present) →
   `GET /auth/me` with the broken access token → 401 `TOKEN_INVALID` →
   outcome `'rejected'`. The page calls `requireAdmin()` → same cached
   outcome → `redirect(renewalUrl('/login'))`, i.e. `/session/renew?next=%2Flogin`.
2. The renewal route (`app/session/renew/route.ts`) marks the renewal
   attempt, reads the session (non-null), calls `renewSession(broken)` →
   the API answers 401 → `null` → **`clearSession()`** → 303 to
   `/admin/login`.
3. `clearSession()` (`lib/api/session.ts`) sets both cookies to `''` with
   `maxAge: 0`, `Path=/`, HttpOnly, SameSite=lax.

**Direct HTTP probe (this mission, admin dev server + demo API):**
`curl --cookie "nest_admin_at=not.a.valid.token;
nest_admin_rt=not.a.valid.token" ".../admin/session/renew?next=%2Flogin"`
returns **303 to `/admin/login`** with three `Set-Cookie` headers:
`nest_admin_at` (empty, `Path=/`, `Max-Age=0`, HttpOnly, SameSite=lax),
`nest_admin_rt` (same), and the `nest_admin_renewed` marker (`Max-Age=30`).
**The deletion works at the HTTP level.** The product code is correct.

**Why the test failed anyway:** the dashboard shell streams first (the
`Suspense` boundary around `{children}` added by Blocker A), so
`requireAdmin()`'s redirect is delivered as a flight instruction and the
browser reaches `/session/renew` only after a client-side redirect — which
runs *after* `page.goto()` has already resolved on the shell's `load`
event. The spec read the cookie jar immediately after `goto`, i.e. before
the chain that deletes the cookie had run. Before Blocker A there was no
`Suspense` boundary, so the redirect threw during the initial render and
the server answered 307 directly — `goto` followed the whole chain at the
HTTP level and the jar was already clean when the test read it. The
Suspense change is correct product behaviour (browsers land on `/login`
identically); it exposed a test that never waited for the state it
asserted about.

**Pre-existing?** The clearing code path is byte-identical to the base
`ae0e27f`: `session.ts`, the renew route, and `renewal.ts` are unchanged
(`git diff ae0e27f HEAD` shows no changes to them); `identity.ts` only
gained the `cache()` wrap, which cannot change a single request's
outcome; `proxy.ts` only changed an import path. The test itself is
unchanged since the handoff commit `bb7c331`. The race was latent in the
test from the start and was masked first by the CSP failures (at HEAD
`9146965` all 7 renewal specs failed on console errors, so the assertion
was never evaluated on its own) and then exposed by Blocker A.

**Fix (`050b5f1`, minimal, no weakening):** await the login URL before
the cookie assertion — `await expect(page).toHaveURL(/\/admin\/login$/)`
— exactly as the sibling test already does, with a comment explaining the
race. The assertion itself is unchanged. Isolated re-run after the fix:
**1 passed**; full main re-run: **33/0**. No product code was touched.

## §4 — The storefront `:398` flake (full analysis)

**Test:** `apps/storefront/e2e/guest-cart-journey.spec.ts:398`, "a merge
INTERRUPTED part-way and retried does not double anything" (serial file;
the 2 tests after it were skipped by the serial cascade in run 1).

**Setup:** server cart holds 3 of a product, guest basket holds 2. A
`page.route` aborts any server-action POST whose body carries the product
id and `"quantity":5` — i.e. it kills the merge's apply (target 5) at the
network layer. The test polls until the frozen plan
`[{productId, quantity: 5}]` is in `localStorage`, unroutes, goes to
`/account/orders` (the retry), and expects the server cart to be `{5}`.

**Observed failure (run 1 only):** server cart was `{7}` — 5 + 2. The
comment in the test itself names the mechanism: "a re-planned merge would
have read 5 and asked for 7." So the retry re-planned instead of
re-applying the frozen targets.

**Verdict: TIMING FLAKE in the test's own race — not a regression, not
fixed, not weakened.**

- No code in the test's path changed between the 105/0 Blocker B run and
  this run: `merge-guest-cart.ts`, `GuestCartMerge.tsx`, and the spec were
  last touched in `f65e5b4` ("make concurrent guest-cart merges converge
  instead of doubling") and `dc6420e`, both long before the blockers.
- The same test passes in isolation (1 passed, 1.2 m) and in a full
  re-run (105/0, 11.9 m) with zero code changes in between. A deterministic
  defect cannot do that.
- Mechanism (documented in `merge-guest-cart.ts` itself): the merge's
  in-flight guard is per module evaluation, and the dev bundler can
  evaluate the module twice in one page; two concurrent invocations can
  race so the second plans against a cart the first one's apply already
  wrote (3 + 2, then 5 + 2 = 7). The test's abort rule only kills applies
  carrying `"quantity":5`, so a re-planned 7 sails through. The race is
  timing-dependent (whether the aborted write lands server-side before the
  second invocation's plan read), which is exactly the observed
  run-to-run difference.
- A real fix belongs to the merge concurrency design (a guard that works
  across module evaluations in dev), which is out of scope for a
  blockers/sign-off phase. Recorded here so the run-1 failure is not
  mistaken for green-by-luck: run 1 failed on it, run 2 passed, and the
  flake is known and reproducible in principle.

## §5 — Smoke, axe, overflow

**Demo rebuild (this mission).** mongod restarted after the runtime
reaped it; DB verified intact first via the API (60 products) — no
re-seed. The demo DB was then dropped for the Jest/E2E guards and
re-seeded with the known sequence: `pnpm seed` (exit 0, 34 products) →
`dev-admin:seed` / `shipping:seed` / `sandbox:seed` (exit 0 each) → API
up → `setup-taxonomy.mjs` (exit 0) → `catalogue:import` (exit 0, 26 rows,
0 skipped — first attempt failed with exit 1 on a relative path, resolved
by passing absolute `--file`/`--profile` paths; the importer resolves
them relative to `apps/api`) → `enrich.mjs` (26/0/0) →
`apply-seed-ar.mjs` (34/13/7) → `attach-images.mjs` (60 attached) →
`place-orders.mjs` (orders `NE-20261128-0004` wallet PENDING_VERIFICATION
and `NE-20261128-0005` COD PENDING; the script then exits 1 on the third
order's `GET /users/me/addresses -> 403`, which is **by design** per the
verification report) → `indexes:sync` (exit 0). Final DB: 60 products,
2 users, 15 categories, 9 brands, 5 orders. A runtime restart interrupted
the seed sequence after `pnpm seed` (SEED-EXIT=0 in the saved log);
mongod was restarted and the remaining seeds re-run — the DB state was
verified before continuing (34 products, 0 users), so nothing was seeded
twice blindly. The demo is left running at the end (mongod + API 3002 +
storefront 3000 + admin 3001, production builds).

**Smoke (production builds, re-seeded demo).** Home 200, `/products` 200,
PDP `/products/esp32-devkit-v1` 200 (renders server `formatted`:
`280.00 EGP` / `325.00 EGP`), `/cart` 200, `/wishlist` 200, `/contact`
200, `/search?q=esp32` 200, `/blog` 200 (body: "blog is currently
unavailable"), `/blog/does-not-exist` 200 (unavailable state, not 404),
`/account/orders` 307 (login redirect), `/admin` 200, `/admin/login` 200,
API health `{"status":"ok"}`, **60 products**.

**Axe.** `node axe-all-routes.mjs` — 26 route/state combos (12 admin
routes + product edit + order detail + storefront home/products/detail/
cart/category/search, desktop + mobile, inventory Low/Out-of-stock
states): **0 violation rules on all 26, exit 0.**

**Overflow (360px).** `/` and `/products`: **scrollWidth 360 = viewport
360** on both. The only wider elements reported are inside the brands
marquee (`section.overflow-hidden` > `div.marquee-track`), an animated
strip intentionally wider than the viewport and clipped by its ancestor —
no page-level horizontal scroll.

**Temp code / tree hygiene.** No `debugger` statements; the only
`console.log` in app source is the storefront logger's own output switch.
Working tree at sign-off: only the `:170` spec change (committed as
`050b5f1`); `test-results/` git-ignored; `pnpm-lock.yaml` unmodified.

## §6 — Base comparison status

**Run-level base E2E comparison: NOT executed — retained limitation.**
The verification report (§4) records that the scratch-worktree setup was
flagged by a system execution-risk check and needs the user's go-ahead.
This mission did **not** re-attempt the worktree: the task permits only a
clean `git worktree add` of `ae0e27f` with no `node_modules` copying and
no commands inside beyond a static file diff — and that static diff is
already fully available via `git diff ae0e27f HEAD`, which this mission
re-ran for every relevant file. A worktree would add no evidence beyond
what `git diff` already shows, so it was not attempted; the flagged
scratch worktree at `~/workspace/audits/Nest_Electro_base-ae0e27f`
(950 MB) was not touched (its removal is the owner's decision).

**Static base→branch evidence (re-verified in this mission):**

| Failing / changed area | Base→branch change to its code path? | Conclusion |
|---|---|---|
| Admin CSP loading chunks | CSP policy text byte-identical (only a return-type annotation); the three `loading.tsx` files deleted by Blocker A (the fix itself) | Pre-existing defect, fixed without a policy change |
| `/blog` 500 | `blog/page.tsx` + `blog/[slug]/page.tsx` fail-soft (Blocker B); `supabase.ts` gains `isSupabaseConfigured()`; base throws inside `createServerClient` for the same missing env | Same 500 outcome on base; pre-existing, fixed |
| `:170` dead cookie | `session.ts`, renew route, `renewal.ts` unchanged; `identity.ts` only `cache()` wrap; spec unchanged until `050b5f1` | Latent test race, exposed by Blocker A's Suspense boundary; fixed by waiting for the chain |
| Storefront `:398` flake | Merge code + spec untouched since `f65e5b4`/`dc6420e` | Timing race, no branch change involved |
| Dependency graph | Lockfile diff vs base is the audit's F-SH-11 hand-edit only; 9 importer entries missing (test devDeps) | Graph unchanged by the blockers except the test devDeps |

## §7 — Git evidence (final)

- **Base:** `ae0e27f`. **Mission start:** code `9146965`, docs `1bc050c`.
- **Final code HEAD:** `050b5f1`. **Docs HEAD:** the commit adding this
  record and the blockers report (see `git log`).
- **Commits on this branch in this mission:** `1c2ed9a` (Blocker A),
  `115f3e2` (Blocker B), `050b5f1` (`:170` fix), plus the docs commit.
- **Diff vs base at the docs HEAD:** `git diff --stat ae0e27f HEAD` —
  **196 files, +9,556/−2,599** (at `9146965`: 180 files, +7,389/−2,581;
  this mission: 17 code files + 3 new reports + 3 reconciled records).
- **Protected branches:** `git log` on `main`, `phase-1-2-overnight`,
  `flutter-app`, and `muse/frontend-architecture-hardening` shows no
  commits from this mission. No push, merge, deploy, rebase, amend, or
  history rewrite.
- **Working tree at sign-off:** clean except the intentionally untracked
  `MUSE_FINAL_GITHUB_HANDOFF_REVIEW.md` and `apps/mobile/`.
