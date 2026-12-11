import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inventoryConditionText } from '../../src/lib/inventoryCondition';
describe('inventory condition presentation', () => {
  it('preserves explicit data and uses neutral bilingual copy for missing data', () => {
    expect(inventoryConditionText(' Used ', 'en')).toBe('Used');
    expect(inventoryConditionText('中古品', 'ja')).toBe('中古品');
    for (const value of [undefined, null, '', '  ']) {
      expect(inventoryConditionText(value, 'en')).toBe('Please enquire for condition details.');
      expect(inventoryConditionText(value, 'ja')).toBe('状態の詳細はお問い合わせください。');
    }
  });
  it('uses the helper in both public routes without a positive default', () => {
    for (const [path, locale] of [['src/pages/inventory/[id].astro','ja'],['src/pages/en/inventory/[id].astro','en']]) {
      const source = readFileSync(new URL('../../'+path, import.meta.url), 'utf8');
      expect(source).toContain("inventoryConditionText(product.condition, '"+locale+"')");
      expect(source).not.toMatch(/Excellent condition\. Ready for export\.|良好な状態。輸出準備完了。/);
    }
  });
});
