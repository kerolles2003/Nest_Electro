import { describe, expect, it } from '@jest/globals';
import { buildCustomerOrderMap } from '../../customers';
import type { AdminCustomerSummary } from '../types';

/**
 * Regression tests for the customers "Total spent" column (F-01).
 *
 * The API sends `totalSpent` in MINOR units and no `formattedTotalSpent` —
 * a previous version of the screen read the phantom field and rendered a
 * blank column for every customer. The mapper formats at the display edge
 * through the shared money module, exactly like the product table.
 */
function summary(overrides: Partial<AdminCustomerSummary>): AdminCustomerSummary {
  return {
    id: 'c-1',
    email: 'a@example.com',
    fullName: 'Ahmed Ali',
    phone: null,
    role: 'CUSTOMER',
    emailVerified: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    orderCount: 0,
    totalSpent: 0,
    lastOrderAt: null,
    ...overrides,
  };
}

describe('buildCustomerOrderMap', () => {
  it('formats minor units as pounds with the EGP suffix', () => {
    const map = buildCustomerOrderMap([
      summary({ id: 'c-1', orderCount: 7, totalSpent: 187500 }),
    ]);

    expect(map['c-1']).toEqual({ count: 7, spent: '1,875 EGP' });
  });

  it('does not inflate by a hundred: 5000 piastres is 50 EGP', () => {
    const map = buildCustomerOrderMap([
      summary({ id: 'c-1', orderCount: 1, totalSpent: 5000 }),
    ]);

    expect(map['c-1']?.spent).toBe('50 EGP');
  });

  it('renders a customer who never ordered as 0 EGP', () => {
    const map = buildCustomerOrderMap([
      summary({ id: 'c-1', orderCount: 0, totalSpent: 0 }),
    ]);

    expect(map['c-1']).toEqual({ count: 0, spent: '0 EGP' });
  });

  it('keeps piastres: 14999 is 149.99 EGP, not 150', () => {
    const map = buildCustomerOrderMap([
      summary({ id: 'c-1', orderCount: 2, totalSpent: 14999 }),
    ]);

    expect(map['c-1']?.spent).toBe('149.99 EGP');
  });

  it('returns an empty map for no customers', () => {
    expect(buildCustomerOrderMap([])).toEqual({});
  });
});
