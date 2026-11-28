import { jest } from '@jest/globals';

/**
 * Test stand-in for `next/navigation`.
 *
 * `redirect` mimics the real one: it throws an error carrying the
 * `NEXT_REDIRECT` digest, so tests assert the redirect happened by catching
 * the throw — the same way a server component's render would surface it.
 */
export const redirect = jest.fn((url: string): never => {
  const error = new Error(`NEXT_REDIRECT:${url}`) as Error & {
    digest: string;
  };
  error.digest = 'NEXT_REDIRECT';
  throw error;
});

export const mockPush = jest.fn();
export const mockReplace = jest.fn();
export const mockRefresh = jest.fn();

export function useRouter(): {
  push: (...args: unknown[]) => void;
  replace: (...args: unknown[]) => void;
  refresh: () => void;
} {
  return {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    refresh: () => mockRefresh(),
  };
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams();
}

export function usePathname(): string {
  return '/';
}
