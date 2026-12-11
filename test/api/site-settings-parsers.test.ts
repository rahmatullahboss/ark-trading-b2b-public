import { describe, expect, it } from 'vitest';

import {
  parseCategoryCardRecords,
  normalizeHref,
  parseImageCardRecords,
  parseSettingsRecords,
} from '../../src/lib/siteSettingsParsers';

describe('site settings parsers', () => {
  it('parses standard pipe-delimited records', () => {
    expect(parseSettingsRecords('Komatsu|/inventory/brands/komatsu/', 2)).toEqual([
      ['Komatsu', '/inventory/brands/komatsu/'],
    ]);
  });

  it('parses full-width pipe-delimited records', () => {
    expect(parseSettingsRecords('Komatsu｜/inventory/brands/komatsu/', 2)).toEqual([
      ['Komatsu', '/inventory/brands/komatsu/'],
    ]);
  });

  it('parses compact label-path records without a pipe', () => {
    expect(parseSettingsRecords('油圧ショベル/inventory/excavators/', 2)).toEqual([
      ['油圧ショベル', '/inventory/excavators/'],
    ]);
  });

  it('parses JSON-backed image cards', () => {
    expect(
      parseImageCardRecords(
        JSON.stringify([
          {
            title: 'Verified Inspection',
            description: 'Detailed pre-shipping checks.',
            image: '/api/upload/feature-inspection.webp',
            href: '/services#inspection',
          },
        ]),
      ),
    ).toEqual([
      {
        title: 'Verified Inspection',
        description: 'Detailed pre-shipping checks.',
        image: '/api/upload/feature-inspection.webp',
        href: '/services/#inspection',
      },
    ]);
  });

  it('normalizes CAT footer links to the canonical Caterpillar brand page', () => {
    expect(normalizeHref('/inventory/brands/cat/')).toBe('/inventory/brands/caterpillar/');
    expect(normalizeHref('/en/inventory/brands/cat/')).toBe('/en/inventory/brands/caterpillar/');
  });

  it('normalizes legacy equipment links to current canonical category URLs', () => {
    expect(normalizeHref('/inventory/commercial-trucks/')).toBe('/inventory/trucks/');
    expect(normalizeHref('/inventory/passenger-vehicles/')).toBe('/inventory/vehicles/');
    expect(normalizeHref('/en/inventory/commercial-trucks/')).toBe('/en/inventory/trucks/');
    expect(normalizeHref('/en/inventory/passenger-vehicles/')).toBe('/en/inventory/vehicles/');
  });

  it('parses JSON-backed category cards', () => {
    expect(
      parseCategoryCardRecords(
        JSON.stringify([
          {
            label: 'Excavators',
            value: 'excavator',
            description: 'Heavy duty diggers',
            image: '/api/upload/category-excavator.webp',
          },
        ]),
      ),
    ).toEqual([
      {
        label: 'Excavators',
        value: 'excavator',
        description: 'Heavy duty diggers',
        image: '/api/upload/category-excavator.webp',
      },
    ]);
  });
});
