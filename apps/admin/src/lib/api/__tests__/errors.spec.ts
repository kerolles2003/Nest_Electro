import { describe, expect, it } from '@jest/globals';
import {
  ApiError,
  operatorMessage,
  toApiError,
  toNetworkError,
} from '../errors';

/** The error classification the console branches on. */
describe('toApiError', () => {
  it('maps status + code to the coarse kind — the code decides on 401', () => {
    const cases: Array<{ status: number; code: string; kind: string }> = [
      { status: 401, code: 'TOKEN_EXPIRED', kind: 'expired' },
      { status: 401, code: 'TOKEN_INVALID', kind: 'expired' },
      { status: 401, code: 'UNAUTHENTICATED', kind: 'unauthenticated' },
      { status: 401, code: 'REFRESH_TOKEN_REUSED', kind: 'unauthenticated' },
      { status: 403, code: 'FORBIDDEN', kind: 'forbidden' },
      { status: 404, code: 'RESOURCE_NOT_FOUND', kind: 'not-found' },
      { status: 409, code: 'INVALID_STATE_TRANSITION', kind: 'conflict' },
      { status: 429, code: 'RATE_LIMIT_EXCEEDED', kind: 'throttled' },
      { status: 400, code: 'VALIDATION_ERROR', kind: 'validation' },
      { status: 422, code: 'VALIDATION_ERROR', kind: 'validation' },
      { status: 500, code: 'INTERNAL_ERROR', kind: 'server' },
    ];

    for (const { status, code, kind } of cases) {
      const error = toApiError(status, { error: { code, message: 'm' } });
      expect(error.kind).toBe(kind);
      expect(error.code).toBe(code);
      expect(error.status).toBe(status);
    }
  });

  it('treats a status with no rule as a server failure', () => {
    // Pins the dead-ternary fix: an unlisted status is 'server', full stop.
    const error = toApiError(418, { error: { code: 'TEAPOT', message: 'x' } });

    expect(error.kind).toBe('server');
  });

  it('defaults a missing code and message', () => {
    const error = toApiError(500, { error: {} });

    expect(error.code).toBe('UNKNOWN');
    expect(error.message).toBe('The request failed.');
  });

  it('parses field errors from details, and drops malformed entries', () => {
    const error = toApiError(422, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'bad',
        details: [
          { field: 'sku', message: 'SKU is required.' },
          { field: 7, message: 'nope' },
          'junk',
          { field: 'price', message: 'Must be positive.' },
        ],
      },
    });

    expect(error.details).toEqual([
      { field: 'sku', message: 'SKU is required.' },
      { field: 'price', message: 'Must be positive.' },
    ]);
  });

  it('has no field errors when details is not an array', () => {
    expect(toApiError(422, { error: { code: 'X', details: 'nope' } }).details).toEqual(
      [],
    );
  });
});

describe('operatorMessage', () => {
  it('tells the operator to reload on expiry — nothing was written', () => {
    const error = new ApiError('expired', 401, 'TOKEN_EXPIRED', 'expired');

    expect(operatorMessage(error)).toContain('Reload the page');
    expect(operatorMessage(error)).toContain('nothing was changed');
  });

  it('appends the reload hint to a conflict, keeping the API message', () => {
    const error = new ApiError(
      'conflict',
      409,
      'INVALID_STATE_TRANSITION',
      'Order is already shipped.',
    );

    expect(operatorMessage(error)).toBe(
      'Order is already shipped. Reload the order to see its current state.',
    );
  });

  it('is plain for network and server failures', () => {
    expect(
      operatorMessage(new ApiError('network', 0, 'NETWORK_ERROR', 'down')),
    ).toBe('The API could not be reached. Nothing was changed.');
    expect(
      operatorMessage(new ApiError('server', 500, 'INTERNAL_ERROR', 'boom')),
    ).toBe('The API failed to process that. Nothing was changed.');
  });
});

describe('toNetworkError', () => {
  it('carries the transport cause in the message', () => {
    const error = toNetworkError(new Error('connect ECONNREFUSED'));

    expect(error.kind).toBe('network');
    expect(error.message).toBe('connect ECONNREFUSED');
  });

  it('is generic when there is no cause', () => {
    expect(toNetworkError(undefined).message).toBe('The API could not be reached.');
  });
});
