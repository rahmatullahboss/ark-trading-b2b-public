import { describe, expect, it } from 'vitest';

import {
  getDynamicOverrideBlocks,
  getDynamicOverrideBySlug,
  parseDynamicOverrideEntries,
} from '../../src/lib/dynamicPageOverrides';

describe('dynamic page overrides', () => {
  it('parses slug-key-value override entries', () => {
    const entries = parseDynamicOverrideEntries(
      'uae|meta_title|Custom UAE Title\nuae|hero_desc|Custom hero\nkuwait|port|Shuwaikh',
    );

    expect(entries).toEqual([
      { slug: 'uae', key: 'meta_title', value: 'Custom UAE Title' },
      { slug: 'uae', key: 'hero_desc', value: 'Custom hero' },
      { slug: 'kuwait', key: 'port', value: 'Shuwaikh' },
    ]);
  });

  it('groups overrides by slug', () => {
    const result = getDynamicOverrideBySlug(
      'uae',
      'uae|meta_title|Custom UAE Title\nuae|hero_desc|Custom hero\nkuwait|port|Shuwaikh',
    );

    expect(result).toEqual({
      meta_title: 'Custom UAE Title',
      hero_desc: 'Custom hero',
    });
  });

  it('returns list blocks from block syntax', () => {
    const blocks = getDynamicOverrideBlocks(
      'uae',
      'uae|faq|How fast?|14 days\nuae|faq|Which port?|Jebel Ali\nkuwait|faq|Ignored|Ignored',
      'faq',
    );

    expect(blocks).toEqual([
      ['How fast?', '14 days'],
      ['Which port?', 'Jebel Ali'],
    ]);
  });

  it('strips question/answer labels from labeled FAQ format', () => {
    const blocks = getDynamicOverrideBlocks(
      'excavators',
      'excavators|faq|question|How many hours?\nexcavators|faq|answer|Under 5,000 hours\nexcavators|faq|question|What documents?\nexcavators|faq|answer|Export Certificate',
      'faq',
    );

    expect(blocks).toEqual([
      ['How many hours?', 'Under 5,000 hours'],
      ['What documents?', 'Export Certificate'],
    ]);
  });

  it('strips text labels from buying_tip format', () => {
    const blocks = getDynamicOverrideBlocks(
      'excavators',
      'excavators|buying_tip|text|Check hours carefully\nexcavators|buying_tip|text|Inspect undercarriage',
      'buying_tip',
    );

    expect(blocks).toEqual([
      ['Check hours carefully'],
      ['Inspect undercarriage'],
    ]);
  });
});
