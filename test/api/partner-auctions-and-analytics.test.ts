import { describe, expect, it, vi } from 'vitest';

import app from '../../src/worker';
import { getActivePartners, resolvePartnersDb } from '../../src/lib/partners';

describe('partner helpers', () => {
  it('reads the D1 binding from Cloudflare env', () => {
    const mockDb = { prepare: vi.fn() } as any;

    expect(resolvePartnersDb({ DB: mockDb } as any)).toBe(mockDb);
  });

  it('returns active partners from the database', async () => {
    const all = vi.fn(async () => ({
      results: [
        { id: '1', name: 'Auction 1', logo_url: '/logo.png', link_url: 'https://example.com' },
      ],
    }));
    const prepare = vi.fn(() => ({ all }));
    const mockDb = { prepare } as any;

    const result = await getActivePartners(mockDb);

    expect(prepare).toHaveBeenCalledOnce();
    expect(result).toEqual([
      { id: '1', name: 'Auction 1', logo_url: '/logo.png', link_url: 'https://example.com' },
    ]);
  });
});

describe('partners api', () => {
  it('allows CMS-uploaded relative logo URLs when creating a partner', async () => {
    const run = vi.fn(async () => ({ meta: { changes: 1 } }));
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    const req = new Request('http://localhost/api/partners', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'auth_session=test-session',
        origin: 'https://www.arktrading.co.jp',
      },
      body: JSON.stringify({
        name: 'Japan Auction Partner',
        logo_url: '/api/upload/partner-logo.webp',
        link_url: 'https://example.com',
        sort_order: 1,
        is_active: true,
      }),
    });

    const res = await app.fetch(req, {
      DB: { prepare },
      SESSION: { get: vi.fn(async () => 'admin-user') },
    } as any, {} as any);

    expect(res.status).toBe(201);
    expect(bind).toHaveBeenCalledWith(
      expect.any(String),
      'Japan Auction Partner',
      '/api/upload/partner-logo.webp',
      'https://example.com',
      1,
      1,
    );
  });
});

describe('analytics api', () => {
  it('handles CORS preflight for tracking', async () => {
    const req = new Request('http://localhost/api/analytics/track', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://www.arktrading.co.jp',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });

    const res = await app.fetch(req, {} as any, {} as any);

    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://www.arktrading.co.jp');
  });
});
