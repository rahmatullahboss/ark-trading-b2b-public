import { SITE_DOMAIN } from './config';
import { getSeoDescription } from './seo';
import { inventorySchemaCondition } from './inventoryCondition';
import { getSiteMediaUrl } from './siteMedia';

export interface ProductSchemaProduct {
  id?: string;
  slug: string;
  urlSlug?: string;
  name_en?: string;
  name_ja?: string;
  name?: string;
  nameJa?: string;
  brand: string;
  model: string;
  category?: string;
  condition?: string;
  price?: number | string | null;
  currency?: string;
  status?: string;
}

interface BuildProductSchemaInput {
  product: ProductSchemaProduct;
  image?: string;
  locale: 'en' | 'ja';
}

function getOfferAvailability(status?: string): string {
  switch (status?.trim().toLowerCase()) {
    case 'sold_out':
      return 'https://schema.org/OutOfStock';
    case 'coming_soon':
      return 'https://schema.org/PreOrder';
    default:
      return 'https://schema.org/InStock';
  }
}

function parseOfferPrice(
  rawPrice: ProductSchemaProduct['price'],
  explicitCurrency?: string,
): { price: number; priceCurrency: string } | null {
  if (rawPrice == null) return null;

  if (typeof rawPrice === 'number') {
    if (!Number.isFinite(rawPrice) || rawPrice < 0) return null;
    return {
      price: rawPrice,
      priceCurrency: explicitCurrency?.trim().toUpperCase() || 'JPY',
    };
  }

  const text = rawPrice.trim();
  if (!text || /ask|quote|contact|call|poa|on\s*request/i.test(text)) return null;

  const numberMatch = text.match(/\d[\d,]*(?:\.\d+)?/);
  if (!numberMatch) return null;

  const price = Number(numberMatch[0].replace(/,/g, ''));
  if (!Number.isFinite(price) || price < 0) return null;

  const requestedCurrency = explicitCurrency?.trim().toUpperCase();
  const priceCurrency = requestedCurrency
    || (/US\$|USD|\$/i.test(text) ? 'USD' : /JPY|¥|￥/i.test(text) ? 'JPY' : 'JPY');

  return { price, priceCurrency };
}

export function buildProductSchema({ product, image, locale }: BuildProductSchemaInput) {
  const stableProductId = product.id || product.slug || product.urlSlug || '';
  const canonicalSlug = product.urlSlug || product.slug || product.id || '';
  const name = locale === 'en'
    ? (product.name_en || product.name || product.nameJa || product.name_ja || product.model)
    : (product.name_ja || product.nameJa || product.name || product.name_en || product.model);
  const conditionOrg = inventorySchemaCondition(product.condition);
  const fallbackImage = getSiteMediaUrl('logoGolden');
  const resolvedImage = image || fallbackImage;
  const imageUrl = resolvedImage.startsWith('http') ? resolvedImage : `${SITE_DOMAIN}${resolvedImage}`;
  const productUrl = `${SITE_DOMAIN}${locale === 'en' ? '/en' : ''}/inventory/${canonicalSlug}/`;
  const offerPrice = parseOfferPrice(product.price, product.currency);

  // Google Product snippets require an Offer, Review, or AggregateRating.
  // Quote-only inventory has none of those, so emitting a bare Product node
  // creates a critical rich-result error. Keep the page indexable and rely on
  // its normal metadata + Breadcrumb schema until a real price is available.
  if (!offerPrice) return null;

  return {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name,
    url: productUrl,
    image: imageUrl,
    description: getSeoDescription(`${product.brand} ${product.model} ${name}`),
    sku: stableProductId,
    category: product.category || product.model,
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: offerPrice.priceCurrency,
      price: offerPrice.price,
      ...(conditionOrg ? { itemCondition: conditionOrg } : {}),
      availability: getOfferAvailability(product.status),
    },
  };
}
