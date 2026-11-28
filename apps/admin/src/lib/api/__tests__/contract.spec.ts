import { describe, expect, it } from '@jest/globals';
import openapi from '../../../../../../docs/api/openapi.v1.json';

/**
 * The admin's hand-copied contract, checked against the served OpenAPI
 * document — the check the previous mission's reconciliation (F-SH-01)
 * claimed and then missed one field on.
 *
 * The case that created this test: `AdminCustomerSummary` declared a
 * `formattedTotalSpent` the API never sends, and the customers screen
 * rendered a blank "Total spent" column for every customer (F-01). The
 * live API was also checked directly (`GET /admin/customers` returns no
 * such field). If the API ever gains the field, this test fails and the
 * type can be re-added deliberately — it cannot silently drift again.
 *
 * This pins the DOCUMENT side. The code side is pinned by
 * `customers.spec.ts` (the mapper formats `totalSpent` minor units).
 */
type Schema = {
  properties?: Record<string, { type?: string; enum?: string[] }>;
  required?: string[];
};

const schemas = (
  openapi as unknown as {
    components: { schemas: Record<string, Schema> };
  }
).components.schemas;

function properties(name: string): Record<string, { type?: string; enum?: string[] }> {
  const schema = schemas[name];

  if (!schema || !schema.properties) {
    throw new Error(`OpenAPI schema ${name} has no properties`);
  }

  return schema.properties;
}

describe('AdminCustomerDto', () => {
  it('sends totalSpent in minor units and no formattedTotalSpent', () => {
    const props = properties('AdminCustomerDto');

    expect(props['totalSpent']?.type).toBe('number');
    expect(props).not.toHaveProperty('formattedTotalSpent');
  });

  it('requires the fields the admin type declares', () => {
    const required = schemas['AdminCustomerDto']?.required ?? [];

    for (const field of [
      'id',
      'email',
      'fullName',
      'phone',
      'role',
      'emailVerified',
      'orderCount',
      'totalSpent',
    ]) {
      expect(required).toContain(field);
    }
  });
});

describe('PaginationMetaDto', () => {
  it('uses hasPrev, not hasPrevious', () => {
    const props = properties('PaginationMetaDto');

    expect(props).toHaveProperty('hasPrev');
    expect(props).not.toHaveProperty('hasPrevious');
  });
});

describe('AuthUserDto', () => {
  it('sends emailVerified as a boolean, never a timestamp', () => {
    expect(properties('AuthUserDto')['emailVerified']?.type).toBe('boolean');
  });
});

describe('OrderDto', () => {
  it('has the lifecycle statuses the admin type declares', () => {
    const statuses = properties('OrderDto')['status']?.enum ?? [];

    // The wire values are UPPER_SNAKE; the admin's OrderStatus type carries
    // the same seven, and the status badge lowercases for its style lookup
    // (status-badge.tsx normalizes with toLowerCase()).
    expect(statuses).toEqual([
      'PLACED',
      'CONFIRMED',
      'SHIPPED',
      'DELIVERED',
      'DELIVERY_FAILED',
      'CANCELLED',
      'RETURNED',
    ]);
  });
});
