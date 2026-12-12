import { describe, expect, it } from 'vitest';
import { CATEGORY_SEO_CONTENT, getAllCategorySlugs, getCategoryContent } from '../../src/lib/categoryContent';

describe('category buyer content integrity', () => {
  it('keeps all eight existing inventory routes and database category mappings', () => {
    const pairs = [
      ['excavators','excavator'], ['mini-excavators','mini_excavator'],
      ['wheel-loaders','wheel_loader'], ['forklifts','forklift'], ['tractors','tractor'],
      ['trucks','dump_truck'], ['generators','generator'], ['vehicles','used_car'],
    ];
    expect(getAllCategorySlugs()).toEqual(pairs.map(([slug]) => slug));
    for (const [slug, db] of pairs) {
      expect(getCategoryContent(slug)?.dbCategory).toBe(db);
      expect(getCategoryContent(db)?.slug).toBe(slug);
    }
  });
  it('keeps distinct bilingual metadata and equally complete buying advice', () => {
    for (const locale of ['En','Ja'] as const) {
      const titles = CATEGORY_SEO_CONTENT.map(c => c[`title${locale}`]);
      const descriptions = CATEGORY_SEO_CONTENT.map(c => c[`metaDesc${locale}`]);
      expect(new Set(titles).size).toBe(8);
      expect(new Set(descriptions).size).toBe(8);
      for (const c of CATEGORY_SEO_CONTENT) {
        expect(c[`title${locale}`].length).toBeGreaterThan(10);
        expect(c[`metaDesc${locale}`].length).toBeGreaterThan(20);
        expect(c[`buyingTips${locale}`]).toHaveLength(3);
        expect(c[`faq${locale}`]).toHaveLength(3);
        expect(c[`faq${locale}`].every(f => f.question.trim() && f.answer.trim())).toBe(true);
      }
    }
  });
  it('does not reintroduce former unsupported price, fleet, hours and freight claims', () => {
    const content = JSON.stringify(CATEGORY_SEO_CONTENT);
    expect(content).not.toMatch(/\$\d[\d,]*|\d[\d,]*万円|\d+%|\d+〜\d+週間|\d+-\d+ weeks|every (?:unit|excavator)|fully inspected|certified mechanics|we stock|we guarantee|公認プロキシ|全ての機材は/i);
  });
  it('keeps related inventory routes valid', () => {
    const slugs = new Set(getAllCategorySlugs());
    for (const c of CATEGORY_SEO_CONTENT) {
      expect(c.relatedCategories.every(s => slugs.has(s) && s !== c.slug)).toBe(true);
      expect(c.topBrands.length).toBeGreaterThan(0);
    }
  });
});
