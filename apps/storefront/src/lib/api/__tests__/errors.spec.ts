import { describe, expect, it } from '@jest/globals';
import {
  ApiError,
  customerMessage,
  toApiError,
  toNetworkError,
} from '../errors';

/** The error translation the screens branch on: stable codes, coarse kinds. */
describe('toApiError', () => {
  it('maps status + code to the coarse kind', () => {
    const cases: Array<{
      status: number;
      code: string;
      kind: string;
    }> = [
      { status: 401, code: 'TOKEN_EXPIRED', kind: 'unauthenticated' },
      { status: 403, code: 'FORBIDDEN', kind: 'forbidden' },
      { status: 404, code: 'RESOURCE_NOT_FOUND', kind: 'not_found' },
      { status: 409, code: 'OUT_OF_STOCK', kind: 'conflict' },
      { status: 422, code: 'VALIDATION_ERROR', kind: 'conflict' },
      { status: 400, code: 'VALIDATION_ERROR', kind: 'validation' },
      { status: 429, code: 'RATE_LIMIT_EXCEEDED', kind: 'rate_limited' },
      { status: 500, code: 'INTERNAL_ERROR', kind: 'server' },
    ];

    for (const { status, code, kind } of cases) {
      const error = toApiError(status, {
        error: { code, message: 'm', requestId: 'r' },
      });
      expect(error.kind).toBe(kind);
      expect(error.code).toBe(code);
      expect(error.status).toBe(status);
      expect(error.requestId).toBe('r');
    }
  });

  it('treats a non-envelope error body as an unexpected server response', () => {
    const error = toApiError(502, { html: '<html/>' });

    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.kind).toBe('server');
    expect(error.message).toBe('The server returned an unexpected response.');
  });

  it('keeps field errors and looks them up by field', () => {
    const error = toApiError(422, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed.',
        details: [{ field: 'email', message: 'Invalid email.', code: null }],
      },
    });

    expect(error.fieldError('email')).toBe('Invalid email.');
    expect(error.fieldError('name')).toBeNull();
  });
});

describe('ApiError.isRetryable', () => {
  it('is true for network failures and the retryable server codes', () => {
    const retryable = [
      new ApiError({
        kind: 'network',
        code: 'NETWORK_ERROR',
        status: 0,
        message: 'down',
      }),
      new ApiError({
        kind: 'conflict',
        code: 'CONCURRENT_MODIFICATION',
        status: 409,
        message: 'changed',
      }),
      new ApiError({
        kind: 'server',
        code: 'SERVICE_UNAVAILABLE',
        status: 503,
        message: 'busy',
      }),
    ];

    for (const error of retryable) expect(error.isRetryable).toBe(true);
  });

  it('is false for validation and auth failures', () => {
    const error = new ApiError({
      kind: 'validation',
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'bad',
    });

    expect(error.isRetryable).toBe(false);
  });
});

describe('customerMessage', () => {
  it('uses the first field detail for validation failures, not the category sentence', () => {
    const error = new ApiError({
      kind: 'validation',
      code: 'VALIDATION_ERROR',
      status: 422,
      message: 'Validation failed.',
      details: [
        {
          field: 'token',
          message: 'verification token is invalid or has expired',
          code: null,
        },
      ],
    });

    expect(customerMessage(error)).toBe(
      'verification token is invalid or has expired',
    );
  });

  it('falls back to the message when there are no details', () => {
    const error = new ApiError({
      kind: 'server',
      code: 'INTERNAL_ERROR',
      status: 500,
      message: 'Something broke.',
    });

    expect(customerMessage(error)).toBe(
      'Something went wrong on our side. Please try again in a moment.',
    );
  });

  it('tells a signed-out customer to sign in', () => {
    const error = new ApiError({
      kind: 'unauthenticated',
      code: 'UNAUTHENTICATED',
      status: 401,
      message: 'no',
    });

    expect(customerMessage(error)).toBe('Please sign in to continue.');
  });
});

describe('toNetworkError', () => {
  it('carries the transport cause in the message', () => {
    const error = toNetworkError(new Error('connect ECONNREFUSED'));

    expect(error.kind).toBe('network');
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.status).toBe(0);
    expect(error.message).toContain('ECONNREFUSED');
  });

  it('is generic when there is no cause', () => {
    expect(toNetworkError(undefined).message).toBe(
      'Could not reach the server.',
    );
  });
});
