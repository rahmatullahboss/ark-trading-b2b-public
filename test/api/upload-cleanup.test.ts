import { describe, expect, it } from 'vitest';

import { diffRemovedUploadKeys, extractUploadKeys } from '../../src/lib/uploadCleanup';

describe('upload cleanup helpers', () => {
  it('extracts uploaded keys from direct paths and embedded HTML', () => {
    const keys = extractUploadKeys(
      '/api/upload/cover-image.webp',
      '<p><img src="/api/upload/inline-one.webp" /></p><figure><img src="/api/upload/inline-two.png" /></figure>',
    );

    expect(keys.sort()).toEqual([
      'cover-image.webp',
      'inline-one.webp',
      'inline-two.png',
    ]);
  });

  it('detects removed upload keys between old and new content', () => {
    const removed = diffRemovedUploadKeys(
      [
        '/api/upload/cover-image.webp',
        '<p><img src="/api/upload/inline-one.webp" /></p>',
      ],
      [
        '/api/upload/cover-image.webp',
        '<p>no image</p>',
      ],
    );

    expect(removed).toEqual(['inline-one.webp']);
  });
});
