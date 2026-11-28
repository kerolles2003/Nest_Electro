import { formatMoneyMinor } from '@nest/types';
import type { AdminCustomerSummary } from './api/types';

/**
 * What one customer has spent, as the table renders it.
 *
 * The API sends `totalSpent` in MINOR units (piastres) — see
 * `AdminCustomerDto` in the served OpenAPI document. There is no
 * `formattedTotalSpent` on the wire (a previous version of this screen
 * read one and rendered a blank column for every customer; the live API
 * was checked 2026-11-28 and returns no such field). Formatting happens
 * HERE, at the display edge, through the shared money module — the same
 * rule as the product table (`${formatMoneyMinor(minor)} EGP`).
 */
export interface CustomerOrderStats {
  count: number;
  /** Pre-formatted for display, e.g. `"50 EGP"`. */
  spent: string;
}

/** Builds the per-customer order stats the customers table renders. */
export function buildCustomerOrderMap(
  customers: readonly AdminCustomerSummary[],
): Record<string, CustomerOrderStats> {
  const orderMap: Record<string, CustomerOrderStats> = {};

  for (const c of customers) {
    orderMap[c.id] = { count: c.orderCount, spent: `${formatMoneyMinor(c.totalSpent)} EGP` };
  }

  return orderMap;
}
