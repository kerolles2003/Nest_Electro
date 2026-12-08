import type { CartLine } from '@/lib/api/types';

/**
 * What the API says about a line that is not simply `OK`.
 *
 * The drawer and the full cart page render the same line statuses, and this
 * wording was copy-pasted between them — two copies that would drift the
 * moment one changed. A flagged line is KEPT and explained rather than
 * removed: a basket that quietly loses an item is a basket the customer
 * stops believing, and the API deliberately returns those lines with a
 * status for exactly this reason.
 *
 * `effectiveQuantity` — not `quantity` — is what will actually be ordered
 * when the two differ, so it is what the notice states.
 */
export function lineNotice(line: CartLine): string | null {
  switch (line.status) {
    case 'OK':
      return null;
    case 'PRICE_CHANGED':
      return `Price changed — now ${line.unitPrice.formatted}`;
    case 'REDUCED_STOCK':
      return `Only ${String(line.availableQuantity)} left — ${String(line.effectiveQuantity)} will be ordered`;
    case 'OUT_OF_STOCK':
      return 'Out of stock — remove it to continue';
    case 'UNAVAILABLE':
      return 'No longer available — remove it to continue';
  }
}
