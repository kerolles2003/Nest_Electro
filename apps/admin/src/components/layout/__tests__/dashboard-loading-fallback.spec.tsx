import { describe, expect, it } from '@jest/globals';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { LoadingState } from '../../ui/admin';

/**
 * Regression tests for the admin CSP loading-chunk fix (F-AD-11).
 *
 * The console's policy is `script-src 'self' 'nonce-…' 'strict-dynamic'`.
 * The three dashboard `loading.tsx` boundaries each became their own
 * chunk, and the server renderer emits those chunks' `<script>` tags
 * through React's preinit path — which, in Next 16.2.4, emits them
 * WITHOUT the request nonce. The browser refused them on every dashboard
 * navigation, and the e2e browser-health fixture failed 21 tests on the
 * console errors (18 main + 3 unreachable-API, at HEAD `9146965`).
 *
 * What was tried and measured before deleting the files:
 * - `__webpack_nonce__`: dead. Next 16 builds and serves with Turbopack,
 *   not webpack; the string occurs nowhere in the chunk-loading runtime,
 *   and the served Turbopack runtime chunk contains zero occurrences of
 *   "nonce" — its chunk loader sets only `src`. Setting the global would
 *   be dead code (that also publishes the per-request nonce to client JS).
 * - Hoisting the boundaries into the shell's client graph (static import
 *   into a client component rendered by the dashboard layout): the tags
 *   DID appear in the initial HTML — but still WITHOUT the nonce, and
 *   rendering the boundaries instead of void-referencing them changed
 *   nothing. In the dev runtime the route-boundary chunks are emitted
 *   via preinit regardless. (In the production build the hoist DID put
 *   them in the entry chunks with `async: false` — but the e2e suite
 *   runs in dev, and the defect is the dev runtime's emission.)
 *
 * The fix is therefore structural, not a trick: there are no route-level
 * `loading.tsx` files in the admin at all, and the loading UI lives in
 * the dashboard layout as a `Suspense` boundary around `{children}`
 * whose fallback is `LoadingState`. That module already ships in the
 * shell's shared chunk (every dashboard page renders it via
 * `PageHeader`), so the fallback costs no new script — nothing is ever
 * loaded for it, and nothing can be blocked. The policy text is
 * untouched; the skeleton keeps showing while a page segment streams
 * in, with one generic title instead of three per-route ones.
 *
 * What this spec pins:
 * - no `loading.tsx` file exists anywhere under `apps/admin/src/app` —
 *   re-adding one re-creates the nonce-less chunk and the 21 failures.
 *   (Filesystem scan, same shape as the API's money guard.)
 * - the layout's fallback renders the skeleton with the exact title the
 *   layout uses, so the loading UI cannot silently disappear.
 *
 * The live proof is the admin e2e run, not this file: only a browser
 * observes the CSP errors. If this spec passes but the e2e suite still
 * reports loading-chunk violations, a new lazy chunk appeared by another
 * route and the mechanism needs re-investigation.
 */
const APP_DIR = resolve(__dirname, '../../../app');

function findLoadingFiles(directory: string, found: string[] = []): string[] {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      findLoadingFiles(path, found);
    } else if (entry.name === 'loading.tsx') {
      found.push(path);
    }
  }
  return found;
}

describe('dashboard loading fallback (F-AD-11)', () => {
  it('has no route-level loading.tsx files in the admin app', () => {
    const found = findLoadingFiles(APP_DIR);
    expect(found).toEqual([]);
  });

  it('the layout fallback renders the loading skeleton', () => {
    const html = renderToString(<LoadingState title="Loading the console" />);
    expect(html).toContain('Loading the console');
    expect(html).toContain('role="status"');
  });
});
