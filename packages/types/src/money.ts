/**
 * Money formatting and minor/major conversion — the ONE place an amount
 * becomes a string or changes units on the frontend.
 *
 * ## Why one module
 *
 * Before this, the same conversion lived in four places with three
 * different answers: the shared `ProductCard` rounded (`Math.round`, so
 * 149.99 EGP showed as 150), the product page kept two decimals, and the
 * admin table always showed two decimals plus "EGP". The same product
 * showed different prices in the grid and on its own page. The codebase
 * had already paid for the ×100 variant of this bug twice (see the
 * comments in the admin customers screen about "EGP 5,000 for fifty
 * pounds").
 *
 * ## The rule
 *
 * Amounts are integer minor units (piastres) everywhere except at the
 * display edge. `formatMoneyMajor` shows fractions only when there are
 * any: whole-pound prices render as `280`, not `280.00`. `toMinor` rounds
 * rather than truncates: 12.345 typed into a price box is 1235 piastres,
 * not 1234.
 *
 * This is display conversion only. Nothing is added, compared or totalled
 * here — every amount a customer is asked to PAY still comes from the
 * server as a pre-formatted `Money` string (MONEY-MODEL.md: "never do
 * money arithmetic on the client").
 */

/** Display locale for amounts: Latin digits with comma grouping. */
const LOCALE = 'en-EG';

/** Major units (EGP) → the string a person reads. */
export function formatMoneyMajor(major: number): string {
  return major.toLocaleString(LOCALE, {
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** Integer minor units (piastres) → the string a person reads. */
export function formatMoneyMinor(minor: number): string {
  return formatMoneyMajor(minor / 100);
}

/** Minor units → major units. Display conversion only. */
export function toMajor(minor: number): number {
  return minor / 100;
}

/** Major units → integer minor units. Rounds; see the module comment. */
export function toMinor(major: number): number {
  return Math.round(major * 100);
}
