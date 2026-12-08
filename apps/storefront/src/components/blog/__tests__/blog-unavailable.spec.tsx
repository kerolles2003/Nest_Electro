import { describe, expect, it, jest } from '@jest/globals';
import { renderToString } from 'react-dom/server';
import { BlogUnavailable } from '../BlogUnavailable';

/**
 * The blog's honest unavailable state (D-07, Blocker B).
 *
 * Rendered to a string (no DOM, no effects): what is pinned is the words
 * a visitor reads. Two properties matter and both are asserted:
 *
 * 1. It says the blog is unavailable — it never looks like a working blog
 *    with zero posts.
 * 2. It is not the healthy empty state: "No posts found" means the service
 *    answered and the filters matched nothing, and must never appear here.
 *
 * `next/link` is a passthrough anchor here: the notice's links are plain
 * navigation, and the real `Link` needs router context the node test
 * environment does not provide.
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

describe('BlogUnavailable', () => {
  it('says the blog is unavailable and links onward instead of showing posts', () => {
    const html = renderToString(<BlogUnavailable />);

    expect(html).toContain('The blog is currently unavailable');
    expect(html).toContain('blog-unavailable');
    expect(html).toContain('href="/products"');
    expect(html).toContain('href="/"');
  });

  it('is never the healthy empty state', () => {
    const html = renderToString(<BlogUnavailable />);

    expect(html).not.toContain('No posts found');
    expect(html).not.toContain('posts found');
  });
});
