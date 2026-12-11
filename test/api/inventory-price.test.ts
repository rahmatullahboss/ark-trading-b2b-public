import { describe, it, expect } from 'vitest';
import { parseInventoryPrice, formatInventoryPrice } from '../../src/lib/inventoryPrice';
import { buildProductSchema } from '../../src/lib/productSchema';

describe('public inventory price integrity', () => {
  it.each(['Ask for Price', 'Ask for price ', '', '  ', 'NaN', 'USD NaN', 'POA', 'from 500', '500-800', '12,34', '-500', '0', null, undefined])('does not invent an offer from %s', (value) => {
    expect(parseInventoryPrice(value)).toBeNull();
    expect(formatInventoryPrice(value, 'en')).toBe('Ask for Price');
    expect(formatInventoryPrice(value, 'ja')).toBe('価格を問い合わせる');
    expect(buildProductSchema({ product: { slug: 'fixture', brand: 'Fixture', model: 'X', price: value }, locale: 'en' })).toBeNull();
  });

  it.each([
    ['US$. 500', 'USD', 500, 'USD 500'],
    ['USD 1,250.50', 'USD', 1250.5, 'USD 1,250.5'],
    ['1250000', 'JPY', 1250000, '¥1,250,000'],
    ['¥1,250,000', 'JPY', 1250000, '¥1,250,000'],
  ] as const)('keeps displayed amount and structured currency consistent: %s', (raw, currency, amount, displayed) => {
    expect(parseInventoryPrice(raw)).toEqual({ price: amount, priceCurrency: currency });
    expect(formatInventoryPrice(raw, 'en')).toBe(displayed);
    expect(formatInventoryPrice(raw, 'ja')).toBe(displayed);
    expect(buildProductSchema({ product: { slug: 'fixture', brand: 'Fixture', model: 'X', price: raw }, locale: 'ja' })?.offers).toMatchObject({ price: amount, priceCurrency: currency });
  });

  it('rejects contradictory currency markings', () => {
    expect(parseInventoryPrice('USD 500', 'JPY')).toBeNull();
    expect(parseInventoryPrice('¥500 USD')).toBeNull();
  });
});
