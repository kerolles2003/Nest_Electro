/**
 * @deprecated Legacy Supabase vocabulary — the API no longer speaks it.
 * The wire statuses are `PLACED | CONFIRMED | SHIPPED | DELIVERED |
 * DELIVERY_FAILED | CANCELLED | RETURNED` (see `OrderStatus` in each
 * app's `lib/api/types.ts`, transcribed from the served OpenAPI
 * document). Nothing in the apps imports this; it stays only so the
 * package still compiles for legacy readers. Do not use for new code.
 */
export const OrderStatus = {
  PENDING_PAYMENT: 'pending_payment',
  PAID: 'paid',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
} as const;
/** @deprecated See the `OrderStatus` const above — legacy vocabulary. */
export type OrderStatus = typeof OrderStatus[keyof typeof OrderStatus];

/**
 * @deprecated Legacy Supabase vocabulary — the wire payment statuses are
 * `PENDING | PENDING_VERIFICATION | VERIFICATION_REJECTED | PAID |
 * REFUNDED` (see `PaymentStatus` in each app's `lib/api/types.ts`).
 * Nothing in the apps imports this. Do not use for new code.
 */
export const PaymentStatus = {
  PENDING: 'pending',
  AUTHORIZED: 'authorized',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded',
} as const;
/** @deprecated See the `PaymentStatus` const above — legacy vocabulary. */
export type PaymentStatus = typeof PaymentStatus[keyof typeof PaymentStatus];

/**
 * @deprecated Legacy Supabase vocabulary — the API has no fulfilment
 * status field; orders carry `status` + `payment.status`. Nothing in the
 * apps imports this. Do not use for new code.
 */
export const FulfillmentStatus = {
  UNFULFILLED: 'unfulfilled',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  RETURNED: 'returned',
} as const;
/** @deprecated See the `FulfillmentStatus` const above — legacy vocabulary. */
export type FulfillmentStatus = typeof FulfillmentStatus[keyof typeof FulfillmentStatus];

export const UserRole = {
  CUSTOMER: 'customer',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
} as const;
export type UserRole = typeof UserRole[keyof typeof UserRole];

export const ModerationStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;
export type ModerationStatus = typeof ModerationStatus[keyof typeof ModerationStatus];

export const InventoryTransactionType = {
  PURCHASE: 'purchase',
  SALE: 'sale',
  RETURN: 'return',
  ADJUSTMENT: 'adjustment',
  RESERVATION: 'reservation',
  RESERVATION_RELEASE: 'reservation_release',
  DAMAGED: 'damaged',
} as const;
export type InventoryTransactionType = typeof InventoryTransactionType[keyof typeof InventoryTransactionType];

export const CompatibilityType = {
  WORKS_WITH: 'works_with',
  REQUIRES: 'requires',
  REPLACES: 'replaces',
  ACCESSORY_FOR: 'accessory_for',
} as const;
export type CompatibilityType = typeof CompatibilityType[keyof typeof CompatibilityType];
