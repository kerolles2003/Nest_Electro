'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

/**
 * A search box whose text lives in the URL.
 *
 * Five admin tables (products, inventory, coupons, customers, reviews) each
 * had their own copy of this: a `searchInput` state seeded from the URL, a
 * 350 ms debounce effect that pushes the value into the query string and
 * resets `page` to 1, and an `updateQueryParam` helper for the other filters.
 * The copies drifted (two used a `useRef` timer, three a plain effect
 * cleanup) while doing the same thing, so a fix to the debounce behaviour
 * had to be made five times — or, more often, once.
 *
 * The hook takes the caller's `startTransition` rather than owning one:
 * the tables also transition their pagination and filter changes, and the
 * search navigation must share the same pending state the table's spinner
 * reads. `basePath` is a ROUTE path (`/products`), never a URL — `basePath`
 * (`/admin`) is not part of it, the same convention `revalidatePath` uses.
 */
/**
 * The next query string for a debounced search push — pure, so it is
 * unit-testable without rendering the hook. An empty search deletes the
 * param; any search (or filter) change resets `page` to 1.
 */
export function buildDebouncedParams(
  current: URLSearchParams,
  param: string,
  input: string,
): URLSearchParams {
  const params = new URLSearchParams(current.toString());

  if (input !== '') params.set(param, input);
  else params.delete(param);

  params.set('page', '1');

  return params;
}

/**
 * The next query string for a non-search filter change — pure, for the same
 * reason. Changing a filter resets `page` to 1; changing `page` itself does
 * not (it IS the page change).
 */
export function buildUpdatedParams(
  current: URLSearchParams,
  key: string,
  value: string,
): URLSearchParams {
  const params = new URLSearchParams(current.toString());

  if (value !== '') params.set(key, value);
  else params.delete(key);

  if (key !== 'page') params.set('page', '1');

  return params;
}

export function useDebouncedQueryParam(options: {
  /** URL key for the search text. Defaults to `'search'`. */
  param?: string;
  /** Route path the navigation pushes to, e.g. `'/products'`. */
  basePath: string;
  /** The caller's transition, so the search shares the table's pending state. */
  startTransition: (scope: () => void) => void;
  /** Debounce delay in ms. Defaults to 350. */
  delayMs?: number;
}): {
  /** The text in the box (uncommitted while typing). */
  input: string;
  setInput: (value: string) => void;
  /** The committed value — what the URL currently says. */
  value: string;
  /** Set/delete one query key (other than the search), resetting `page` to 1. */
  updateQueryParam: (key: string, value: string) => void;
} {
  const { param = 'search', basePath, startTransition, delayMs = 350 } = options;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [input, setInput] = useState(() => searchParams.get(param) ?? '');
  const value = searchParams.get(param) ?? '';

  /*
   * Render-phase adjustment (the documented React pattern for syncing state
   * from a prop): when the URL moves underneath the box — back/forward
   * navigation, or another control changing the same param — re-seed the box
   * from it. Keyed on `value` only: while typing, `value` has not changed
   * yet, so typing is never clobbered; when the debounce pushes, `value`
   * catches up to `input` and the adjustment is a no-op. (A `useEffect`
   * setState here trips react-hooks/set-state-in-effect and can cascade
   * renders, so the adjustment happens during render instead.)
   */
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    setInput(value);
  }

  useEffect(() => {
    if (input === value) return;
    const timer = setTimeout(() => {
      const params = buildDebouncedParams(searchParams, param, input);
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`);
      });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [input, value, param, delayMs, basePath, startTransition, router, searchParams]);

  const updateQueryParam = useCallback(
    (key: string, value: string) => {
      const params = buildUpdatedParams(searchParams, key, value);
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`);
      });
    },
    [basePath, router, searchParams, startTransition],
  );

  return { input, setInput, value, updateQueryParam };
}
