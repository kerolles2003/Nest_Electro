/**
 * URL slug from a display name: lowercase, ASCII letters/digits/spaces/
 * hyphens only, runs collapsed, no leading/trailing hyphen.
 *
 * One copy, used by the category manager, the brand manager and the product
 * form — it was byte-identical in all three, and three copies would drift
 * the moment one of them learned a new character rule.
 */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
