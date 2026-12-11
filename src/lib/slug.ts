/**
 * Slug normalization helpers used by Machine Guide (and any future content).
 *
 * normalizeSlug  — generic string -> url-safe slug.
 * slugifyFromTitle — convenience for turning a free-text title into a slug.
 *
 * Both are pure functions and unit-tested.
 */

const VALID_CHARS = /[^a-z0-9-]+/g;
const REPEATED_HYPHEN = /-+/g;

export function normalizeSlug(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(VALID_CHARS, '')
    .replace(REPEATED_HYPHEN, '-')
    .replace(/^-+|-+$/g, '');
}

export function slugifyFromTitle(title: string): string {
  return normalizeSlug(title);
}
