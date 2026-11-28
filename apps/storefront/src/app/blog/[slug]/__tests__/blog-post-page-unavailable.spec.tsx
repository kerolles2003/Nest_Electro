import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { renderToString } from 'react-dom/server';
import BlogPostPage, { generateMetadata } from '../page';

/**
 * The `/blog/[slug]` fail-soft (D-07, Blocker B): the same defect as the
 * listing page, in two places — `generateMetadata` calls
 * `getCachedBlogPostBySlug` before the page does, and both used to throw
 * from `createClient()` when Supabase is unconfigured, 500ing the route
 * before any markup existed.
 *
 * What is pinned: with the credentials absent, the metadata falls back to
 * a "Blog Unavailable" title (not a throw, and not "Post Not Found" — the
 * post was never looked up, so "not found" would be a lie), and the page
 * renders the honest unavailable notice. A post that genuinely does not
 * exist when Supabase IS configured still takes the `notFound()` branch;
 * that branch is unchanged and is not what this pins.
 *
 * `next/link` is a passthrough anchor here for the same reason as in
 * `blog-unavailable.spec.tsx`.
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

describe('BlogPostPage without Supabase configured', () => {
  it('generateMetadata falls back to an unavailable title instead of throwing', async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: 'any-post' }),
    });

    expect(metadata.title).toBe('Blog Unavailable | Nest Electronics');
  });

  it('renders the unavailable state instead of throwing', async () => {
    const html = renderToString(
      await BlogPostPage({ params: Promise.resolve({ slug: 'any-post' }) }),
    );

    expect(html).toContain('The blog is currently unavailable');
    expect(html).toContain('blog-unavailable');
  });
});
