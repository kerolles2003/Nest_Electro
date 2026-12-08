import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError } from '../errors';
import { apiFetch, renewSession, tryApi } from '../client';
import { clearSession, readSession, writeSession } from '../session';

/**
 * Regression tests for the API choke point (`assertSuccessEnvelope`).
 *
 * The envelope check is the one place a malformed API response becomes a
 * typed error instead of a crash in render. These tests drive it through
 * `apiFetch` with a mocked `fetch`, because the check itself is
 * module-private — the observable behaviour is what the tests pin.
 *
 * The empty-body case (F-02) is the important one: no endpoint returns a
 * 204 or a bare body (OpenAPI: 74 paths, zero 204 responses), so an empty
 * 200 is malformed and must throw here, not pass through as `null as T`.
 *
 * The session mocks are created inside the `jest.mock` factory (not as
 * top-level consts): the factory runs when `client.ts` is first imported,
 * before any top-level const in this file is initialised.
 */
jest.mock('../session', () => ({
  readSession: jest.fn(),
  writeSession: jest.fn(),
  clearSession: jest.fn(),
}));

const mockReadSession = readSession as jest.MockedFunction<typeof readSession>;
const mockWriteSession = writeSession as jest.MockedFunction<
  typeof writeSession
>;
const mockClearSession = clearSession as jest.MockedFunction<
  typeof clearSession
>;

const mockFetch = jest.fn();

function jsonResponse(
  status: number,
  body: unknown,
): { status: number; text: () => Promise<string> } {
  return { status, text: async () => JSON.stringify(body) };
}

function emptyResponse(status: number): {
  status: number;
  text: () => Promise<string>;
} {
  return { status, text: async () => '' };
}

function htmlResponse(status: number): {
  status: number;
  text: () => Promise<string>;
} {
  return { status, text: async () => '<html><body>Bad Gateway</body></html>' };
}

beforeEach(() => {
  mockFetch.mockReset();
  mockReadSession.mockReset();
  mockWriteSession.mockReset();
  mockClearSession.mockReset();
  mockReadSession.mockResolvedValue(null);
  mockWriteSession.mockResolvedValue(undefined);
  mockClearSession.mockResolvedValue(undefined);
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

describe('apiFetch success envelope', () => {
  it('returns the envelope of a valid { data } response', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(200, { data: { id: '1', name: 'ESP32' } }),
    );

    // apiFetch returns the envelope itself; callers read `.data` off it
    // (see viewer.ts: `result.data.data`). The test pins that contract.
    const result = await apiFetch<{ data: { id: string; name: string } }>(
      '/products/1',
      { auth: false },
    );

    expect(result).toEqual({ data: { id: '1', name: 'ESP32' } });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('rejects an empty 200 as a malformed response naming the path', async () => {
    mockFetch.mockResolvedValueOnce(emptyResponse(200));

    let caught: unknown;
    try {
      await apiFetch('/products', { auth: false });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      kind: 'server',
      code: 'INTERNAL_ERROR',
      status: 200,
    });
    expect((caught as ApiError).message).toContain('/products');
  });

  it('rejects a non-JSON body as malformed', async () => {
    mockFetch.mockResolvedValueOnce(htmlResponse(200));

    await expect(apiFetch('/products', { auth: false })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      kind: 'server',
    });
  });

  it('rejects an array body, a primitive body, and an object without data', async () => {
    for (const body of [[1, 2], 5, { items: [] }, 'ok']) {
      mockFetch.mockResolvedValueOnce(jsonResponse(200, body));
      await expect(apiFetch('/products', { auth: false })).rejects.toMatchObject({
        code: 'INTERNAL_ERROR',
      });
    }
  });

  it('accepts a null data value — the envelope is present', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(200, { data: null }));

    const result = await apiFetch<{ data: null }>('/products/1', { auth: false });

    expect(result).toEqual({ data: null });
  });
});

describe('apiFetch error translation', () => {
  it('turns a 404 error envelope into a typed not_found ApiError', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(404, {
        error: {
          code: 'RESOURCE_NOT_FOUND',
          message: 'No such product.',
          requestId: 'req-1',
        },
      }),
    );

    let caught: unknown;
    try {
      await apiFetch('/products/nope', { auth: false });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      kind: 'not_found',
      code: 'RESOURCE_NOT_FOUND',
      status: 404,
      requestId: 'req-1',
    });
  });

  it('treats a non-envelope error body as an unexpected server response', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(500, { nope: true }));

    await expect(apiFetch('/products', { auth: false })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      kind: 'server',
      status: 500,
    });
  });

  it('turns a transport failure into a NETWORK_ERROR, not an envelope error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));

    let caught: unknown;
    try {
      await apiFetch('/products', { auth: false });
    } catch (error) {
      caught = error;
    }

    expect(caught).toMatchObject({
      kind: 'network',
      code: 'NETWORK_ERROR',
      status: 0,
    });
    expect((caught as ApiError).message).toContain('ECONNREFUSED');
  });
});

describe('apiFetch authentication', () => {
  it('sends the bearer token when a session exists', async () => {
    mockReadSession.mockResolvedValue({
      accessToken: 'at-1',
      refreshToken: 'rt-1',
    });
    mockFetch.mockResolvedValueOnce(jsonResponse(200, { data: {} }));

    await apiFetch('/auth/me');

    const init = mockFetch.mock.calls[0]?.[1] as
      | { headers?: Record<string, string> }
      | undefined;
    expect(init?.headers?.['Authorization']).toBe('Bearer at-1');
  });

  it('refreshes once on an expired token and retries with the new pair', async () => {
    mockReadSession.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rt-1',
    });
    mockFetch
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'expired' } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: { accessToken: 'at-new', refreshToken: 'rt-2' },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 'me' } }));

    const result = await apiFetch<{ data: { id: string } }>('/auth/me');

    expect(result).toEqual({ data: { id: 'me' } });
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockWriteSession).toHaveBeenCalledWith({
      accessToken: 'at-new',
      refreshToken: 'rt-2',
    });
    const retryInit = mockFetch.mock.calls[2]?.[1] as
      | { headers?: Record<string, string> }
      | undefined;
    expect(retryInit?.headers?.['Authorization']).toBe('Bearer at-new');
  });

  it('does not burn a rotating token when cookies cannot be written (render context)', async () => {
    mockReadSession.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rt-1',
    });
    mockWriteSession.mockRejectedValueOnce(new Error('cookies cannot be written'));
    mockFetch.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'expired' } }),
    );

    await expect(apiFetch('/auth/me')).rejects.toMatchObject({
      kind: 'unauthenticated',
      status: 401,
    });

    // No refresh attempt was made: the token was not burned.
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('does not refresh for a non-renewable 401', async () => {
    mockReadSession.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rt-1',
    });
    mockFetch.mockResolvedValueOnce(
      jsonResponse(401, {
        error: { code: 'UNAUTHENTICATED', message: 'no credential' },
      }),
    );

    await expect(apiFetch('/auth/me')).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('renewSession', () => {
  it('returns the rotated pair on a 200 envelope', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(200, {
        data: { accessToken: 'at-2', refreshToken: 'rt-2' },
      }),
    );

    await expect(renewSession('rt-1')).resolves.toEqual({
      accessToken: 'at-2',
      refreshToken: 'rt-2',
    });
  });

  it('returns null on a non-200', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'REFRESH_TOKEN_REUSED', message: 'x' } }),
    );

    await expect(renewSession('rt-1')).resolves.toBeNull();
  });

  it('returns null on a malformed 200 — the documented envelope-check exception (F-03)', async () => {
    // renewSession deliberately does NOT run the envelope check: a malformed
    // refresh answer is treated as a failed renewal (sign-in) rather than a
    // crash. Pinned here so any future change to that rule is a conscious one.
    mockFetch.mockResolvedValueOnce(jsonResponse(200, { nope: true }));

    await expect(renewSession('rt-1')).resolves.toBeNull();
  });
});

describe('tryApi', () => {
  it('returns { ok: true, data } on success', async () => {
    await expect(tryApi(async () => 42)).resolves.toEqual({ ok: true, data: 42 });
  });

  it('returns { ok: false, error } for an ApiError', async () => {
    const error = new ApiError({
      kind: 'server',
      code: 'INTERNAL_ERROR',
      status: 500,
      message: 'boom',
    });
    const result = await tryApi(async () => {
      throw error;
    });

    expect(result).toEqual({ ok: false, error });
  });

  it('rethrows non-ApiError failures', async () => {
    await expect(
      tryApi(async () => {
        throw new Error('plain');
      }),
    ).rejects.toThrow('plain');
  });
});
