import { describe, expect, it, vi } from 'vitest';

import app from '../../src/worker';

describe('public upload GET', () => {
  it('serves non-UUID site media filenames from R2', async () => {
    const req = new Request('http://localhost/api/upload/site-logo.png');
    const writeHttpMetadata = vi.fn((headers: Headers) => {
      headers.set('content-type', 'image/png');
    });
    const get = vi.fn().mockResolvedValue({
      body: 'image-bytes',
      httpEtag: '"etag"',
      writeHttpMetadata,
    });

    const res = await app.fetch(req, {
      BUCKET: { get },
      ADMIN_ALLOWED_IPS: '127.0.0.1',
    } as any, {} as any);

    expect(res.status).toBe(200);
    expect(get).toHaveBeenCalledWith('site-logo.png');
    expect(res.headers.get('content-type')).toBe('image/png');
  });
});
