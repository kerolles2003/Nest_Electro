import { describe, expect, it } from '@jest/globals';
import {
  parseSearchPageParams,
  searchPageHref,
  searchProductQuery,
} from '../search-params';

/**
 * The search scope (SF-F-01): a `category` in the URL must reach the API
 * and survive pagination. A user who scopes a search to "Sensors" and gets
 * every product in the catalogue back has been given silently wrong results.
 */
describe('parseSearchPageParams', () => {
  it('keeps a category slug', () => {
    expect(
      parseSearchPageParams({ q: 'esp32', category: 'sensors', page: '2' }),
    ).toEqual({ query: 'esp32', page: 2, category: 'sensors' });
  });

  it('drops an empty or non-string category', () => {
    expect(parseSearchPageParams({ q: 'esp32', category: '' }).category).toBeUndefined();
    expect(
      parseSearchPageParams({ q: 'esp32', category: ['a', 'b'] }).category,
    ).toBeUndefined();
  });

  it('defaults a missing or garbage page to 1', () => {
    expect(parseSearchPageParams({ q: 'esp32' }).page).toBe(1);
    expect(parseSearchPageParams({ q: 'esp32', page: 'nope' }).page).toBe(1);
    expect(parseSearchPageParams({ q: 'esp32', page: '3' }).page).toBe(3);
  });
});

describe('searchProductQuery', () => {
  it('passes the category to listProducts', () => {
    expect(
      searchProductQuery({ query: 'esp32', page: 1, category: 'sensors' }),
    ).toEqual({ q: 'esp32', page: 1, limit: 24, category: 'sensors' });
  });

  it('omits the category when there is none', () => {
    expect(
      searchProductQuery({ query: 'esp32', page: 1, category: undefined }),
    ).toEqual({ q: 'esp32', page: 1, limit: 24 });
  });
});

describe('searchPageHref', () => {
  it('preserves the category across pagination', () => {
    expect(
      searchPageHref({ query: 'esp32', page: 3, category: 'sensors' }),
    ).toBe('/search?q=esp32&category=sensors&page=3');
  });

  it('has no category param when there is no scope', () => {
    expect(searchPageHref({ query: 'esp32', page: 2, category: undefined })).toBe(
      '/search?q=esp32&page=2',
    );
  });

  it('encodes the query and the category', () => {
    expect(
      searchPageHref({ query: 'esp 32', page: 1, category: 'dev boards' }),
    ).toBe('/search?q=esp%2032&category=dev%20boards&page=1');
  });
});
