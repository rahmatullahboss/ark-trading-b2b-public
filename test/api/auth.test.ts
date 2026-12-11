import { describe, it, expect } from 'vitest';
import app from '../../src/worker';

const allowedAdminEnv = { ADMIN_ALLOWED_IPS: 'unknown' } as any;

describe('Auth API endpoint', () => {
  it('should deny login with invalid empty payload', async () => {
    const req = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: '' })
    });

    const res = await app.fetch(req, {} as any, {} as any);
    expect(res.status).toBe(400);
  });

  it('should protect routes behind requireAuth middleware', async () => {
    const req = new Request('http://localhost/api/inquiries', {
      method: 'GET'
    });

    const res = await app.fetch(req, allowedAdminEnv, {} as any);
    expect(res.status).toBe(401);
  });

  it('does not require a turnstile token to reach credential validation', async () => {
    const mockDb = {
      prepare: () => ({
        bind: () => ({
          first: async () => null,
        }),
      }),
    };
    const mockKv = {
      get: async () => null,
      put: async () => undefined,
      delete: async () => undefined,
    };

    const req = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'inquiry@arktrading.co.jp', password: 'Adm!123@' })
    });

    const res = await app.fetch(req, { ...allowedAdminEnv, DB: mockDb, SESSION: mockKv } as any, {} as any);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Invalid credentials' });
  });

  it('rejects admin auth requests outside a configured IP allow list', async () => {
    const mockDb = {
      prepare: () => ({
        bind: () => ({
          first: async () => null,
        }),
      }),
    };
    const mockKv = {
      get: async () => null,
      put: async () => undefined,
      delete: async () => undefined,
    };

    const req = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': '203.0.113.8',
      },
      body: JSON.stringify({ username: 'inquiry@arktrading.co.jp', password: 'Adm!123@' })
    });

    const res = await app.fetch(
      req,
      { ADMIN_ALLOWED_IPS: '198.51.100.4', DB: mockDb, SESSION: mockKv } as any,
      {} as any
    );

    expect(res.status).toBe(403);
  });
});
