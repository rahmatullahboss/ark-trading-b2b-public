const REF_SUFFIX_RE = /[a-f0-9]{8,}$/i;

export const CATEGORY_SLUG_OVERRIDES: Record<string, string> = {
  mini_excavator: 'mini-excavator',
  wheel_loader: 'wheel-loader',
  dump_truck: 'dump-truck',
};

export interface ProductSlugInput {
  id: string;
  brand?: string;
  model: string;
  category: string;
  refNumber?: string | null;
}

export function normalizeProductSlugToken(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function shortUuidPrefix(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toLowerCase();
}

function categorySlug(category: string): string {
  if (CATEGORY_SLUG_OVERRIDES[category]) return CATEGORY_SLUG_OVERRIDES[category]!;
  return normalizeProductSlugToken(category);
}

export function productUrlSlug(input: ProductSlugInput): string {
  const parts = [
    normalizeProductSlugToken(input.brand),
    normalizeProductSlugToken(input.model),
    categorySlug(input.category),
  ].filter(Boolean);
  const suffix = normalizeProductSlugToken(input.refNumber) || shortUuidPrefix(input.id);
  const head = parts.join('-');
  return head ? `${head}-${suffix}` : suffix;
}

export function parseProductUrlSlug(slug: string): string | null {
  const m = slug.match(REF_SUFFIX_RE);
  return m ? m[0].toLowerCase() : null;
}
