import { describe, expect, it } from 'vitest';

import { t } from '../../src/i18n/utils';

describe('gallery translations', () => {
  it('returns the Japanese gallery title instead of the raw key', () => {
    expect(t('ja', 'gallery.title')).toBe('ギャラリー');
  });

  it('returns the English gallery read more label instead of the raw key', () => {
    expect(t('en', 'gallery.read_more')).toBe('View Photos');
  });

  it('returns the home gallery feed label instead of the raw key', () => {
    expect(t('en', 'home.gallery.added')).toBe('New Gallery Added');
  });
});
