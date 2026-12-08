import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError } from '../errors';
import { readViewer } from '../viewer';
import { mockHeadersGet } from '../../../../test-support/next-headers-stub';
import { redirect } from 'next/navigation';

// The stubbed `redirect` throws; cast to the mock to assert on its calls.
const mockRedirect = redirect as unknown as jest.Mock;

/**
 * Contract tests for `readViewer` — who is signed in, as the server resolves
 * it for the header.
 *
 * `readViewer` never throws for an unreachable or refusing API: it degrades
 * to "signed out" (null), because the header renders on every page including
 * error pages. The ONE exception is an expired access token with no renewal
 * attempted yet, which redirects through the renewal route instead of
 * burning the rotating refresh token in place.
 *
 * NOTE on the React `cache()` wrapper: in a plain Node test `cache()` is a
 * pass-through (verified empirically: two awaits invoke the function twice),
 * so per-request dedup is NOT observable here. Dedup is verified instead by
 * the runtime measurement in the verification report (one `GET /auth/me`
 * per navigation in the API access log).
 */
jest.mock('../session', () => ({
  readSession: jest.fn(),
  renewalWasJustAttempted: jest.fn(),
}));

jest.mock('../endpoints', () => ({
  currentUser: jest.fn(),
}));

import { readSession, renewalWasJustAttempted } from '../session';
import { currentUser } from '../endpoints';

const mockReadSession = readSession as jest.MockedFunction<typeof readSession>;
const mockRenewalWasJustAttempted = renewalWasJustAttempted as jest.MockedFunction<
  typeof renewalWasJustAttempted
>;
const mockCurrentUser = currentUser as jest.MockedFunction<typeof currentUser>;

const SESSION = { accessToken: 'at-1', refreshToken: 'rt-1' };

function userEnvelope(fullName: string, role = 'CUSTOMER'): {
  data: { id: string; email: string; fullName: string; role: string };
} {
  return {
    data: { id: 'u-1', email: 'kerolles@example.com', fullName, role },
  };
}

beforeEach(() => {
  mockReadSession.mockReset();
  mockRenewalWasJustAttempted.mockReset();
  mockCurrentUser.mockReset();
  mockHeadersGet.mockReset();
  mockHeadersGet.mockReturnValue(null);
  mockRenewalWasJustAttempted.mockResolvedValue(false);
});

describe('readViewer', () => {
  it('returns null without a session, and never calls the API', async () => {
    mockReadSession.mockResolvedValue(null);

    await expect(readViewer()).resolves.toBeNull();
    expect(mockCurrentUser).not.toHaveBeenCalled();
  });

  it('maps a signed-in customer to a Viewer with server-derived initials', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockResolvedValue(userEnvelope('Kerolles Sobhy'));

    await expect(readViewer()).resolves.toEqual({
      id: 'u-1',
      email: 'kerolles@example.com',
      fullName: 'Kerolles Sobhy',
      role: 'CUSTOMER',
      initials: 'KS',
    });
  });

  it('derives initials from the first letters of the name parts', async () => {
    mockReadSession.mockResolvedValue(SESSION);

    mockCurrentUser.mockResolvedValue(userEnvelope('Mona'));
    await expect(readViewer()).resolves.toMatchObject({ initials: 'M' });

    mockCurrentUser.mockResolvedValue(userEnvelope(''));
    await expect(readViewer()).resolves.toMatchObject({ initials: 'U' });

    mockCurrentUser.mockResolvedValue(userEnvelope('  Ahmed   Ali  '));
    await expect(readViewer()).resolves.toMatchObject({ initials: 'AA' });
  });

  it('redirects through the renewal route on an expired token (no renewal attempted)', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockRejectedValue(
      new ApiError({
        kind: 'unauthenticated',
        code: 'TOKEN_EXPIRED',
        status: 401,
        message: 'expired',
      }),
    );

    await expect(readViewer()).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith('/session/renew?next=%2F');
  });

  it('degrades to signed-out when renewal was already attempted', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockRenewalWasJustAttempted.mockResolvedValue(true);
    mockCurrentUser.mockRejectedValue(
      new ApiError({
        kind: 'unauthenticated',
        code: 'TOKEN_EXPIRED',
        status: 401,
        message: 'expired',
      }),
    );

    await expect(readViewer()).resolves.toBeNull();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('degrades to signed-out on any other API failure', async () => {
    mockReadSession.mockResolvedValue(SESSION);

    mockCurrentUser.mockRejectedValue(
      new ApiError({
        kind: 'forbidden',
        code: 'FORBIDDEN',
        status: 403,
        message: 'no',
      }),
    );
    await expect(readViewer()).resolves.toBeNull();

    mockCurrentUser.mockRejectedValue(
      new ApiError({
        kind: 'network',
        code: 'NETWORK_ERROR',
        status: 0,
        message: 'down',
      }),
    );
    await expect(readViewer()).resolves.toBeNull();
  });
});
