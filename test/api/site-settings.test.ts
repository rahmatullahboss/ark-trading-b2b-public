import { describe, expect, it, vi } from 'vitest';
import app from '../../src/worker';
import { mergeLocalizedSettings } from '../../src/lib/siteSettings';

describe('Site settings helpers', () => {
  it('merges locale settings over default settings', () => {
    const merged = mergeLocalizedSettings(
      {
        contact_email: 'hello@example.com',
        home_hero_title: 'Fallback title',
      },
      {
        home_hero_title: 'Localized title',
      },
    );

    expect(merged).toEqual({
      contact_email: 'hello@example.com',
      home_hero_title: 'Localized title',
    });
  });
});

describe('Site settings API', () => {
  it('returns public settings with locale-specific content over defaults', async () => {
    const mockDb = {
      prepare: vi.fn((query: string) => {
        if (query.includes('FROM site_settings')) {
          return {
            bind: vi.fn(() => ({
              all: vi.fn(async () => ({
                results: [
                  { scope: 'global', locale: '*', key: 'contact_email', value: '"hello@example.com"' },
                  { scope: 'global', locale: '*', key: 'home_hero_title', value: '"Fallback title"' },
                  { scope: 'global', locale: 'ja', key: 'home_hero_title', value: '"Localized title"' },
                ],
              })),
            })),
          };
        }

        throw new Error(`Unexpected query: ${query}`);
      }),
    };

    const req = new Request('http://localhost/api/settings/public?locale=ja');
    const res = await app.fetch(req, { DB: mockDb } as any, {} as any);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      settings: {
        contact_email: 'hello@example.com',
        home_hero_title: 'Localized title',
      },
    });
  });

  it('protects admin settings write routes behind auth', async () => {
    const req = new Request('http://localhost/api/settings/admin', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: '*', values: { contact_email: 'hello@example.com' } }),
    });

    const res = await app.fetch(req, { ADMIN_ALLOWED_IPS: 'unknown' } as any, {} as any);
    expect(res.status).toBe(401);
  });

  it('stores large export SEO override content without an application character limit', async () => {
    const exportOverrides = Array.from(
      { length: 120 },
      (_, index) => `country-${index}|meta_description|${'Detailed export SEO content. '.repeat(8)}`,
    ).join('\n');
    const boundValues: unknown[][] = [];
    const mockDb = {
      prepare: vi.fn((query: string) => {
        if (query.includes('INSERT INTO site_settings')) {
          return {
            bind: vi.fn((...values: unknown[]) => {
              boundValues.push(values);
              return {};
            }),
          };
        }

        throw new Error(`Unexpected query: ${query}`);
      }),
      batch: vi.fn(async () => undefined),
    };
    const mockSession = {
      get: vi.fn(async () => 'admin-user'),
    };

    const req = new Request('http://localhost/api/settings/admin', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
        Origin: 'http://localhost',
      },
      body: JSON.stringify({
        locale: 'en',
        values: { export_page_overrides: exportOverrides },
      }),
    });

    const res = await app.fetch(req, { DB: mockDb, SESSION: mockSession } as any, {} as any);

    expect(res.status).toBe(200);
    expect(mockDb.batch).toHaveBeenCalledOnce();
    expect(boundValues).toEqual([['en', 'export_page_overrides', JSON.stringify(exportOverrides)]]);
  });
});
