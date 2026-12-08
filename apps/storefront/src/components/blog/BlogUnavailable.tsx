import Link from "next/link";

/**
 * The blog's honest unavailable state (D-07, option (a)).
 *
 * `/blog` and `/blog/[slug]` are the last Supabase-backed routes: there is
 * no post model in the NestJS API, so when Supabase is unconfigured — the
 * e2e environment, and any deployment without blog credentials — the pages
 * cannot load a single post. They used to throw from `createClient()` and
 * answer 500.
 *
 * This renders instead: a 200 page that says, in plain language, that the
 * blog is unavailable and that there are no posts to show — not because
 * there are none, but because the blog service cannot be reached. It must
 * never be confused with the healthy empty state ("No posts found", shown
 * when the service answers and the filters match nothing), and it must
 * never be rendered with invented posts to fill the space.
 *
 * The sibling precedent is the admin `DomainNotLiveNotice` (coupons /
 * reviews): a schedule stated plainly, not an alarm and not a pretence
 * that the feature works.
 *
 * Delete this when the blog gets a real backend (a posts model in the API
 * or a configured Supabase project); the pages that render it say so where
 * they catch.
 */
export function BlogUnavailable() {
  return (
    <section
      data-testid="blog-unavailable"
      aria-labelledby="blog-unavailable-heading"
      className="text-center py-20 px-6 border border-border rounded-md bg-surface"
    >
      <h1
        id="blog-unavailable-heading"
        className="text-2xl lg:text-3xl font-heading font-bold text-foreground"
      >
        The blog is currently unavailable
      </h1>
      <p className="text-foreground-muted mt-3 text-sm max-w-md mx-auto leading-relaxed">
        We couldn&apos;t load the blog right now, so there are no posts to show.
        Please check back soon — in the meantime, the store is open.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4 mt-6">
        <Link
          href="/products"
          className="inline-flex items-center text-sm text-primary hover:text-primary-hover font-medium"
        >
          Browse products
        </Link>
        <Link
          href="/"
          className="inline-flex items-center text-sm text-primary hover:text-primary-hover font-medium"
        >
          Back to home
        </Link>
      </div>
    </section>
  );
}
