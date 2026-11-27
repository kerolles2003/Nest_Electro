# State & Provider Audit — Nest Electro (web)

- **Branch:** `muse/frontend-architecture-hardening`
- **Scope:** `apps/storefront`, `apps/admin`, `packages/ui`
- **Method:** read-only audit passes first, then fixes with measured
  verification. Per-finding record:
  `MUSE_ARCHITECTURE_REFACTOR_LOG.md`.

## Verdict

There is **no giant provider and no state-management sprawl**. The
shape is small and defensible: two React contexts (viewer, cart),
three Zustand stores (UI, guest cart, wishlist), URL state for
filters, and server state that stays on the server. The problems
found were duplication of server data in client state, fetches that
happened after paint instead of during it, and one Context-per-2-props
inversion — all fixed. No Redux, no new store library, no global
state manager was needed or added.

## Inventory

### React contexts (2)

| Context | Where | Holds | Verdict |
|---|---|---|---|
| `ViewerContext` | `components/providers/SiteProviders.tsx` | The signed-in viewer (`Viewer`), read once by the root layout | Correct use: genuinely global (header, account, checkout guards). The type lived in the provider file (layer inversion, F-SH-14) — moved to `lib/api/types.ts` next to `AuthUser`. |
| `CartContext` | `components/cart/CartProvider.tsx` | The cart view + actions (add/remove/update, busy) | Correct use: the cart is read by the header badge, the drawer, and `/cart`. Initialised from the server now (F-SF-05), not from an empty shell. |

### Zustand stores (3, storefront only)

| Store | File | Holds | Verdict |
|---|---|---|---|
| `useUIStore` | `stores/ui-store.ts` | Theme, filter/search drawer state | Correct. The theme side effect was inside the `set()` updater (impure, runs twice under StrictMode) — moved out (F-SF-11); the module-level init now applies the saved theme as well as setting it. |
| `useGuestCartStore` | `stores/guest-cart-store.ts` | Guest cart lines (persisted) | Correct: a guest cart is client state by nature — there is no server cart for a visitor. The post-hydration re-price is kept deliberately (prices move; the server cart is a first paint, not a promise). |
| `useWishlistStore` | `stores/wishlist-store.ts` | Wishlist ids (persisted) | Correct as client state — there is no wishlist endpoint until Phase 8. The page no longer flashes "0 items saved" over a real list: it gates on hydration (F-SF-05). |

No store holds a copy of server data that the server also owns,
except the cart — and there the server is the source of truth at
first paint (see below).

### Server state — what changed

| Before | After | Finding |
|---|---|---|
| Cart fetched client-side after hydration; `/cart` and `/wishlist` rendered empty shells | Root layout calls `readCartView([])` alongside `readViewer()` + `categoryTree()` in one `Promise.all`; `CartProvider` initialises from it (`busy=false` when a cart arrived). Signed-in customers paint with real numbers; visitors get the empty cart with no API call | F-SF-05 |
| Wishlist page flashed "0 items saved" then the real list | Hydration gate: "Loading your wishlist…" until the persisted store has hydrated | F-SF-05 |
| `readViewer()` called once by the root layout; the account layout called it again (second `GET /auth/me` per account navigation) | `readViewer()` is React-`cache()`d — the account layout's call is the same call the root layout already made | F-SF-12 |
| `readIdentity()` 2–3× per admin navigation (layout + page + action) | React `cache()` — one `GET /auth/me` per navigation | F-AD-05 |
| Product page fetched the product twice (`generateMetadata` + page) | `cache()`d `findProduct` — one `GET /products/:slug` per view | F-SF-04 |
| Root layout awaited `readViewer()` then the category tree sequentially | One `Promise.all` — two round-trips become one before first paint | F-SF-02 |

### URL state

Filters, search, sort and pagination live in the URL (`?category=`,
`?sort=`, `?q=`, `?page=`), which is correct: they are shareable,
bookmarkable, and server-rendered. Two fixes:

- The listing page's sort had an `as ProductQuery['sort']` cast that
  let `undefined` through — a hand-edited `?sort=` fell back to
  `'newest'` at runtime while the type claimed a valid sort. Replaced
  by an `isApiSort` type guard (F-SH-07).
- `ProductTable`'s sort used an unguarded cast; it now uses the same
  `PRODUCT_SORTS` guard the page uses, so an invalid `?sort=` can no
  longer desync the select from the fetched list (F-AD-10).

The admin's five tables share one debounced-search hook
(`use-debounced-query-param`, F-AD-07) that owns the input, the
350 ms effect, the page reset, and `updateQueryParam` for the other
filters. It takes the caller's `startTransition` so the search
navigation shares the table's pending state. Options are
destructured to primitives so the effect deps don't include a fresh
object literal per render (which would reset the debounce timer on
unrelated re-renders).

### Custom hooks

There are almost none — and that is fine. Before this mission the
apps had **zero** shared custom hooks; the duplication lived in
copy-pasted effects inside tables (fixed by the one hook above) and
in inline handlers. The audit checked for the usual hook defects
(stale closures, missing cleanup, dep arrays) and found the copies,
not the defects: the debounce copies differed in mechanism (two used
a `useRef` timer, three a plain effect cleanup) and the hook uses the
cleanup form.

Remaining hook-adjacent notes:

- `ThemeToggle` derived its icon state during render from `theme` +
  a `systemDark` state fed by the media listener, instead of syncing
  it by an effect — which also removed its `set-state-in-effect` lint
  warning, and the media-change handler now re-applies the class, so
  an OS change while on `system` actually re-themes the page (F-SF-11).
- The wishlist hydration gate and the `CartProvider` gate both carry
  a `set-state-in-effect` lint warning — the same pattern for the
  identical reason: the effect version is required for SSR safety (a
  lazy initializer would hydrate-mismatch). The warnings are honest
  and stay (F-SF-05).

## Server / client boundaries

| Rule | State |
|---|---|
| `'use client'` only where interactivity requires it | 3 home rails + contact + account layout converted to server components (F-SF-12). `CategoryGrid` stays client (image-error state). 42 `'use client'` files remain in the storefront, each for real interactivity. |
| Server-only logic never in browser bundles | `import 'server-only'` on the storefront's `lib/supabase.ts` and `lib/services.ts`; the admin's `lib/api/client.ts` already had it — it was resolving via hoisting, now a declared dep (F-SH-11). The dead wishlist actions (which would have run DB code from a client-reachable module) are deleted (F-SF-01). |
| No secrets client-side | No change needed: the only client-baked URL is `NEXT_PUBLIC_MEDIA_BASE_URL` (images). All API calls are server-only via `API_BASE_URL`. |
| Server Actions validated + authorized | Admin actions run `requireAdminActor()` (API identity) before touching data. Validation gaps found: coupon insert/update payloads (fixed, F-SH-10), product/category/brand/inventory coercions (fixed, F-AD-09). The coupons/reviews actions still bypass the API — Phase 8 (F-AD-01/D-08). |
| No stale / user-specific caching | Catalogue pages dropped `force-dynamic` but stay dynamic for real reasons (`searchParams`, CSP-nonce `headers()` read, per-user `readViewer()` in the layout) — only their data caching changed (F-SF-02). The 10 user-specific pages keep `force-dynamic`. `readViewer()`/`readIdentity()` use per-request `cache()`, never cross-request. |

## What was NOT added

- **No Redux, no new store.** Three Zustand stores + two contexts
  cover everything; a global store would have been a bigger hammer
  than the problem.
- **No Context for 2–3 props.** The one inversion found
  (`Viewer` type imported from a client provider) was fixed by
  moving the type, not by adding a provider.
- **No duplicated server data in client state** beyond the cart's
  first-paint copy, which is explicitly a paint optimisation with a
  post-hydration re-read, not a second source of truth.

## Remaining state debt

- The guest cart and wishlist are client-persisted by necessity until
  the API owns them (wishlist: Phase 8). Their hydration gates are
  the correct interim shape.
- The blog's data lives in Supabase while everything else is API —
  two sources of truth until the blog gets an API model (D-07).
- Coupons/reviews state lives in Supabase-direct actions until the
  Phase 8 migration (D-08).
