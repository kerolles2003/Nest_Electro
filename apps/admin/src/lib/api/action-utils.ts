/**
 * Small helpers shared by the server actions.
 *
 * These used to be copy-pasted between `product.actions.ts` and
 * `category-brand.actions.ts` — byte-identical, so a fix to one would
 * silently leave the other wrong. They live here, in a plain module, rather
 * than beside the actions: a module marked `'use server'` may export async
 * functions and nothing else, so a shared value exported from an action
 * file would be stripped from the client bundle (see `action-state.ts`
 * for the time that actually happened).
 */

/** A trimmed string, or `null` — never the empty string, which the API reads as a value. */
export function orNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed === '' ? null : trimmed;
}

/**
 * Turns the API's `details[]` into per-field messages the form can mark inputs
 * with, so an operator is told WHICH box is wrong rather than reading a
 * sentence at the top of a long form and hunting for it.
 */
export function fieldErrorsFrom(error: {
  readonly details?: readonly { readonly field?: string | null; readonly message: string }[];
}): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const detail of error.details ?? []) {
    const field = detail.field ?? '';

    if (field !== '' && errors[field] === undefined) errors[field] = detail.message;
  }

  return errors;
}
