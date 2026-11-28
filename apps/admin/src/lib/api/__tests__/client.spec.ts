import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError } from '../errors';
import { apiFetch, apiUpload, renewSession, tryApi } from '../client';

/**
 * Regression tests for the admin API choke point (`assertSuccessEnvelope`).
 *
 * Same contract as the storefront's client (see its spec): every 2xx is a
 * `{ data }` envelope, and an empty 200 is malformed — no endpoint returns
 * a 204 or a bare body (OpenAPI: 74 paths, zero 204 responses), so the
 * earlier null-body pass-through was removed (F-02).
 *
 * The admin client never refreshes and never writes a cookie; renewal lives
 * in the renewal route. `renewSession` is the one call that bypasses the
 * envelope check — pinned below as the documented exception (F-03).
 */
jest.mock('../session', () => ({
  readSession: jest.fn(),
}));

import { readSession } from '../session';

const mockReadSession = readSession as jest.MockedFunction<typeof readSession>;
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

beforeEach(() => {
  mockFetch.mockReset();
  mockReadSession.mockReset();
  mockReadSession.mockResolvedValue(null);
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

describe('apiFetch success envelope', () => {
  it('returns the envelope of a valid { data } response', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(200, { data: { id: '1' }, meta: { total: 1 } }),
    );

    const result = await apiFetch<{ data: { id: string } }>('/admin/orders', {
      auth: false,
    });

    expect(result).toEqual({ data: { id: '1' }, meta: { total: 1 } });
  });

  it('rejects an empty 200 as a malformed response naming the path', async () => {
    mockFetch.mockResolvedValueOnce(emptyResponse(200));

    let caught: unknown;
    try {
      await apiFetch('/admin/orders', { auth: false });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      kind: 'server',
      code: 'INTERNAL_ERROR',
      status: 200,
    });
    expect((caught as ApiError).message).toContain('/admin/orders');
  });

  it('rejects a non-JSON body, an array, and an object without data', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 200,
      text: async () => '<html>proxy</html>',
    });
    await expect(apiFetch('/admin/orders', { auth: false })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });

    for (const body of [[1], 5, { items: [] }]) {
      mockFetch.mockResolvedValueOnce(jsonResponse(200, body));
      await expect(
        apiFetch('/admin/orders', { auth: false }),
      ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
    }
  });
});

describe('apiFetch error translation', () => {
  it('turns a 401 TOKEN_EXPIRED into kind expired (renewable elsewhere)', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'x' } }),
    );

    await expect(apiFetch('/admin/orders', { auth: false })).rejects.toMatchObject({
      kind: 'expired',
      code: 'TOKEN_EXPIRED',
      status: 401,
    });
  });

  it('turns any other 401 into unauthenticated', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'x' } }),
    );

    await expect(apiFetch('/admin/orders', { auth: false })).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
  });

  it('turns a transport failure into a NETWORK_ERROR', async () => {
    mockFetch.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));

    await expect(apiFetch('/admin/orders', { auth: false })).rejects.toMatchObject({
      kind: 'network',
      code: 'NETWORK_ERROR',
      status: 0,
    });
  });
});

describe('apiUpload', () => {
  it('posts multipart without a hand-written Content-Type and checks the envelope', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse(200, { data: { publicId: 'nest/a' } }),
    );

    const form = new FormData();
    form.append('file', new Blob(['x']), 'a.png');

    const result = await apiUpload<{ data: { publicId: string } }>(
      '/admin/media',
      form,
    );

    expect(result).toEqual({ data: { publicId: 'nest/a' } });
    const init = mockFetch.mock.calls[0]?.[1] as {
      headers?: Record<string, string>;
      body?: unknown;
    };
    expect(init?.headers?.['Content-Type']).toBeUndefined();
    expect(init?.headers?.['Accept']).toBe('application/json');
    expect(init?.body).toBe(form);
  });

  it('rejects an empty 200 from an upload', async () => {
    mockFetch.mockResolvedValueOnce(emptyResponse(200));

    await expect(
      apiUpload('/admin/media', new FormData()),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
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
    const error = new ApiError('server', 500, 'INTERNAL_ERROR', 'boom');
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
