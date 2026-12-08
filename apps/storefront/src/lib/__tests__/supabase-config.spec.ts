import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { createClient, isSupabaseConfigured } from '../supabase';

/**
 * The env gate behind the blog's fail-soft (D-07, Blocker B).
 *
 * `/blog` and `/blog/[slug]` are the last Supabase surfaces. When the
 * credentials are absent — the e2e environment, and any deployment without
 * a blog backend — `createClient()` throws and the pages used to answer
 * 500. The pages now check this first (via the catch in the page) and
 * render the honest unavailable state instead.
 *
 * What is pinned here is the gate itself, not the pages: the exact
 * conditions under which the credentials count as present, and the exact
 * error `createClient()` still throws when they are not. The pages'
 * behaviour on that error is covered by `blog-page-unavailable.spec.tsx`
 * and `e2e/blog-unavailable.spec.ts`.
 */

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

describe('isSupabaseConfigured', () => {
  it('is false when both variables are absent', () => {
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('is false when only the URL is set', () => {
    process.env[URL_VAR] = 'https://example.supabase.co';
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('is false when only the anon key is set', () => {
    process.env[KEY_VAR] = 'anon-key';
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('is false when either variable is an empty string', () => {
    process.env[URL_VAR] = 'https://example.supabase.co';
    process.env[KEY_VAR] = '';
    expect(isSupabaseConfigured()).toBe(false);

    process.env[URL_VAR] = '';
    process.env[KEY_VAR] = 'anon-key';
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('is true only when both variables are non-empty', () => {
    process.env[URL_VAR] = 'https://example.supabase.co';
    process.env[KEY_VAR] = 'anon-key';
    expect(isSupabaseConfigured()).toBe(true);
  });
});

describe('createClient', () => {
  it('still throws the explicit missing-config error when unconfigured', async () => {
    await expect(createClient()).rejects.toThrow(
      'Supabase is not configured: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.',
    );
  });
});
