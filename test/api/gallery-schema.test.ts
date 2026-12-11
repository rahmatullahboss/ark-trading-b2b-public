import { describe, expect, it } from 'vitest';

import { gallerySchema } from '../../src/schemas/gallery';

describe('gallery schema', () => {
  it('accepts relative uploaded image paths', () => {
    const result = gallerySchema.parse({
      slug: 'company-event-2026',
      title_en: 'Company Event 2026',
      title_ja: '会社イベント 2026',
      description_en: '<p>Hello</p>',
      description_ja: '<p>こんにちは</p>',
      images: ['/api/upload/gallery-image.webp'],
      status: 'published',
    });

    expect(result.images).toEqual(['/api/upload/gallery-image.webp']);
  });
});
