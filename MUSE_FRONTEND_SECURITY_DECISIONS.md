# Frontend Security Decisions — Nest Electro (web)

- **Branch:** `muse/frontend-final-blockers`, code HEAD `050b5f1`
- **Date:** 2026-11-28

This file exists because one security-relevant item remains unresolved
after the final blockers mission. The admin CSP itself is **resolved**
below and needs no decision; the open item is the `/admin` proxy gap.

## Resolved — admin CSP (D-14, F-AD-11)

**Decision: none needed — resolved without a policy change.** The three
admin `loading.tsx` files were deleted and the loading UI moved into the
dashboard layout as a `Suspense` fallback (`1c2ed9a`). The CSP policy
text (`script-src 'self' 'nonce-…' 'strict-dynamic'`, dev adds
`'unsafe-eval'`) is byte-identical to the base `ae0e27f`; `strict-dynamic`
and the nonces are intact. `__webpack_nonce__` was proven a dead end
(Turbopack's browser runtime has no nonce hook). Changing the policy
(dropping `'strict-dynamic'` or adding hashes) was evaluated and NOT
implemented — no approval exists for a policy change, and the chosen fix
removes the need. Admin E2E is 33/0 + 4/0. D-14 is recorded resolved in
`MUSE_DEFERRED_OWNER_DECISIONS.md`; the F-AD-11 appendix records the
resolution.

## Open — the proxy never runs for the basePath root (`/admin`)

**Finding (measured in this mission, dev and production builds).**
Unauthenticated `GET /admin` is served with **no `Content-Security-Policy`
header and no navigation-guard redirect**: status 200, 49 KB streamed
shell. Every other dashboard route behaves correctly (e.g.
`GET /admin/orders`, no cookies: 307 to `/admin/login`, CSP header
present).

**Impact, stated plainly.** There is **no authentication bypass**:
`requireAdmin()` still guards the dashboard page, and a browser lands on
`/admin/login` via the client-side redirect (the shell streams first
because of the `Suspense` boundary). What is missing on this one route is
(a) the CSP header — so the streamed shell and its scripts are served
without the policy that protects every sibling route — and (b) the guard
redirect — so a non-browser client receives the shell (identity unknown,
`Suspense` fallback, no data) instead of a 307. The shell leaks no data:
it renders the header with an unknown identity and the loading fallback.

**Why it happens — unknown.** The matcher in `apps/admin/src/proxy.ts`
is `/((?!api(?:/|$)|_next/static|_next/image|favicon.ico).*)`, which on
its face should match the root path `/` (basePath stripped). The proxy
demonstrably does not run for `/admin`, and the matcher text alone does
not explain why. Do not "fix" this by editing the matcher blind: the
mechanism needs one measured probe (e.g. whether Next strips the basePath
differently for the root, or whether the root is served without invoking
middleware at all) before a change is chosen.

**Decision needed.** Fix the matcher/config so the proxy runs for `/admin`
(preferred — it restores the CSP header and the guard redirect on the one
route that lacks them), or formally accept the gap on the grounds that
`requireAdmin` still guards and browsers still land on `/login`. This is
a small engineering decision, not an emergency — but it should not be
left unrecorded, because it is the only route in the console served
without a CSP header.

**Side note (Blocker A).** The 200-shell response for unauthenticated
`/admin` (instead of a server 307) is a consequence of the `Suspense`
boundary: a `requireAdmin()` redirect thrown while rendering a dashboard
page is now delivered as a client-side redirect after the shell streams.
Browsers are unaffected. This is the same mechanism that exposed the
`:170` test race (fixed in `050b5f1`).

## Pre-existing context (not new, not decided here)

- **D-08 / F-AD-01 (Phase 8).** Coupon/review reads and writes still go
  through the anon-key Supabase client, so Row-Level Security is the only
  authorisation boundary and the API's `RolesGuard` never sees them; and
  `logAdminAction()` refuses every write for API admins, so those writes
  are **unaudited** while the UI implies they are. Deletes are hard
  deletes with no soft-delete or restore, behind a native `confirm()`.
  The migration path is recorded in D-08. Nothing further can be fixed
  from the frontend.
- **D-07 (blog model).** The fail-soft (`115f3e2`) changes no security
  posture: no Supabase credentials exist in the E2E/unconfigured
  environment, and no posts are invented.
