import { describe, expect, it } from '@jest/globals';
import {
  checkedBasePrice,
  checkedSortOrder,
  parseStrictFloat,
  parseStrictInt,
  strictFormNumber,
  toPiastres,
} from '../number-input';

/**
 * Strict number parsing for operator-typed fields (F-07, F-09).
 *
 * `parseFloat`/`parseInt` accept trailing garbage — `"12abc"` parses as 12 —
 * so a typo vanished into a wrong number. These parsers accept ONLY a full
 * numeric string. A coupon value that is blank or garbage must fail
 * validation, never silently become a 0-value coupon.
 */
describe('parseStrictFloat', () => {
  it('accepts plain decimals and trims whitespace', () => {
    expect(parseStrictFloat('12.5')).toBe(12.5);
    expect(parseStrictFloat('  12.5  ')).toBe(12.5);
    expect(parseStrictFloat('-3.2')).toBe(-3.2);
    expect(parseStrictFloat('12')).toBe(12);
  });

  it('rejects trailing garbage, exponents, and empties', () => {
    expect(parseStrictFloat('12abc')).toBeNull();
    expect(parseStrictFloat('1e3')).toBeNull();
    expect(parseStrictFloat('1.2.3')).toBeNull();
    expect(parseStrictFloat('')).toBeNull();
    expect(parseStrictFloat('   ')).toBeNull();
    expect(parseStrictFloat('.')).toBeNull();
  });
});

describe('parseStrictInt', () => {
  it('accepts whole numbers only', () => {
    expect(parseStrictInt('12')).toBe(12);
    expect(parseStrictInt('-2')).toBe(-2);
    expect(parseStrictInt('  7 ')).toBe(7);
  });

  it('rejects fractions and trailing garbage', () => {
    expect(parseStrictInt('1.9')).toBeNull();
    expect(parseStrictInt('12abc')).toBeNull();
    expect(parseStrictInt('')).toBeNull();
  });
});

describe('toPiastres', () => {
  it('converts EGP to minor units, rounding to the nearest piastre', () => {
    expect(toPiastres('12.345')).toBe(1235);
    expect(toPiastres('12.50')).toBe(1250);
    expect(toPiastres(12.5)).toBe(1250);
  });

  it('returns null for blank input — distinct from zero', () => {
    expect(toPiastres('')).toBeNull();
    expect(toPiastres(null)).toBeNull();
    expect(toPiastres(undefined)).toBeNull();
  });

  it('returns null for garbage instead of a partial parse', () => {
    expect(toPiastres('12abc')).toBeNull();
  });
});

describe('checkedBasePrice', () => {
  it('accepts a valid price', () => {
    expect(checkedBasePrice('12.50')).toBe(1250);
    expect(checkedBasePrice('12.345')).toBe(1235);
  });

  it('rejects blank and zero with the greater-than-zero message', () => {
    for (const raw of ['', '0', '0.00', '-5']) {
      const result = checkedBasePrice(raw);
      expect(result).toEqual({
        ok: false,
        error: 'Enter a base price greater than zero.',
        fieldErrors: { basePrice: 'Enter a base price greater than zero.' },
      });
    }
  });

  it('rejects garbage with the valid-price message', () => {
    expect(checkedBasePrice('12abc')).toEqual({
      ok: false,
      error: 'Enter a valid base price.',
      fieldErrors: { basePrice: 'Enter a valid base price.' },
    });
  });
});

describe('checkedSortOrder', () => {
  it('accepts a whole number and treats blank as no explicit order', () => {
    expect(checkedSortOrder('3')).toBe(3);
    expect(checkedSortOrder('')).toBeNull();
    expect(checkedSortOrder('   ')).toBeNull();
  });

  it('rejects fractions and trailing garbage', () => {
    for (const raw of ['1.9', '12abc']) {
      expect(checkedSortOrder(raw)).toEqual({
        ok: false,
        error: 'Sort order must be a whole number.',
        fieldErrors: { sortOrder: 'Sort order must be a whole number.' },
      });
    }
  });
});

describe('strictFormNumber', () => {
  it('reads a numeric FormData field', () => {
    const form = new FormData();
    form.set('value', '12.5');

    expect(strictFormNumber(form, 'value')).toBe(12.5);
  });

  it('returns undefined for a missing, blank, or garbage field', () => {
    const form = new FormData();
    form.set('blank', '');
    form.set('garbage', '12abc');

    expect(strictFormNumber(form, 'missing')).toBeUndefined();
    expect(strictFormNumber(form, 'blank')).toBeUndefined();
    expect(strictFormNumber(form, 'garbage')).toBeUndefined();
  });
});
