import { describe, expect, it } from 'vitest';

import { constrainDimensions } from '../../src/admin/utils/imageUpload';

describe('constrainDimensions', () => {
  it('keeps dimensions unchanged when already within the limit', () => {
    expect(constrainDimensions(1200, 800, 1600)).toEqual({ width: 1200, height: 800 });
  });

  it('reduces landscape images while preserving aspect ratio', () => {
    expect(constrainDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it('reduces portrait images while preserving aspect ratio', () => {
    expect(constrainDimensions(2400, 3600, 1600)).toEqual({ width: 1067, height: 1600 });
  });
});
