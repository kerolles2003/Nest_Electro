import { expect, test } from './fixtures/browser-health';

/**
 * The blog's honest unavailable state (D-07, Blocker B).
 *
 * ## The defect this closes
 *
 * `qa-layout.spec.ts:131` ("every internal link in the header, footer and
 * body resolves") failed with `500 /blog`: the blog is the last
 * Supabase-backed route, `createClient()` throws when Supabase is
 * unconfigured, and the e2e environment never configures Supabase — so
 * the only failure in a 102/1 run was a route the environment was never
 * given the credentials for. The pages now render the honest unavailable
 * state instead of a 500.
 *
 * ## The environment this pins — read before "fixing" it
 *
 * These tests assert the behaviour of the environment Playwright starts:
 * its `webServer` block sets no `NEXT_PUBLIC_SUPABASE_URL` /
 * `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the storefront (see
 * `playwright.config.ts`). If Supabase is ever configured for e2e, these
 * tests will fail because `/blog` will serve real posts — that failure is
 * the signal to replace this spec with a live-blog spec, not to weaken
 * these assertions.
 *
 * ## What "honest" means here, and what it forbids
 *
 * - `/blog` answers 200 (a link in the site chrome must resolve) AND says
 *   the blog is unavailable. A 200 that looked like a working blog would
 *   be a lie; a 503 would fail the link crawl again.
 * - The notice is never the healthy empty state ("No posts found"): that
 *   sentence means the service answered and the filters matched nothing.
 * - No invented posts: the page shows no post cards at all.
 */
test.describe('the blog when Supabase is unconfigured', () => {
  test('/blog answers 200 and says it is unavailable, not empty', async ({
    page,
    request,
  }) => {
    const response = await request.get('/blog', { maxRedirects: 0 });
    expect(response.status()).toBe(200);

    await page.goto('/blog');
    const notice = page.getByTestId('blog-unavailable');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('The blog is currently unavailable');
    await expect(page.getByText('No posts found')).toHaveCount(0);
  });

  test('/blog/[slug] answers 200 and says it is unavailable, not "not found"', async ({
    page,
    request,
  }) => {
    const response = await request.get('/blog/does-not-exist', {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);

    await page.goto('/blog/does-not-exist');
    const notice = page.getByTestId('blog-unavailable');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('The blog is currently unavailable');
  });
});
