# TypeScript Quality Report — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **Scope:** `apps/storefront`, `apps/admin`, `packages/ui`,
  `packages/types`, `packages/config`
- **Method:** baseline gates measured first, then the strict flags
  turned on everywhere and every surfaced error fixed without
  suppression. Per-finding record:
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`.

## Gates — before / after

| Gate | Before | After |
|---|---|---|
| storefront `pnpm type-check` | exit 0 | exit 0 |
| admin `pnpm type-check` | exit 0 | exit 0 |
| `@nest/ui` standalone `tsc --noEmit` | **exit 2** (2 errors) | exit 0 |
| `@nest/types` `type-check` | no script — never ran | exit 0 (new gate) |
| `@nest/config` `type-check` | no script — never ran | exit 0 (new gate) |
| storefront `pnpm lint` | exit 0, 16 warnings | exit 0, **14 warnings** |
| admin `pnpm lint` | exit 0, 32 warnings | exit 0, **10 warnings** |

The type-checks passed before because strictness was half-on: the
apps didn't extend the base tsconfig, and two packages had no
type-check at all. The lint drop (32 → 10 admin) is almost entirely
the 20 `any`s leaving.

## Strictness — the F-SH-07 pass

Both apps now extend `tsconfig.base.json` with explicit
`noUncheckedIndexedAccess` / `exactOptionalPropertyTypes` and
overrides for the base's package settings. `packages/types` and
`packages/config` gained their own `tsconfig.json` (extending the
base, `noEmit`) and a `type-check` script. **51 errors surfaced and
were fixed, none suppressed:**

| Pattern | Count | Fix |
|---|---|---|
| `exactOptionalPropertyTypes` (TS2375) | ~30 | Optional props callers already pass `\| undefined` to were widened honestly (`AuthField.error`, `Field.error`, `AddressBook`/`AddressCard`/`AddressForm` `redirectTo`, `LoginForm.redirectTo`, `CategoryPills.activeCategory`, admin `FormField.error`, `ProductFormInput.expectedUpdatedAt`, `OrderDetail.viewerEmail`, `BlogFilters`, `BlogPost.author`) |
| `RequestInit.body` (TS2769) | 2 (both clients) | `body: undefined` is rejected by the exact-optional `RequestInit` — now spread conditionally |
| `noUncheckedIndexedAccess` (TS2322/TS2532/TS18048) | ~5 | E2E cart spec guards that two purchasable products exist; `AdminHeader` tests `segments[0]` itself; `OrdersTable` treats an absent count like `null` (em dash, not 0) |
| Real narrowing instead of a cast | 1 | Listing sort's `as ProductQuery['sort']` (let `undefined` through) → `isApiSort` type guard |
| Conditional spreads in the legacy Supabase layer | 2 files | `storage.provider.ts` `contentType`, `order.service.ts` `variant_id`/`coupon_id`/`notes` — absent keys instead of explicit `undefined`/`null` |
| `exactOptionalPropertyTypes` in `packages/ui` (F-TS-01) | 3 | Conditional-spread omission of `checked`/`message` when undefined; deleted the duplicate `use-toast.ts` (its return type named an unexported type — TS4058) |
| `cspRequest` return type not portable (F-SH-03) | 1 | Explicit `{ forwarded: Headers; policy: string }` annotation |

Two files were touched only because the storefront's program includes
the legacy Supabase layer — the stricter flags caught real issues
there too.

## `any` — the count

| Location | Before | After |
|---|---|---|
| `apps/storefront/src` (type positions) | 0 | 0 |
| `apps/admin/src` | **20** (`(supabase as any)`) + 1 (`: any` in a `reduce`) | **0** |
| `packages/ui/src` | 0 | 0 |
| `packages/types/src` | 0 | 0 |

The admin's 20 casts were not cosmetic: removing them surfaced
**5 real errors** (F-SH-10):

1. Coupon insert/update spread zod-parsed optionals as explicit
   `undefined`, rejected by the generated `Insert`/`Update` types
   under `exactOptionalPropertyTypes` — fixed with conditional
   spreads that omit absent optionals.
2. The legacy `Review` type claimed non-null `is_verified_purchase` /
   `helpful_count` / `created_at` and an enum `moderation_status`,
   while the DB Row has all four nullable (and `moderation_status` is
   untyped text) — widened to match the Row.
3. `formatRelativeTime(review.created_at)` with a now-honestly-nullable
   date (`new Date(null)` is epoch 1970 — garbage output) — now an em
   dash for a missing date.
4. `log-action.ts` inserted a `user_agent` key the `admin_audit_logs`
   table does not have, and passed `changes: unknown` where the column
   wants `Json` — key dropped, JSON round-trip at the insert site.
5. One `: any` in the coupons page's `reduce` — the query result is
   typed now, so the annotation is gone.

No `as unknown as` anywhere in the frontend (verified by the
auditors; none was introduced by this mission). The one deliberate
`as` remaining in spirit is the JSON round-trip's `JSON.parse`
returning `any` — assigned directly to the `Json` field, which is
correct by construction (the value IS the parsed JSON).

## The API contract — hand-copied twice, now reconciled (F-SH-01)

The package named "shared types" exported a vocabulary the API no
longer speaks (`OrderStatus: pending_payment | paid | processing`),
while the real contract was transcribed by hand in
`apps/storefront/src/lib/api/types.ts` and
`apps/admin/src/lib/api/types.ts` — and the two copies already
disagreed. Reconciled against the served OpenAPI document
(`docs/api/openapi.v1.json`) **and** the live API:

| Field | Storefront said | Admin said | Truth (OpenAPI + live) |
|---|---|---|---|
| `PaginationMeta` previous-page flag | `hasPrev` ✓ | `hasPrevious` ✗ | `hasPrev` (live `GET /products` meta confirms) |
| `AuthUser` email verification | `emailVerified: boolean` ✓ | `emailVerifiedAt: string \| null` ✗ | `emailVerified: boolean` (`emailVerifiedAt` is DB-internal, never on the wire) |
| `AdminCustomerSummary` email verification | — | `emailVerifiedAt: string \| null` ✗ | `emailVerified: boolean` (served `AdminCustomerDto`) |

All three admin declarations fixed (they were declared but never
read, so no call-site changes were needed). The shared `StatusBadge`
map was also missing three live order statuses — `placed`,
`confirmed`, `delivery_failed` rendered with the muted fallback;
added (warning / primary / destructive). The admin's badge wraps the
shared one, so one fix covers both.

The legacy `OrderStatus` / `PaymentStatus` / `FulfillmentStatus`
consts + type aliases in `packages/types/src/enums.ts` are now marked
`@deprecated` with pointers to the live unions. `ModerationStatus` is
live and untouched (the review actions derive their zod enum from
it). Nothing in the apps imports the legacy enums.

**Not done:** moving the wire types into `packages/types` or
generating them from the OpenAPI document, and deleting one
`lib/api/types.ts` copy — a cross-app migration, not a safe
extraction (the two copies have diverged in more than these fields).

## Runtime validation of API responses (F-SF-06 / F-AD-03)

Both clients now call `assertSuccessEnvelope` from `apiFetch` (and
`apiUpload` in the admin) after the `>= 400` check. Verified against
the API contract (`docs/architecture/API-CONTRACT.md` §3) and the
controllers: every 2xx is `{ data: … }`, no 204s — the only void
endpoint is media destroy, whose call site is typed `Promise<void>`
and never reads `data`. An empty (`null`) body passes, while
`undefined` (non-JSON body), arrays, primitives, and objects without
`data` throw a typed server `ApiError` naming the path. `safeJson`
now returns `undefined` (not `null`) for unparseable bodies so "no
body" and "not JSON" stay distinguishable. Runtime-verified against
the live demo API (home 200, product page 200 with the real product
rendered, zero "Malformed API response" in the log).

## Remaining TypeScript debt

- The two `lib/api/types.ts` copies (see above) — unify or generate.
- The legacy `domain.ts` snake_case row model still exists in
  `packages/types` alongside the live contract; it is the type of the
  Phase 8 Supabase screens and disappears with them.
- `packages/ui` standalone `tsc` passes, but its `dropdown-menu` /
  `toast` had pre-existing `exactOptionalPropertyTypes` issues that
  were fixed as part of F-TS-01 — the kit is clean now.
- Storefront lint: 14 warnings; admin lint: 10 warnings — all
  pre-existing unused imports/vars (no `any`, no errors). The two
  `set-state-in-effect` warnings (wishlist gate, `CartProvider` gate)
  are the honest SSR-safe pattern and stay.
