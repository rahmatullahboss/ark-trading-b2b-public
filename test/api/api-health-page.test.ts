import { describe, expect, it } from 'vitest';

import { GET } from '../../src/pages/api/index';

describe('Astro API health endpoint', () => {
  it('serves the health response at the base /api/ route', async () => {
    const res = await GET({
      request: new Request('http://localhost/api/'),
    } as never);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ message: 'Ark Trading API is running!' });
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
