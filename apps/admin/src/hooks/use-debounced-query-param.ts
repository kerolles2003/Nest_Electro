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
   * The box follows the URL when the URL moves underneath it (back/forward
   * navigation, or another control changing the same param). Without this the
   * list follows the URL while the box keeps showing stale text. Keyed on
   * `value` only: while typing, `value` has not changed yet, so typing is
   * never clobbered; when the debounce pushes, `value` catches up to `input`
   * and the set is a no-op.
   */
  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    if (input === value) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (input !== '') params.set(param, input);
      else params.delete(param);
      params.set('page', '1');
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`);
      });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [input, value, param, delayMs, basePath, startTransition, router, searchParams]);

  const updateQueryParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value !== '') params.set(key, value);
      else params.delete(key);
      if (key !== 'page') params.set('page', '1');
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`);
      });
    },
    [basePath, router, searchParams, startTransition],
  );

  return { input, setInput, value, updateQueryParam };
}
