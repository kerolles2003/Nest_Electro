import { describe, expect, it } from '@jest/globals';
import {
  formatMoneyMajor,
  formatMoneyMinor,
  toMajor,
  toMinor,
} from '../money';

/**
 * The shared money module is the ONE place an amount becomes a string or
 * changes units on the frontend. The 149.99 case is the regression that
 * created it: the old shared card rounded with `Math.round`, so 149.99 EGP
 * showed as 150 in the grid and 149.99 on its own page.
 */
describe('formatMoneyMinor', () => {
  it('renders whole pounds without decimals', () => {
    expect(formatMoneyMinor(28000)).toBe('280');
  });

  it('keeps the 149.99 the old card rounded to 150', () => {
    expect(formatMoneyMinor(14999)).toBe('149.99');
  });

  it('renders zero as 0', () => {
    expect(formatMoneyMinor(0)).toBe('0');
  });

  it('groups thousands', () => {
    expect(formatMoneyMinor(187500)).toBe('1,875');
  });
});

describe('formatMoneyMajor', () => {
  it('shows fractions only when there are any', () => {
    expect(formatMoneyMajor(280)).toBe('280');
    expect(formatMoneyMajor(149.99)).toBe('149.99');
  });
});

describe('toMinor / toMajor', () => {
  it('rounds to the nearest minor unit instead of truncating', () => {
    expect(toMinor(12.345)).toBe(1235);
    expect(toMinor(12.344)).toBe(1234);
  });

  it('converts minor units back to major units', () => {
    expect(toMajor(14999)).toBeCloseTo(149.99);
    expect(toMajor(0)).toBe(0);
  });
});
