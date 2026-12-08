import 'server-only';

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Whether the Supabase credentials the blog (the last Supabase surface)
 * needs are present. Pure env check — it never touches cookies or the SDK,
 * so callers can decide BEFORE `createClient()` throws.
 *
 * The blog pages use this to render an honest "unavailable" state instead
 * of a 500 when the environment was never given credentials (the e2e
 * environment, and any deployment without a blog backend). It says nothing
 * about whether the credentials are valid or the tables exist — a configured
 * but broken Supabase still fails at query time, and the pages catch that
 * too. See D-07.
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url !== undefined && url !== '' && anonKey !== undefined && anonKey !== '';
}

export async function createClient() {
  const cookieStore = await cookies();

  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.',
    );
  }

  // Checked above; the non-null assertions keep the client construction
  // honest instead of passing `undefined!` and letting the SDK throw a
  // vaguer error from inside `createServerClient`.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if you have middleware refreshing
          // user sessions.
        }
      },
    },
  });
}
