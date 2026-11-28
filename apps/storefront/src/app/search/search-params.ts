import type { ProductQuery } from '@/lib/api/endpoints';

/**
 * The search page's URL shape, parsed once and shared by the page and its
 * pagination links.
 *
 * `category` is a category SLUG — the same value the header `SearchBar`
 * appends (`&category=<slug>`) and the same value the products listing
 * passes to `listProducts`. The API matches the whole subtree, so a parent
 * includes every descendant's products.
 *
 * This used to be dropped: the page read only `q` and `page`, so a search
 * explicitly scoped to a category returned unscoped results — silently
 * wrong, not an error (SF-F-01). The query builder and the pagination hrefs
 * both go through here, so the scope cannot be lost in one place and kept
 * in the other.
 */
export interface SearchPageParams {
  query: string;
  page: number;
  category: string | undefined;
}

export function parseSearchPageParams(
  searchParams: Record<string, string | string[] | undefined>,
): SearchPageParams {
  const query = typeof searchParams.q === 'string' ? searchParams.q : '';
  const page =
    typeof searchParams.page === 'string'
      ? parseInt(searchParams.page, 10) || 1
      : 1;
  const category =
    typeof searchParams.category === 'string' && searchParams.category !== ''
      ? searchParams.category
      : undefined;

  return { query, page, category };
}

/** The `listProducts` query for these params. `sort` is left unset on purpose. */
export function searchProductQuery(params: SearchPageParams): ProductQuery {
  return {
    q: params.query,
    page: params.page,
    limit: 24,
    ...(params.category ? { category: params.category } : {}),
  };
}

/** A `/search` link for these params, at the given page. */
export function searchPageHref(params: SearchPageParams): string {
  const categorySuffix = params.category
    ? `&category=${encodeURIComponent(params.category)}`
    : '';

  return `/search?q=${encodeURIComponent(params.query)}${categorySuffix}&page=${params.page}`;
}
