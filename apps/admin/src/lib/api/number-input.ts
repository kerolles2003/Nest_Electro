import { toMinor } from '@nest/types';

/**
 * Strict number parsing for operator-typed fields.
 *
 * `Number.parseFloat` / `Number.parseInt` accept trailing garbage — `"12abc"`
 * parses as 12, `"1.9"` as 1 — so a typo in a price or sort box vanished into
 * a wrong number instead of being reported. These parsers accept ONLY a full
 * numeric string (optional sign, digits, optional fraction for floats).
 * Anything else is `null`, and the callers turn that into a field error.
 */
export function parseStrictFloat(raw: string): number | null {
  const trimmed = raw.trim();

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;

  const value = Number.parseFloat(trimmed);

  return Number.isFinite(value) ? value : null;
}

export function parseStrictInt(raw: string): number | null {
  const trimmed = raw.trim();

  if (!/^-?\d+$/.test(trimmed)) return null;

  const value = Number.parseInt(trimmed, 10);

  return Number.isFinite(value) ? value : null;
}

/** The shape a validation failure takes at the action boundary. */
export interface FieldErrorResult {
  ok: false;
  error: string;
  fieldErrors: Record<string, string>;
}

/**
 * EGP as a person types it → piastres as the API stores it.
 *
 * Rounding is the shared `toMinor` (@nest/types): 12.345 typed into a price
 * box is a typo, not an instruction to drop a third of a piastre, and
 * rounding to the nearest minor unit is the behaviour that surprises nobody.
 * A blank field is `null`, which is how a sale is ended and a cost price
 * cleared — distinct from zero, which would be a claim that the thing is free.
 * A non-numeric string is also `null`; the callers distinguish blank from
 * garbage by looking at the raw input.
 */
export function toPiastres(egp: string | number | null | undefined): number | null {
  if (egp === null || egp === undefined || egp === '') return null;
  if (typeof egp === 'number') return Number.isFinite(egp) ? toMinor(egp) : null;

  const value = parseStrictFloat(egp);

  return value === null ? null : toMinor(value);
}

/**
 * A missing, unparseable or zero base price fails HERE with a field error.
 * A cleared price box used to send a 0 EGP product to the API — which refused
 * it (`@Min(1)`) with a 400 the form could only show as a generic failure.
 * The API's rule is mirrored here so the operator is told which box is wrong
 * before the round trip. Garbage (`"12abc"`) gets its own message: it is not
 * "greater than zero" that is wrong with it, it is not a number at all.
 */
export function checkedBasePrice(
  raw: string | number | null | undefined,
): number | FieldErrorResult {
  const basePrice = toPiastres(raw);

  if (basePrice === null) {
    const message =
      raw !== null && raw !== undefined && String(raw).trim() !== ''
        ? 'Enter a valid base price.'
        : 'Enter a base price greater than zero.';
    return { ok: false, error: message, fieldErrors: { basePrice: message } };
  }

  if (basePrice <= 0) {
    const message = 'Enter a base price greater than zero.';
    return { ok: false, error: message, fieldErrors: { basePrice: message } };
  }

  return basePrice;
}

/**
 * An empty sort order means "no explicit order" and is omitted; a non-empty
 * one that is not a whole number is an error. The old code silently dropped a
 * NaN sort order — and `parseInt` silently accepted `"12abc"` as 12 — so a
 * typo in the box vanished instead of being reported.
 */
export function checkedSortOrder(raw: string): number | null | FieldErrorResult {
  if (raw.trim() === '') return null;

  const sortOrder = parseStrictInt(raw);

  if (sortOrder === null) {
    const message = 'Sort order must be a whole number.';
    return { ok: false, error: message, fieldErrors: { sortOrder: message } };
  }

  return sortOrder;
}

/**
 * Reads a numeric `FormData` field strictly.
 *
 * Missing, blank, or trailing-garbage → `undefined`, so a zod schema that
 * requires the number reports it (instead of `parseFloat(...) || 0` silently
 * turning a mistyped coupon value into a 0-value coupon, which the schema
 * then happily accepts). Callers that allow an empty field map `undefined`
 * to `null` themselves before validation.
 */
export function strictFormNumber(formData: FormData, key: string): number | undefined {
  const raw = formData.get(key);

  if (typeof raw !== 'string') return undefined;

  return parseStrictFloat(raw) ?? undefined;
}
