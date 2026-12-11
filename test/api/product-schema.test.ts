import { describe, expect, it } from 'vitest';

import { buildProductSchema } from '../../src/lib/productSchema';

describe('product schema canonical URL', () => {
  const product = {
    id: '62d22183-2523-407e-a4df-5f505ebf1f3b',
    slug: '62d22183-2523-407e-a4df-5f505ebf1f3b',
    urlSlug: 'komatsu-pc25-1-mini-excavator-62d22183',
    name_en: 'Komatsu PC25-1 Mini Excavator',
    name_ja: 'コマツ PC25-1 ミニショベル',
    brand: 'Komatsu',
    model: 'PC25-1',
    category: 'mini_excavator',
    condition: 'used',
    price: 1250000,
    currency: 'JPY',
  };

  it('uses the SEO urlSlug for English Product and Offer URLs while keeping the stable product id as SKU', () => {
    const schema = buildProductSchema({ product, locale: 'en' });
    const expectedUrl = 'https://arktrading.co.jp/en/inventory/komatsu-pc25-1-mini-excavator-62d22183/';

    expect(schema?.url).toBe(expectedUrl);
    expect(schema?.['@id']).toBe(`${expectedUrl}#product`);
    expect(schema?.sku).toBe(product.id);
    expect(schema?.offers?.url).toBe(expectedUrl);
  });

  it('uses the same SEO urlSlug on the Japanese canonical path', () => {
    const schema = buildProductSchema({ product, locale: 'ja' });

    expect(schema?.url).toBe('https://arktrading.co.jp/inventory/komatsu-pc25-1-mini-excavator-62d22183/');
  });

  it('does not emit Product rich-result markup when the product is quote-only', () => {
    const schema = buildProductSchema({
      product: { ...product, price: 'Ask for price' },
      locale: 'en',
    });

    expect(schema).toBeNull();
  });

  it('emits a valid USD Offer for an explicitly priced US-dollar product', () => {
    const schema = buildProductSchema({
      product: { ...product, price: 'US$. 500', currency: undefined },
      locale: 'en',
    });

    expect(schema?.offers).toMatchObject({
      price: 500,
      priceCurrency: 'USD',
    });
  });

  it('keeps Offer availability aligned with product stock status', () => {
    const soldOut = buildProductSchema({
      product: { ...product, status: 'sold_out' },
      locale: 'en',
    });
    const comingSoon = buildProductSchema({
      product: { ...product, status: 'coming_soon' },
      locale: 'en',
    });

    expect(soldOut?.offers?.availability).toBe('https://schema.org/OutOfStock');
    expect(comingSoon?.offers?.availability).toBe('https://schema.org/PreOrder');
  });
});

describe('condition evidence', () => {
  const product = { slug: 'machine-123', brand: 'Example', model: 'X', price: 500, currency: 'USD' };
  it('does not infer new or used condition from ambiguous or missing values', () => {
    for (const condition of [undefined, '', '  ', 'Like new', 'not new', 'unknown', 'Excellent condition']) {
      const schema = buildProductSchema({ product: { ...product, condition }, locale: 'en' });
      expect(schema?.offers).not.toHaveProperty('itemCondition');
    }
  });
  it('preserves explicit condition labels', () => {
    for (const [condition, suffix] of [['New','NewCondition'],['Used','UsedCondition'],['中古品','UsedCondition'],['Refurbished','RefurbishedCondition']]) {
      expect(buildProductSchema({ product: { ...product, condition }, locale: 'ja' })?.offers).toMatchObject({ itemCondition: 'https://schema.org/' + suffix });
    }
  });
});
