import { jest } from '@jest/globals';

/**
 * Test stand-in for `next/headers`.
 *
 * The mock functions are exported so each test can program the header/cookie
 * values it needs. `clearMocks: true` in the Jest config resets the call
 * history between tests; implementations must be set per test.
 */
export const mockHeadersGet = jest.fn<(name: string) => string | null>();
export const mockCookiesGet = jest.fn<
  (name: string) => { value?: string } | undefined
>();
export const mockCookiesSet = jest.fn<(...args: unknown[]) => void>();
export const mockCookiesDelete = jest.fn<(...args: unknown[]) => void>();

export function headers(): { get: (name: string) => string | null } {
  return { get: (name: string) => mockHeadersGet(name) };
}

export function cookies(): {
  get: (name: string) => { value?: string } | undefined;
  set: (...args: unknown[]) => void;
  delete: (...args: unknown[]) => void;
} {
  return {
    get: (name: string) => mockCookiesGet(name),
    set: (...args: unknown[]) => mockCookiesSet(...args),
    delete: (...args: unknown[]) => mockCookiesDelete(...args),
  };
}
