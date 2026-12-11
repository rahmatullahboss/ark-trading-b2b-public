import { describe, expect, it, vi } from 'vitest';
import app from '../../src/worker';
import type { D1Database } from '@cloudflare/workers-types';

const envBase = {
  ADMIN_ALLOWED_IPS: 'unknown',
  SESSION: {
    get: vi.fn().mockResolvedValue('admin-user'),
  },
} as any;

function makeDb(handler: (sql: string, args: unknown[]) => any): D1Database {
  return {
    prepare: vi.fn((sql: string) => {
      const makeResult = (args: unknown[]) => {
        const result = handler(sql, args);
        return {
          all: vi.fn().mockResolvedValue(result.all ?? { results: [] }),
          first: vi.fn().mockResolvedValue(result.first ?? null),
          run: vi.fn().mockResolvedValue(result.run ?? { success: true }),
        };
      };

      return {
        all: vi.fn().mockImplementation(() => makeResult([]).all()),
        first: vi.fn().mockImplementation(() => makeResult([]).first()),
        run: vi.fn().mockImplementation(() => makeResult([]).run()),
        bind: (...args: unknown[]) => makeResult(args),
      };
    }),
    batch: vi.fn((statements: unknown[]) => Promise.resolve(statements.map(() => ({ success: true })))),
  } as unknown as D1Database;
}

describe('marketing group admin API', () => {
  it('lists groups from email_groups with member counts', async () => {
    const db = makeDb((sql) => {
      expect(sql).not.toContain('subscriber_groups');
      if (sql.includes('FROM email_groups')) {
        return {
          all: {
            results: [
              {
                id: 'group-1',
                name: 'Australia buyers',
                created_at: '2026-06-20 00:00:00',
                member_count: 3,
              },
            ],
          },
        };
      }
      return {};
    });

    const res = await app.fetch(
      new Request('https://example.com/api/marketing/admin/groups', {
        headers: { Cookie: 'auth_session=session-1' },
      }),
      { ...envBase, DB: db } as any,
      {} as any
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      data: [
        {
          id: 'group-1',
          name: 'Australia buyers',
          created_at: '2026-06-20 00:00:00',
          member_count: 3,
        },
      ],
    });
  });

  it('returns group detail with members for compose/edit flows', async () => {
    const db = makeDb((sql, args) => {
      expect(sql).not.toContain('subscriber_groups');
      if (sql.includes('FROM email_groups') && sql.includes('WHERE id = ?')) {
        expect(args).toEqual(['group-1']);
        return { first: { id: 'group-1', name: 'Australia buyers', created_at: '2026-06-20 00:00:00' } };
      }
      if (sql.includes('FROM email_group_members')) {
        expect(args).toEqual(['group-1']);
        return {
          all: {
            results: [
              { id: 'member-1', email: 'buyer@example.com', name: 'Buyer' },
              { id: 'member-2', email: 'ops@example.com', name: null },
            ],
          },
        };
      }
      return {};
    });

    const res = await app.fetch(
      new Request('https://example.com/api/marketing/admin/groups/group-1', {
        headers: { Cookie: 'auth_session=session-1' },
      }),
      { ...envBase, DB: db } as any,
      {} as any
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      id: 'group-1',
      name: 'Australia buyers',
      created_at: '2026-06-20 00:00:00',
      members: [
        { id: 'member-1', email: 'buyer@example.com', name: 'Buyer' },
        { id: 'member-2', email: 'ops@example.com', name: null },
      ],
    });
  });
});
