import { describe, expect, it } from 'vitest';

import { t } from '../../src/i18n/utils';

describe('blog translations', () => {
  it('returns the Japanese blog page title instead of the raw key', () => {
    expect(t('ja', 'blog.title')).toBe('最新情報');
  });

  it('returns the English empty-state copy instead of the raw key', () => {
    expect(t('en', 'blog.no_posts')).toBe('No articles yet.');
  });
});
