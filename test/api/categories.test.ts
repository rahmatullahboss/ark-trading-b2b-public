import { describe, expect, it, vi } from 'vitest';
import { updateCategory } from '../../src/lib/categories';

function createCategoryDbMock() {
  let categoryRow = {
    id: 'cat-1',
    slug: 'excavator',
    label_en: 'Excavator',
    label_ja: '油圧ショベル',
    sort_order: 10,
    is_active: 1,
    created_at: '2026-06-15 00:00:00',
    updated_at: '2026-06-15 00:00:00',
  };
  const executedStatements: Array<{ sql: string; values: unknown[] }> = [];

  const db = {
    prepare: vi.fn((sql: string) => ({
      bind: (...values: unknown[]) => ({
        first: vi.fn(async () => {
          if (sql.includes('SELECT * FROM categories WHERE id = ?')) {
            return categoryRow;
          }
          return null;
        }),
        run: vi.fn(async () => {
          executedStatements.push({ sql, values });
          if (sql.includes('UPDATE categories')) {
            categoryRow = {
              ...categoryRow,
              slug: values[0] as string,
              label_en: values[1] as string,
              label_ja: values[2] as string,
              sort_order: values[3] as number,
              is_active: values[4] ? 1 : 0,
              updated_at: '2026-06-15 01:00:00',
            };
          }
          return { success: true };
        }),
      }),
    })),
  } as unknown as D1Database;

  return { db, executedStatements, getCategoryRow: () => categoryRow };
}

describe('Categories data helpers', () => {
  it('rejects slug changes so existing products cannot become orphaned', async () => {
    const { db, executedStatements } = createCategoryDbMock();

    await expect(
      updateCategory(db, 'cat-1', {
        slug: 'heavy_excavator',
        label_en: 'Heavy Excavator',
        label_ja: '大型油圧ショベル',
      }),
    ).rejects.toThrow('Category slug cannot be changed after creation');

    expect(executedStatements.find((statement) => statement.sql.includes('UPDATE categories'))).toBeUndefined();
  });

  it('updates labels, order and active status while preserving the original slug', async () => {
    const { db, executedStatements, getCategoryRow } = createCategoryDbMock();

    const updated = await updateCategory(db, 'cat-1', {
      slug: 'excavator',
      label_en: 'Tracked Excavator',
      label_ja: '油圧ショベル Updated',
      sort_order: 25,
      is_active: false,
    });

    const updateStatement = executedStatements.find((statement) => statement.sql.includes('UPDATE categories'));

    expect(updateStatement).toBeDefined();
    expect(updateStatement?.values[0]).toBe('excavator');
    expect(updateStatement?.values[1]).toBe('Tracked Excavator');
    expect(updateStatement?.values[2]).toBe('油圧ショベル Updated');
    expect(updateStatement?.values[3]).toBe(25);
    expect(updateStatement?.values[4]).toBe(0);
    expect(getCategoryRow().slug).toBe('excavator');
    expect(updated.slug).toBe('excavator');
    expect(updated.labelEn).toBe('Tracked Excavator');
    expect(updated.isActive).toBe(false);
  });
});
