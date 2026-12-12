import { describe, expect, it } from 'vitest';
import { getCanonicalRedirectUrl } from '../../src/lib/canonicalRedirect';

describe('canonical redirect normalization', () => {
  it('redirects http and www variants to the canonical HTTPS apex host', () => {
    expect(getCanonicalRedirectUrl('http://arktrading.co.jp/')).toBe('https://arktrading.co.jp/');
    expect(getCanonicalRedirectUrl('https://www.arktrading.co.jp/services/')).toBe('https://arktrading.co.jp/services/');
    expect(getCanonicalRedirectUrl('http://www.arktrading.co.jp/inventory/?page_excavator=3')).toBe(
      'https://arktrading.co.jp/inventory/?page_excavator=3',
    );
  });

  it('normalizes public page slashes while preserving useful query parameters', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory')).toBe('https://arktrading.co.jp/inventory/');
    expect(getCanonicalRedirectUrl('http://localhost:4321/inventory?brand=Komatsu')).toBe(
      'http://localhost:4321/inventory/?brand=Komatsu',
    );
  });

  it('redirects old product/category paths and category query URLs to canonical inventory landing pages', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/category/excavator')).toBe(
      'https://arktrading.co.jp/inventory/excavators/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/products?cat=wheel_loader')).toBe(
      'https://arktrading.co.jp/inventory/wheel-loaders/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/products/?category=forklift')).toBe(
      'https://arktrading.co.jp/en/inventory/forklifts/',
    );
  });

  it('lets legacy product detail routes resolve the final DB-backed slug in one redirect', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/products/komatsu-pc200-ref-123')).toBeNull();
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/products/komatsu-pc200-ref-123/')).toBeNull();
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/products/komatsu-pc200-ref-123?utm_source=google')).toBeNull();
  });

  it('lets legacy inventory UUID routes resolve the final DB-backed slug in one redirect', () => {
    const uuid = '8ce9253c-7ba4-4299-bccf-4614471114b1';

    expect(getCanonicalRedirectUrl(`https://arktrading.co.jp/inventory/${uuid}`)).toBeNull();
    expect(getCanonicalRedirectUrl(`https://arktrading.co.jp/en/inventory/${uuid}/`)).toBeNull();
    expect(getCanonicalRedirectUrl(`https://arktrading.co.jp/en/inventory/${uuid}?v=20260401&utm_source=google`)).toBeNull();
  });

  it('redirects the old Japanese machine-guide prefix instead of leaving cached links at 404', () => {
    expect(getCanonicalRedirectUrl(
      'https://arktrading.co.jp/ja/machine-guide/caterpillar-307-excavator-for-sale-japan-export/',
    )).toBe(
      'https://arktrading.co.jp/machine-guide/caterpillar-307-excavator-for-sale-japan-export/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/ja/machine-guide/')).toBe(
      'https://arktrading.co.jp/machine-guide/',
    );
    expect(getCanonicalRedirectUrl(
      'https://arktrading.co.jp/ja/machine-guide/caterpillar-307-excavator-for-sale-japan-export/?preview=1&utm_source=old-link',
    )).toBe(
      'https://arktrading.co.jp/machine-guide/caterpillar-307-excavator-for-sale-japan-export/?preview=1',
    );
  });

  it('canonicalizes known brand aliases to one brand landing page', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/brands/cat/')).toBe(
      'https://arktrading.co.jp/inventory/brands/caterpillar/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/inventory/brands/cat/')).toBe(
      'https://arktrading.co.jp/en/inventory/brands/caterpillar/',
    );
  });

  it('canonicalizes inventory category aliases to the SEO slug', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory?category=excavator')).toBe(
      'https://arktrading.co.jp/inventory/excavators/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/wheel_loader/')).toBe(
      'https://arktrading.co.jp/inventory/wheel-loaders/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/inventory/used_car/')).toBe(
      'https://arktrading.co.jp/en/inventory/vehicles/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/commercial-trucks/')).toBe(
      'https://arktrading.co.jp/inventory/trucks/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/inventory/passenger-vehicles/')).toBe(
      'https://arktrading.co.jp/en/inventory/vehicles/',
    );
  });

  it('strips non-content canonical noise from public URLs', () => {
    expect(getCanonicalRedirectUrl('https://www.arktrading.co.jp/contact/?brand=Isuzu')).toBe(
      'https://arktrading.co.jp/contact/',
    );
    expect(getCanonicalRedirectUrl('https://www.arktrading.co.jp/contact/?product=ZX200&brand=Isuzu&utm_source=google')).toBe(
      'https://arktrading.co.jp/contact/?product=ZX200',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/contact/?category=Excavators')).toBeNull();
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/contact/?category=excavators&country=bangladesh')).toBeNull();
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/contact?category=excavators&country=bangladesh&utm_source=google')).toBe('https://arktrading.co.jp/en/contact/?category=excavators&country=bangladesh');
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/product-1/?v=20260401')).toBe(
      'https://arktrading.co.jp/inventory/product-1/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/services/?fbclid=abc123')).toBe(
      'https://arktrading.co.jp/services/',
    );
  });

  it('redirects known bad sitemap inventory placeholders to real index pages', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/undefined/')).toBe(
      'https://arktrading.co.jp/inventory/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/inventory/undefined/')).toBe(
      'https://arktrading.co.jp/en/inventory/',
    );
  });

  it('does not redirect already-canonical URLs', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/')).toBeNull();
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/excavators/')).toBeNull();
    expect(getCanonicalRedirectUrl('http://localhost:4321/api/products')).toBeNull();
  });
});
