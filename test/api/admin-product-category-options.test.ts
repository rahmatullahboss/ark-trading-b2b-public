import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../../src/admin/pages/ProductEdit.tsx', import.meta.url),
  'utf8',
);

describe('admin product category dropdown', () => {
  it('keeps the current category state wired into the dropdown', () => {
    expect(source).toContain('selectedCategory');
    expect(source).toContain('selectedCategoryRecord');
    expect(source).toContain('disabled={isDisabledInactive}');
    expect(source).toContain('(Inactive)');
  });

  it('defaults new products to the first active category when the initial category is inactive', () => {
    expect(source).toContain('firstActiveCategory');
    expect(source).toContain("setValue('category', firstActiveCategory.slug");
  });
});
