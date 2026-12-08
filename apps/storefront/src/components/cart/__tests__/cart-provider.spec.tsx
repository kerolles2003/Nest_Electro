import { describe, expect, it, jest } from '@jest/globals';
import { renderToString } from 'react-dom/server';
import { CartProvider, useCart } from '../CartProvider';
import type { Cart } from '@/lib/api/types';

/**
 * The server-rendered initial cart: the root layout reads the cart on the
 * server and hands it to `CartProvider` as `initialCart`, so the badge, the
 * drawer and `/cart` paint a real basket on first paint instead of an empty
 * shell that fills in after hydration.
 *
 * These tests render to a string (no DOM, no effects): they prove the
 * server-rendered HTML already contains the cart, and that rendering it
 * performs NO client fetch — `readCartView` is never called during the
 * render. The re-read after hydration is an effect and is covered by the
 * storefront e2e journey, not here.
 */
jest.mock('@/actions/cart-view.actions', () => ({
  readCartView: jest.fn(),
  addToCartView: jest.fn(),
  setCartQuantityView: jest.fn(),
  removeFromCartView: jest.fn(),
}));

jest.mock('@/stores/guest-cart-store', () => {
  const state = {
    items: [],
    add: jest.fn(),
    setQuantity: jest.fn(),
    remove: jest.fn(),
  };
  const useGuestCartStore = Object.assign(
    (selector: (s: typeof state) => unknown) => selector(state),
    {
      persist: {
        hasHydrated: () => true,
        onFinishHydration: () => () => undefined,
      },
      getState: () => state,
    },
  );
  return { useGuestCartStore };
});

import { readCartView } from '@/actions/cart-view.actions';

const mockReadCartView = readCartView as unknown as jest.Mock;

const MONEY = { amount: 38000, currency: 'EGP', formatted: '380.00' };

const CART: Cart = {
  items: [
    {
      productId: 'p-1',
      sku: 'SCREWDRIVER-64',
      slug: 'precision-screwdriver-set-64',
      name: 'Precision Screwdriver Set',
      imagePublicId: null,
      quantity: 2,
      effectiveQuantity: 2,
      availableQuantity: 10,
      unitPrice: MONEY,
      previousUnitPrice: MONEY,
      lineTotal: { amount: 76000, currency: 'EGP', formatted: '760.00' },
      status: 'OK',
    },
  ],
  itemCount: 1,
  totalQuantity: 2,
  itemsSubtotal: { amount: 76000, currency: 'EGP', formatted: '760.00' },
  currency: 'EGP',
  hasBlockingIssues: false,
  updatedAt: null,
  expiresAt: null,
};

function Probe() {
  const { cart, totalQuantity, signedIn } = useCart();

  return (
    <div>
      {`signedIn:${String(signedIn)} qty:${totalQuantity} first:${cart?.items[0]?.name ?? 'none'}`}
    </div>
  );
}

describe('CartProvider server-rendered initial cart', () => {
  it('renders the server cart in the first paint, with no client fetch', () => {
    const html = renderToString(
      <CartProvider signedIn initialCart={CART}>
        <Probe />
      </CartProvider>,
    );

    expect(html).toContain('signedIn:true');
    expect(html).toContain('qty:2');
    expect(html).toContain('Precision Screwdriver Set');
    expect(mockReadCartView).not.toHaveBeenCalled();
  });

  it('renders an empty basket for a visitor with no initial cart', () => {
    const html = renderToString(
      <CartProvider signedIn={false} initialCart={null}>
        <Probe />
      </CartProvider>,
    );

    expect(html).toContain('signedIn:false');
    expect(html).toContain('qty:0');
    expect(html).toContain('first:none');
    expect(mockReadCartView).not.toHaveBeenCalled();
  });

  it('throws when useCart is used outside the provider', () => {
    expect(() => renderToString(<Probe />)).toThrow(
      'useCart must be used inside <CartProvider>',
    );
  });
});
