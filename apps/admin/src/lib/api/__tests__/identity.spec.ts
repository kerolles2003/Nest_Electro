import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError } from '../errors';
import { isStaff, readAdminIdentity, readIdentity } from '../identity';

/**
 * Contract tests for `readIdentity` — who is operating the console.
 *
 * The five outcomes exist because collapsing them caused a real bug: a
 * transient API failure looked identical to "not signed in", so `requireAdmin`
 * threw an operator to the sign-in page over a hiccup. `unavailable` (the
 * API could not be asked) is NOT "not signed in", and `expired` (renewable)
 * is NOT "rejected" (unusable).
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

function userEnvelope(role: string): {
  data: { id: string; email: string; fullName: string; role: string };
} {
  return {
    data: {
      id: 'op-1',
      email: 'admin@nest.test',
      fullName: 'Ops Admin',
      role,
    },
  };
}

beforeEach(() => {
  mockReadSession.mockReset();
  mockRenewalWasJustAttempted.mockReset();
  mockCurrentUser.mockReset();
  mockRenewalWasJustAttempted.mockResolvedValue(false);
});

describe('readIdentity', () => {
  it('returns unauthenticated without a session, and never calls the API', async () => {
    mockReadSession.mockResolvedValue(null);

    await expect(readIdentity()).resolves.toEqual({ status: 'unauthenticated' });
    expect(mockCurrentUser).not.toHaveBeenCalled();
  });

  it('returns the operator with server-derived initials for a staff role', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockResolvedValue(userEnvelope('ADMIN'));

    await expect(readIdentity()).resolves.toEqual({
      status: 'ok',
      identity: {
        id: 'op-1',
        email: 'admin@nest.test',
        fullName: 'Ops Admin',
        role: 'ADMIN',
        initials: 'OA',
      },
    });
  });

  it('accepts SUPER_ADMIN as staff', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockResolvedValue(userEnvelope('SUPER_ADMIN'));

    await expect(readIdentity()).resolves.toMatchObject({ status: 'ok' });
  });

  it('returns unauthenticated for a valid non-staff session — never rejected', async () => {
    // A customer token is perfectly good; it simply is not for this console.
    // It must NOT go through the renewal route (which would rotate a working
    // refresh token for no reason).
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockResolvedValue(userEnvelope('CUSTOMER'));

    await expect(readIdentity()).resolves.toEqual({ status: 'unauthenticated' });
  });

  it('returns expired for an expired access token', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockRejectedValue(
      new ApiError('expired', 401, 'TOKEN_EXPIRED', 'expired'),
    );

    await expect(readIdentity()).resolves.toEqual({ status: 'expired' });
  });

  it('returns unavailable — not unauthenticated — on a network failure', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockRejectedValue(
      new ApiError('network', 0, 'NETWORK_ERROR', 'connect ECONNREFUSED'),
    );

    await expect(readIdentity()).resolves.toEqual({
      status: 'unavailable',
      reason: 'connect ECONNREFUSED',
    });
  });

  it('returns unavailable on a 5xx', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockRejectedValue(
      new ApiError('server', 500, 'INTERNAL_ERROR', 'boom'),
    );

    await expect(readIdentity()).resolves.toMatchObject({ status: 'unavailable' });
  });

  it('returns rejected when the API refuses the credential', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockRejectedValue(
      new ApiError('forbidden', 403, 'FORBIDDEN', 'no'),
    );

    await expect(readIdentity()).resolves.toEqual({ status: 'rejected' });
  });
});

describe('readAdminIdentity', () => {
  it('returns the identity on ok, and null otherwise', async () => {
    mockReadSession.mockResolvedValue(SESSION);
    mockCurrentUser.mockResolvedValue(userEnvelope('ADMIN'));

    await expect(readAdminIdentity()).resolves.toMatchObject({
      email: 'admin@nest.test',
    });

    mockReadSession.mockResolvedValue(null);

    await expect(readAdminIdentity()).resolves.toBeNull();
  });
});

describe('isStaff', () => {
  it('admits ADMIN and SUPER_ADMIN only', () => {
    expect(isStaff('ADMIN')).toBe(true);
    expect(isStaff('SUPER_ADMIN')).toBe(true);
    expect(isStaff('CUSTOMER')).toBe(false);
  });
});
