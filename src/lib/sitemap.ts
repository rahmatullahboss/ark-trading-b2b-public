import { normalizeProductSlugToken, productUrlSlug } from './productSlug';

export interface ProductSitemapRow {
  id: string;
  url_slug?: string | null;
  brand?: string | null;
  model?: string | null;
  category?: string | null;
}

export function getBrandSitemapSlugs(brands: string[]): string[] {
  return [...new Set(
    brands
      .map(normalizeProductSlugToken)
      .map((slug) => slug === 'cat' ? 'caterpillar' : slug)
      .filter(Boolean),
  )];
}

export function getProductSitemapSlug(product: ProductSitemapRow): string {
  const storedSlug = product.url_slug?.trim();
  if (storedSlug) return storedSlug;

  return productUrlSlug({
    id: product.id,
    brand: product.brand ?? '',
    model: product.model ?? '',
    category: product.category ?? '',
  });
}
