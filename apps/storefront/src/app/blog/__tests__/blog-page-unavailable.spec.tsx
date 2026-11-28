import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { renderToString } from 'react-dom/server';
import BlogPage from '../page';

/**
 * The `/blog` fail-soft (D-07, Blocker B): the regression for
 * `qa-layout.spec.ts:131`, where the e2e suite's link crawl found
 * `500 /blog` because `getServices()` throws from `createClient()` when
 * Supabase is unconfigured — which is the e2e environment's permanent
 * state, since it never sets the Supabase variables.
 *
 * What is pinned: with the credentials absent, rendering the page does
 * NOT throw and does NOT produce the healthy empty state — it renders the
 * honest unavailable notice. The live behaviour (status 200, notice
 * visible in a real browser) is covered by `e2e/blog-unavailable.spec.ts`;
 * this pins the page's own catch, which is the code that changed.
 *
 * `next/link` is a passthrough anchor here for the same reason as in
 * `blog-unavailable.spec.tsx`: the node test environment has no router
 * context.
 *
 * `../search-params` is stubbed for the same reason: it imports
 * `nuqs/server`, which ships ESM-only and Jest cannot load from
 * `node_modules`. The cache's parsing is pinned by its own spec
 * (`search-params.spec.ts`); this test pins the page's catch, not the
 * parser, so a cache that returns the defaults is the right stand-in.
 */
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    href,
    children,
  }: {
    href: string;
    children?: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

jest.mock('../search-params', () => ({
  searchParamsCache: {
    parse: () => ({
      page: 1,
      category: undefined,
      tag: undefined,
      search: undefined,
    }),
  },
}));

const URL_VAR = 'NEXT_PUBLIC_SUPABASE_URL';
const KEY_VAR = 'NEXT_PUBLIC_SUPABASE_ANON_KEY';

let savedUrl: string | undefined;
let savedKey: string | undefined;

beforeEach(() => {
  savedUrl = process.env[URL_VAR];
  savedKey = process.env[KEY_VAR];
  delete process.env[URL_VAR];
  delete process.env[KEY_VAR];
});

afterEach(() => {
  if (savedUrl === undefined) delete process.env[URL_VAR];
  else process.env[URL_VAR] = savedUrl;
  if (savedKey === undefined) delete process.env[KEY_VAR];
  else process.env[KEY_VAR] = savedKey;
});

describe('BlogPage without Supabase configured', () => {
  it('renders the unavailable state instead of throwing', async () => {
    const html = renderToString(
      await BlogPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain('The blog is currently unavailable');
    expect(html).toContain('blog-unavailable');
  });

  it('never renders the healthy empty state for a missing data source', async () => {
    const html = renderToString(
      await BlogPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).not.toContain('No posts found');
  });
});
