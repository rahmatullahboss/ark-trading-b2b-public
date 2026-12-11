import { describe, expect, it } from 'vitest';

import {
  appendImageUrls,
  parseImageList,
  removeImageAt,
  serializeImageList,
} from '../../src/admin/utils/settingsImageList';

describe('settings image list helpers', () => {
  it('parses newline-separated urls into a clean list', () => {
    expect(parseImageList(' /api/upload/one.webp \n\n/api/upload/two.webp \n')).toEqual([
      '/api/upload/one.webp',
      '/api/upload/two.webp',
    ]);
  });

  it('serializes urls back to newline-separated storage', () => {
    expect(serializeImageList(['/api/upload/one.webp', '/api/upload/two.webp'])).toBe(
      '/api/upload/one.webp\n/api/upload/two.webp'
    );
  });

  it('appends new urls without duplicating existing ones', () => {
    expect(
      appendImageUrls(['/api/upload/one.webp'], ['/api/upload/one.webp', '/api/upload/two.webp'])
    ).toEqual(['/api/upload/one.webp', '/api/upload/two.webp']);
  });

  it('removes an image by index', () => {
    expect(removeImageAt(['/api/upload/one.webp', '/api/upload/two.webp'], 0)).toEqual([
      '/api/upload/two.webp',
    ]);
  });
});
