import { describe, expect, it } from 'vitest';
import {
  machineGuideCreateSchema,
  machineGuideUpdateSchema,
  specRowSchema,
  faqRowSchema,
  pageOptionsSchema,
} from '../../src/schemas/machineGuide';

const validBase = {
  slug: 'cat-320dl',
  brand: 'Caterpillar',
  type: 'excavator',
  titleEn: 'Caterpillar 320D L Excavator',
  titleJa: 'キャタピラー 320D L 油圧ショベル',
  images: [{ url: '/api/upload/cat-320d-1.webp' }],
};

describe('machineGuideCreateSchema', () => {
  it('accepts a minimal valid payload', () => {
    const parsed = machineGuideCreateSchema.parse(validBase);
    expect(parsed.slug).toBe('cat-320dl');
    expect(parsed.status).toBe('draft');
  });

  it('rejects an invalid slug', () => {
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, slug: 'Bad Slug!' })
    ).toThrow();
  });

  it('rejects an unknown type', () => {
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, type: 'hovercraft' })
    ).toThrow(/type/);
  });

  it('accepts an empty images array (draft may have no images)', () => {
    const parsed = machineGuideCreateSchema.parse({ ...validBase, images: [] });
    expect(parsed.images).toEqual([]);
  });

  it('omits images field when not provided', () => {
    const { images: _drop, ...rest } = validBase;
    const parsed = machineGuideCreateSchema.parse(rest);
    expect(parsed.images).toEqual([]);
  });

  it('accepts optional hero meta fields', () => {
    const parsed = machineGuideCreateSchema.parse({
      ...validBase,
      modelSeries: '300 Series',
      modelNumber: '320D L',
      weightClass: '20-ton',
      productionYears: '2007 – 2014',
      exportFrom: 'Nagoya, Japan',
    });
    expect(parsed.weightClass).toBe('20-ton');
  });

  it('rejects an unknown status', () => {
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, status: 'archived' })
    ).toThrow(/status/);
  });

  it('defaults titleJa to empty string when omitted', () => {
    const { titleJa: _drop, ...rest } = validBase;
    const parsed = machineGuideCreateSchema.parse(rest);
    expect(parsed.titleJa).toBe('');
  });

  it('defaults tags to empty array', () => {
    const parsed = machineGuideCreateSchema.parse(validBase);
    expect(parsed.tags).toEqual([]);
  });

  it('accepts tags array', () => {
    const parsed = machineGuideCreateSchema.parse({
      ...validBase,
      tags: ['CAT', '320D', 'excavator'],
    });
    expect(parsed.tags).toEqual(['CAT', '320D', 'excavator']);
  });

  it('rejects more than 50 tags', () => {
    const tags = Array.from({ length: 51 }, (_, i) => `tag${i}`);
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, tags })
    ).toThrow(/tags|50|array/);
  });

  it('rejects empty-string tag', () => {
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, tags: [''] })
    ).toThrow();
  });

  it('rejects tag longer than 60 chars', () => {
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, tags: ['x'.repeat(61)] })
    ).toThrow();
  });

  it('defaults relatedIds to empty array', () => {
    const parsed = machineGuideCreateSchema.parse(validBase);
    expect(parsed.relatedIds).toEqual([]);
  });

  it('accepts relatedIds array', () => {
    const parsed = machineGuideCreateSchema.parse({
      ...validBase,
      relatedIds: ['g1', 'g2'],
    });
    expect(parsed.relatedIds).toEqual(['g1', 'g2']);
  });

  it('rejects more than 20 related machines', () => {
    const relatedIds = Array.from({ length: 21 }, (_, i) => `g${i}`);
    expect(() =>
      machineGuideCreateSchema.parse({ ...validBase, relatedIds })
    ).toThrow();
  });

  it('applies default pageOptions when omitted', () => {
    const parsed = machineGuideCreateSchema.parse(validBase);
    expect(parsed.pageOptions).toEqual({
      showInquiryButton: true,
      showSpecsTable: true,
      showFaqSection: true,
      showRelatedMachines: true,
      featuredOnHomepage: false,
    });
  });

  it('accepts partial pageOptions and fills the rest with defaults', () => {
    const parsed = machineGuideCreateSchema.parse({
      ...validBase,
      pageOptions: { featuredOnHomepage: true },
    });
    expect(parsed.pageOptions.featuredOnHomepage).toBe(true);
    expect(parsed.pageOptions.showInquiryButton).toBe(true);
  });
});

describe('machineGuideUpdateSchema', () => {
  it('allows partial updates (slug is optional)', () => {
    const parsed = machineGuideUpdateSchema.parse({ titleEn: 'New title' });
    expect(parsed.titleEn).toBe('New title');
  });

  it('accepts tags update', () => {
    const parsed = machineGuideUpdateSchema.parse({ tags: ['a', 'b'] });
    expect(parsed.tags).toEqual(['a', 'b']);
  });

  it('accepts relatedIds update', () => {
    const parsed = machineGuideUpdateSchema.parse({ relatedIds: ['x'] });
    expect(parsed.relatedIds).toEqual(['x']);
  });

  it('accepts pageOptions update', () => {
    const parsed = machineGuideUpdateSchema.parse({
      pageOptions: { featuredOnHomepage: true },
    });
    expect(parsed.pageOptions?.featuredOnHomepage).toBe(true);
  });
});

describe('specRowSchema', () => {
  it('requires label and value in English', () => {
    expect(() =>
      specRowSchema.parse({ labelEn: 'Weight', valueEn: '7000' })
    ).not.toThrow();
  });

  it('rejects when English label or value is missing', () => {
    expect(() => specRowSchema.parse({ labelEn: '', valueEn: '7000' })).toThrow();
    expect(() => specRowSchema.parse({ labelEn: 'W', valueEn: '' })).toThrow();
  });

  it('defaults Japanese fields to empty string when omitted', () => {
    const parsed = specRowSchema.parse({ labelEn: 'Weight', valueEn: '7000' });
    expect(parsed.labelJa).toBe('');
    expect(parsed.valueJa).toBe('');
  });

  it('accepts an optional unit', () => {
    const parsed = specRowSchema.parse({
      labelEn: 'Weight',
      labelJa: '重量',
      valueEn: '7000',
      valueJa: '7,000',
      unit: 'kg',
    });
    expect(parsed.unit).toBe('kg');
  });
});

describe('faqRowSchema', () => {
  it('requires question and answer in English', () => {
    expect(() =>
      faqRowSchema.parse({ questionEn: 'Q', answerEn: 'A' })
    ).not.toThrow();
  });

  it('rejects when English question or answer is missing', () => {
    expect(() => faqRowSchema.parse({ questionEn: '', answerEn: 'A' })).toThrow();
    expect(() => faqRowSchema.parse({ questionEn: 'Q', answerEn: '' })).toThrow();
  });

  it('defaults Japanese fields to empty string when omitted', () => {
    const parsed = faqRowSchema.parse({ questionEn: 'Q', answerEn: 'A' });
    expect(parsed.questionJa).toBe('');
    expect(parsed.answerJa).toBe('');
  });
});

describe('pageOptionsSchema', () => {
  it('applies sensible defaults when input is empty', () => {
    const parsed = pageOptionsSchema.parse({});
    expect(parsed).toEqual({
      showInquiryButton: true,
      showSpecsTable: true,
      showFaqSection: true,
      showRelatedMachines: true,
      featuredOnHomepage: false,
    });
  });

  it('rejects non-boolean values', () => {
    expect(() => pageOptionsSchema.parse({ showInquiryButton: 'yes' })).toThrow();
  });
});
