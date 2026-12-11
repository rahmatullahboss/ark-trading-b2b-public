import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getCategoryContent } from '../../src/lib/categoryContent';

const exportEnSource = readFileSync(
  new URL('../../src/pages/en/export/[country]/index.astro', import.meta.url),
  'utf8',
);
const exportJaSource = readFileSync(
  new URL('../../src/pages/export/[country]/index.astro', import.meta.url),
  'utf8',
);
const machineGuideEnSource = readFileSync(
  new URL('../../src/pages/en/machine-guide/index.astro', import.meta.url),
  'utf8',
);
const machineGuideJaSource = readFileSync(
  new URL('../../src/pages/machine-guide/index.astro', import.meta.url),
  'utf8',
);
const blogEnSource = readFileSync(
  new URL('../../src/pages/en/blog/index.astro', import.meta.url),
  'utf8',
);
const blogJaSource = readFileSync(
  new URL('../../src/pages/blog/index.astro', import.meta.url),
  'utf8',
);
const galleryEnSource = readFileSync(
  new URL('../../src/pages/en/gallery/index.astro', import.meta.url),
  'utf8',
);
const galleryJaSource = readFileSync(
  new URL('../../src/pages/gallery/index.astro', import.meta.url),
  'utf8',
);

describe('indexing content quality', () => {
  it('targets the mini-excavator buyer query with specific, supportable metadata', () => {
    const mini = getCategoryContent('mini-excavators');
    expect(mini).toBeTruthy();
    expect(mini?.titleEn.toLowerCase()).toContain('used mini excavators for sale in japan');
    expect(mini?.metaDescEn.toLowerCase()).toContain('used mini excavators for sale in japan');
    expect(mini?.heroDescEn).not.toContain('over 40%');
  });

  it('uses each export destination content title as the non-CMS fallback', () => {
    expect(exportEnSource).toContain("exportOverrides.meta_title || content.titleEn");
    expect(exportJaSource).toContain("exportOverrides.meta_title || content.titleJa");
  });

  it('keeps machine-guide pagination and filters out of the index', () => {
    for (const source of [machineGuideEnSource, machineGuideJaSource]) {
      expect(source).toContain('const isNonCanonicalView = Boolean(activeBrand || activeType || page > 1);');
      expect(source).toContain('noindex={isNonCanonicalView}');
    }
  });

  it('keeps paginated blog and gallery archive views out of the index', () => {
    for (const source of [blogEnSource, blogJaSource, galleryEnSource, galleryJaSource]) {
      expect(source).toContain('const isPaginatedView = page > 1;');
      expect(source).toContain('noindex={isPaginatedView}');
    }
  });
});
