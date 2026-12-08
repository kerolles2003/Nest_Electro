# Deferred Owner Decisions — Nest Electro

Decisions that belong to the owner alone. During autonomous missions these are
recorded here with a safe, reversible default applied, and work continues on
everything independent of them. Nothing in this file is an approval; it is a
register of what is waiting.

Last updated: 2026-11-22 (autonomous hardening mission).

---

## D-01 — Cloudinary account (production media provider)

- **Question:** Create the Cloudinary account (project decision D-4) and provide its credentials for production configuration?
- **Why it matters:** Production media storage depends on it. The local disk provider is a development bridge and is refused in production by configuration validation.
- **Options:** (a) Create the account and hand over credentials via a secure channel; (b) choose a different production provider (would reopen the adapter decision).
- **Safest temporary behavior:** Local provider in dev/demo only; production refuses `MEDIA_PROVIDER=local`/`memory`. Nothing is uploaded anywhere.
- **Work that continues:** All media pipeline code, tests, and the local adapter are complete and verified.
- **Blocks:** Production only. Not dev, not staging (with the media caveat).

## D-02 — Real manual-payment receiving details

- **Question:** What are the real Wallet number, InstaPay address, and WhatsApp number customers should send transfers and evidence to?
- **Why it matters:** These are business facts only the owner possesses. They are shown to customers at checkout (`MANUAL_PAYMENT_WALLET_NUMBER`, `MANUAL_PAYMENT_INSTAPAY_ADDRESS`, `MANUAL_PAYMENT_WHATSAPP_NUMBER`).
- **Options:** Provide the real values for production env configuration.
- **Safest temporary behavior:** Unset in every committed file; an unconfigured method is simply not offered to customers. Demo uses obvious placeholder fixtures.
- **Work that continues:** The entire verification workflow is implemented and adversarially tested with fixtures.
- **Blocks:** Production only (real prepayment cannot be offered without them).

## D-03 — Authorized payment verifiers

- **Question:** Which admin accounts are authorized to approve/reject payment evidence?
- **Why it matters:** Verification must be attributable; the verifier list is a business control, and Segregation of Duties (PAY-1) already prevents self-approval.
- **Options:** Name the verifier accounts/roles for production.
- **Safest temporary behavior:** Any admin may verify others' orders; nobody may verify their own (enforced and audited).
- **Work that continues:** Everything; SoD is already enforced.
- **Blocks:** Production readiness sign-off, not development.

## D-04 — Shipping rate table (open parts of D04/D05)

- **Question:** Confirm the production shipping rate table (governorate rates, free-shipping thresholds, any exceptions).
- **Why it matters:** Rates are money-facing business facts; inventing them would mischarge real customers.
- **Options:** Approve the seeded table as-is, or provide corrections.
- **Safest temporary behavior:** Existing seeded rates preserved unchanged; no rate was invented or altered by any mission.
- **Work that continues:** Shipping code, guards, and tests are complete against the seeded table.
- **Blocks:** Production only.

## D-05 — Policy texts

- **Question:** Provide/approve the store's returns, privacy, and terms texts.
- **Why it matters:** Legal/customer-facing content is the owner's to state.
- **Options:** Supply texts, or approve drafting for review.
- **Safest temporary behavior:** No policy text invented by engineering.
- **Work that continues:** Everything else.
- **Blocks:** Production storefront completeness, not development.

## D-06 — Public contact channel (D16)

- **Question:** What is the store's public contact channel (the contact form currently has no real destination)?
- **Why it matters:** The storefront contact form was found to be non-functional (F17); wiring it needs a real destination owned by the business.
- **Options:** A monitored email inbox, the WhatsApp number from D-02, or both.
- **Safest temporary behavior:** Form stays visibly non-committal rather than pretending to deliver messages into a void.
- **Work that continues:** Everything else.
- **Blocks:** Production storefront completeness.

## D-07 — Blog behaviour when Supabase is unconfigured (ADV-3)

- **Question:** Should the storefront blog fail soft (like the admin coupons/reviews pages now do) when Supabase is unconfigured, keep failing hard, or be removed from navigation?
- **Why it matters:** Today `/blog` returns 500 in that configuration while sibling legacy pages render an honest "not live" state. It is a product call about what visitors should see.
- **Options:** (a) Fail-soft with an honest notice (the session-8 audit's recommendation, for symmetry); (b) keep as-is; (c) hide the blog until its domain is built.
- **Safest temporary behavior:** No change made autonomously; current behaviour preserved.
- **Work that continues:** Everything; the blog is outside the commerce scope.
- **Blocks:** Nothing for dev/staging; a known storefront wart for production.
- **Update — Blocker B, 2026-11-28 (`muse/frontend-final-blockers`):** option (a)
  was implemented as the interim behaviour, not as a decision on the blog
  model: when Supabase is unconfigured (or a blog query fails), `/blog` and
  `/blog/[slug]` now answer 200 with an honest "blog currently unavailable"
  notice (`BlogUnavailable`) instead of a 500 — no fake posts, no silent
  empty list, and the failure is logged server-side. The underlying question
  above is STILL OPEN: whether the blog gets a real model in the API, a
  configured Supabase project, or is removed from navigation. The fail-soft
  decides none of that; it only stops the unconfigured state from looking
  like a server error. `e2e/blog-unavailable.spec.ts` pins the unconfigured
  behaviour and must be replaced by a live-blog spec if Supabase is ever
  configured for e2e.

## D-08 — Phase-8 domains (coupons, reviews) scope

- **Question:** When are coupons and reviews scheduled as real backend domains (PLAN.md §22, D-5)?
- **Why it matters:** Their admin screens still read/write Supabase and render a "domain not live" notice; the API has no model for either. Building them is a product phase, not a fix.
- **Options:** Schedule the phase, or formally defer.
- **Safest temporary behavior:** Pages render honestly (crash fixed in session 8); no backend invented.
- **Work that continues:** Everything in commerce scope.
- **Blocks:** Production completeness for those two features only.
- **Frontend audit note (F-AD-01, P0 — 2026-11-27):** the migration is also a
  security fix, not just a feature: until it lands, (a) all coupon/review
  reads and writes go through the anon-key Supabase client, so Row-Level
  Security is the only authorization boundary — the API's `RolesGuard`
  never sees them; (b) `logAdminAction()` refuses every write for API
  admins (Mongo ObjectId vs the `admin_audit_logs.admin_id` foreign key),
  so coupon create/update/toggle/delete and review moderate/delete are
  **unaudited** while the UI implies they are — the skip is loud (one
  warning per process, attributable to the acting admin) but the trail
  is still empty; (c) deletes are hard deletes with no soft-delete or
  restore, guarded only by a native `confirm()`. The migration path:
  build the two domains in the NestJS API like every other domain
  (coupon/review models, admin endpoints behind `RolesGuard`, audit
  through the API's actor recording), then point the admin screens at
  the API and delete the Supabase-direct actions. Frontend-only
  compensating steps are done (typed queries, F-SH-10); nothing further
  can be fixed from the frontend.

## D-09 — Orphan media files (384 files, ~478 MB — remeasured 2026-11-22)

- **Question:** Delete the orphan files on local media disk that have no live ledger row, or retain them?
- **Why it matters:** They are not servable (the ledger gate refuses them — verified live), so they are pure disk usage; but deletion is destructive and was never authorized.
- **Measured 2026-11-22 (autonomous mission, `pnpm --filter api media:reconcile` against the demo environment):** 444 files on disk, 60 matched to live ledger rows, **384 on disk only totalling 501,279,722 bytes**, 0 live rows missing a file. Session 8 measured 84 files / 104.3 MB; repeated demo rebuilds since then grew the count — every rebuild uploads fresh copies and orphans the previous set.
- **Options:** (a) Authorize deletion after reviewing the reconciliation report; (b) keep them.
- **Safest temporary behavior:** Nothing deleted. The report-only reconciliation tool is built and prints the exact list on demand.
- **Work that continues:** Everything.
- **Blocks:** Nothing.

## D-10 — Push the reviewed branch and open the PR

- **Question:** Push `muse/full-admin-redesign-product-catalog` (HEAD `d9454e4`, independently reviewed: APPROVED) from an authenticated machine, so the PR can be opened?
- **Why it matters:** The sandbox has no GitHub git credentials and SSH egress is blocked by the network proxy; the connector cannot reproduce exact commit SHAs. Bundle v6 (`~/workspace/nest-electro-muse-full-admin-redesign-product-catalog-v6.bundle`) reproduces `d9454e4` exactly and a ready-to-paste PR body is saved.
- **Options:** (a) Fetch from the bundle and push (two commands); (b) leave the branch local.
- **Safest temporary behavior:** Branch preserved locally; nothing pushed, no history rewritten.
- **Work that continues:** All local engineering (this mission's branch `muse/autonomous-hardening` is stacked on `d9454e4`).
- **Blocks:** Code review on GitHub and merging; not local development.

## D-11 — Dependency audit (`pnpm audit`)

- **Question:** Run and triage `pnpm audit` on a networked machine?
- **Why it matters:** The sandbox proxy blocks the audit endpoint, so dependency vulnerability status is unknown.
- **Options:** Run it on the owner's machine and share results, or accept the gap for now.
- **Safest temporary behavior:** No dependency changed blind; the lockfile
  was first changed by the frontend-architecture mission (F-SH-11,
  2026-11-27 — aligned `@supabase/ssr`, dropped unused deps; see
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`), verified by an importer-vs-manifest
  script because `pnpm install` cannot chown in the sandbox.
- **Work that continues:** Everything.
- **Blocks:** Production readiness sign-off.

## D-12 — Playwright in CI

- **Question:** Add the browser test suites to CI?
- **Why it matters:** Browser coverage currently runs locally only; CI would catch storefront/admin regressions on every PR.
- **Options:** (a) Add a CI workflow; (b) keep local-only.
- **Safest temporary behavior:** Local browser verification continues (used by every mission).
- **Work that continues:** Everything.
- **Blocks:** Nothing; a quality-hardening opportunity.

## D-13 — Dark-mode scope: storefront dark primary + admin dark mode (F-SH-09)

- **Question:** (1) In dark mode, should the storefront's primary stay
  crimson (`#cf3549`, the brand colour) or switch to cyan (`#00d4ff`,
  the current `.dark` value in `apps/storefront/src/app/globals.css`)?
  (2) Should the admin get a dark mode, or is it explicitly light-only?
- **Why it matters:** dark mode currently flips the brand colour to a
  second, undocumented hue, and half the product (admin) cannot be used
  in dark mode at all. The shared `Toast` is already dark-safe
  (theme tokens, F-SH-13) and the theme no longer flashes on load
  (cookie-read server render, F-SF-11) — what remains is the colour decision
  and the admin scope.
- **Options:** (1a) Keep crimson in both modes (one brand colour);
  (1b) keep the cyan dark primary (a deliberate second brand accent —
  needs documenting if chosen). (2a) Add the same `.dark` block to the
  admin; (2b) record "admin is light-only" and leave it.
- **Safest temporary behavior:** Nothing changes — storefront dark mode
  works as today (cyan primary), admin stays light-only. No code
  assumes an answer.
- **Work that continues:** Everything.
- **Blocks:** Dark-mode consistency only.

## D-14 — Admin CSP blocks Next.js's own `loading.tsx` chunks; sign-out menu never opens (F-AD-11)

- **Question:** How should the admin's Content Security Policy change so
  Next.js's dynamically-loaded `loading.tsx` chunks are allowed — drop
  `'strict-dynamic'`, add the chunks' hashes, or change how the nonce
  propagates to dynamic scripts?
- **Why it matters:** with `'strict-dynamic'` in
  `script-src`, the browser blocks the admin's `loading.tsx` chunks
  (they carry no nonce) on every client-side navigation, logging a CSP
  violation; the loading skeletons never render, and the sign-out menu
  never opens in the e2e's conditions (its button times out after the
  admin-name click). The admin e2e suite fails 20/33 on this one
  defect (18 CSP console-errors + 2 sign-out timeouts). The storefront
  passes under the SAME shared policy, so the mechanism is
  admin-specific, not the policy text.
- **Options:** (a) Drop `'strict-dynamic'` (then `'self'` allowlists the
  chunks — weakest CSP, needs a security review); (b) allow the chunks
  by hash (brittle across builds); (c) make Next.js propagate the nonce
  to dynamic scripts (the framework's intended path — needs
  investigation into why it works for the storefront and not the
  admin); (d) accept the violations (loading skeletons stay broken in
  the admin).
- **Safest temporary behavior:** Nothing changes — the admin works
  (pages render; the violations are console errors and missing loading
  states, not failed navigations), and the storefront is unaffected.
- **Work that continues:** Everything except the admin e2e suite going
  green.
- **Blocks:** Admin e2e green; admin loading skeletons; the sign-out
  menu in the e2e's conditions.
- **Evidence:** reproduced identically on the base `ae0e27f` in a scratch
  worktree (orders queue spec + sign-out spec), so this predates the
  frontend-architecture mission; the policy text is byte-identical to
  the base.
- **RESOLVED 2026-11-28 (Blocker A, branch `muse/frontend-final-blockers`,
  no owner security decision needed — the policy text is untouched).**
  The three `loading.tsx` files were deleted and the loading UI moved
  into the dashboard layout as a `Suspense` boundary around `{children}`
  with a `LoadingState` fallback (a module that already ships in the
  shell's shared chunk, so no new script is ever loaded for it). The
  mechanism was verified, not assumed: the dev renderer emits the
  loading chunks' `<script>` tags through React's preinit path WITHOUT
  the request nonce, and neither a static import of the boundaries into
  the shell's client graph nor rendering them there moves the tags into
  the nonce-bearing script set (both tried and measured; in the
  production build the hoist DID put them in the entry chunks, but the
  e2e suite runs in dev, where the tags stayed nonce-less).
  `__webpack_nonce__` was refuted too: Next 16 builds and serves with
  Turbopack, whose browser runtime has no nonce hook (zero occurrences
  of "nonce" in the served runtime chunk; its loader sets only `src`).
  Admin e2e after the fix: main 32 passed / 1 failed, unreachable 4
  passed / 0 failed. The 1 remaining main failure
  (`admin-session-renewal.spec.ts:170`, dead refresh cookie not cleared)
  is PRE-EXISTING — it fails identically on the baseline (verified by a
  full baseline re-run, 15/18, where its body error is the same
  `toBeFalsy` failure) — and is a separate session-renewal defect, not
  a CSP effect.
- **Update — `:170` FIXED 2026-11-28 (final phase, `050b5f1`).** The
  "pre-existing defect" reading was wrong: the failure was a **test race**,
  not a product defect. The spec read the cookie jar immediately after
  `goto('/orders')`, but the deletion happens in the renewal route, which
  the browser reaches only after the client-side redirect (the dashboard
  shell streams first through the `Suspense` boundary from Blocker A), so
  the assertion raced the redirect. Proven by direct probe: the renewal
  route returns 303 to `/admin/login` with proper `Max-Age=0` deletions
  for both session cookies. The clearing code path is byte-identical to
  the base (only the `cache()` wrap in `identity.ts` differs). Fix: await
  the login URL before the cookie assertion, as the sibling test already
  does; the assertion is unchanged. Admin E2E main after the fix: **33
  passed / 0 failed**. Full investigation:
  `MUSE_FRONTEND_FINAL_VERIFICATION.md` §3.
- Two adjacent pre-existing findings, found while verifying and NOT fixed
  here: (1) the proxy never runs for the basePath root, so `GET /admin`
  is served with NO `Content-Security-Policy` header and no
  navigation-guard redirect (unauthenticated `curl /admin` returns 200;
  every other dashboard route carries the header) — re-measured in the
  final phase (dev and production builds) and recorded as the open item
  in `MUSE_FRONTEND_SECURITY_DECISIONS.md`; (2) the `__webpack_nonce__` /
  hoist dead-ends above, for the record.
