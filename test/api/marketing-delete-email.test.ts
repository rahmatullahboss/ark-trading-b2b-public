import { describe, expect, it, vi, afterEach } from 'vitest';
import app from '../../src/worker';
import * as emailAudit from '../../src/lib/emailAudit';
import type { D1Database } from '@cloudflare/workers-types';

const allowedAdminEnv = { ADMIN_ALLOWED_IPS: 'unknown' } as any;

type SqlCall = { sql: string; args: unknown[] };

afterEach(() => {
  vi.restoreAllMocks();
});

function makeDb(): { db: D1Database; calls: SqlCall[] } {
  const calls: SqlCall[] = [];
  const prepare = vi.fn((sql: string) => {
    const statement = {
      bind: (...args: unknown[]) => {
        calls.push({ sql: sql.trim(), args });
        const trimmed = sql.trim();
        if (/FROM manual_emails WHERE id = \?/i.test(trimmed)) {
          return {
            all: vi.fn().mockResolvedValue({ results: [{ id: 'email-1' }] }),
            first: vi.fn().mockResolvedValue({ id: 'email-1', subject: 'Test', status: 'sent' }),
            run: vi.fn().mockResolvedValue({ success: true }),
          };
        }
        return {
          all: vi.fn().mockResolvedValue({ results: [] }),
          first: vi.fn().mockResolvedValue(null),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
      },
      all: vi.fn(async () => ({ results: [] })),
      first: vi.fn(async () => null),
      run: vi.fn(async () => ({ success: true })),
    };
    return statement;
  });
  const db = { prepare, batch: vi.fn(async () => []) } as unknown as D1Database;
  return { db, calls };
}

function makeMissingDb(): D1Database {
  const prepare = vi.fn((sql: string) => ({
    bind: () => {
      if (/FROM manual_emails WHERE id = \?/i.test(sql)) {
        return {
          all: vi.fn().mockResolvedValue({ results: [] }),
          first: vi.fn().mockResolvedValue(null),
          run: vi.fn().mockResolvedValue({ success: false }),
        };
      }
      return {
        all: vi.fn().mockResolvedValue({ results: [] }),
        first: vi.fn().mockResolvedValue(null),
        run: vi.fn().mockResolvedValue({ success: true }),
      };
    },
  }));
  return { prepare } as unknown as D1Database;
}

describe('DELETE /api/marketing/admin/emails/:id', () => {
  it('deletes the email, its recipients, attachments, and audit events', async () => {
    const { db, calls } = makeDb();
    const auditSpy = vi
      .spyOn(emailAudit, 'createEmailAuditEvent')
      .mockResolvedValue(undefined);

    const req = new Request('http://localhost/api/marketing/admin/emails/email-1', {
      method: 'DELETE',
      headers: { Cookie: 'auth_session=test-session', Origin: 'http://localhost' },
    });

    const res = await app.fetch(req, {
      ...allowedAdminEnv,
      DB: db,
      SESSION: { get: vi.fn(async () => 'admin-user') },
    } as any, {} as any);

    expect(res.status).toBe(200);

    const executedSql = calls.map((c) => c.sql);
    expect(executedSql.some((s) => /^DELETE FROM email_events/i.test(s))).toBe(true);
    expect(executedSql.some((s) => /^DELETE FROM manual_email_recipients/i.test(s))).toBe(true);
    expect(executedSql.some((s) => /^DELETE FROM manual_email_attachments/i.test(s))).toBe(true);
    expect(executedSql.some((s) => /^DELETE FROM manual_emails/i.test(s))).toBe(true);

    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        entityType: 'manual_email',
        entityId: 'email-1',
        eventType: 'manual_email_deleted',
        actorType: 'admin',
      })
    );
  });

  it('returns 404 when the email does not exist', async () => {
    const db = makeMissingDb();
    const auditSpy = vi
      .spyOn(emailAudit, 'createEmailAuditEvent')
      .mockResolvedValue(undefined);
    const req = new Request('http://localhost/api/marketing/admin/emails/missing', {
      method: 'DELETE',
      headers: { Cookie: 'auth_session=test-session', Origin: 'http://localhost' },
    });
    const res = await app.fetch(req, {
      ...allowedAdminEnv,
      DB: db,
      SESSION: { get: vi.fn(async () => 'admin-user') },
    } as any, {} as any);
    expect(res.status).toBe(404);
    expect(auditSpy).not.toHaveBeenCalled();
  });
});
