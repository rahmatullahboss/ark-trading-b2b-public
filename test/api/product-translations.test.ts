import { describe, expect, it } from 'vitest';

import { t } from '../../src/i18n/utils';

describe('product and contact translations', () => {
  it('returns the Japanese products page title instead of the raw key', () => {
    expect(t('ja', 'products.title')).toBe('取扱商品');
  });

  it('returns the English product stock label instead of the raw key', () => {
    expect(t('en', 'products.in_stock')).toBe('In Stock');
  });

  it('returns the Japanese nav products label instead of the raw key', () => {
    expect(t('ja', 'nav.products')).toBe('取扱商品');
  });

  it('returns the English contact field labels instead of the raw keys', () => {
    expect(t('en', 'contact.email')).toBe('Email Address');
    expect(t('en', 'contact.success')).toBe("Message sent! We'll get back to you soon.");
  });
});
