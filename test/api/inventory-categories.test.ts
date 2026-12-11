import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readProjectFile(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const jaPage = readProjectFile('../../src/pages/inventory/index.astro');
const enPage = readProjectFile('../../src/pages/en/inventory/index.astro');

describe('inventory category filters', () => {
  it('loads category filters from the DB on the Japanese page', () => {
    expect(jaPage).toContain('getActiveCategories');
    expect(jaPage).toContain('categoryList.map');
    expect(jaPage).toContain('getCategoryTitle(category)');
  });

  it('loads category filters from the DB on the English page', () => {
    expect(enPage).toContain('getActiveCategories');
    expect(enPage).toContain('categoryList.map');
    expect(enPage).toContain('getCategoryTitle(category)');
  });
});
