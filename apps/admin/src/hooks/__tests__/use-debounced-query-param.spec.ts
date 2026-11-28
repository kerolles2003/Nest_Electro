import { describe, expect, it } from '@jest/globals';
import {
  buildDebouncedParams,
  buildUpdatedParams,
} from '../use-debounced-query-param';

/**
 * The pure query-string builders behind `useDebouncedQueryParam`.
 *
 * The debounce timing itself (350 ms, timer cleanup) needs a rendered hook
 * and is covered by the admin e2e table specs; what is unit-tested here is
 * the part that used to drift between the five copied implementations: which
 * params survive, which key is set or deleted, and when `page` resets to 1.
 */
function params(query: string): URLSearchParams {
  return new URLSearchParams(query);
}

describe('buildDebouncedParams', () => {
  it('sets the search param and resets the page, preserving other filters', () => {
    const next = buildDebouncedParams(params('search=old&page=3&status=active'), 'search', 'esp');

    expect(next.get('search')).toBe('esp');
    expect(next.get('page')).toBe('1');
    expect(next.get('status')).toBe('active');
  });

  it('deletes the param on an empty search and still resets the page', () => {
    const next = buildDebouncedParams(params('search=old&page=3'), 'search', '');

    expect(next.has('search')).toBe(false);
    expect(next.get('page')).toBe('1');
  });

  it('honours a custom param name (products uses q)', () => {
    const next = buildDebouncedParams(params('q=old&page=2'), 'q', 'screw');

    expect(next.get('q')).toBe('screw');
    expect(next.get('page')).toBe('1');
  });
});

describe('buildUpdatedParams', () => {
  it('sets a filter and resets the page', () => {
    const next = buildUpdatedParams(params('page=4&status=all'), 'status', 'active');

    expect(next.get('status')).toBe('active');
    expect(next.get('page')).toBe('1');
  });

  it('deletes a filter on an empty value', () => {
    const next = buildUpdatedParams(params('status=active&page=2'), 'status', '');

    expect(next.has('status')).toBe(false);
    expect(next.get('page')).toBe('1');
  });

  it('does not reset the page when the page itself changes', () => {
    const next = buildUpdatedParams(params('page=1&status=active'), 'page', '3');

    expect(next.get('page')).toBe('3');
    expect(next.get('status')).toBe('active');
  });
});
