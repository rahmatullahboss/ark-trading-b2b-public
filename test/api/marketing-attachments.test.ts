import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  sendMarketingEmail,
  attachmentSchema,
  sendEmailSchema,
} from '../../src/routes/marketing';
import app from '../../src/worker';
import type { D1Database } from '@cloudflare/workers-types';

const allowedAdminEnv = { ADMIN_ALLOWED_IPS: 'unknown' } as any;

function makeDb(handler: (sql: string, args: any[]) => any): D1Database {
  const prepare = vi.fn((sql: string) => ({
    bind: (...args: any[]) => {
      const out = handler(sql, args);
      return {
        all: vi.fn().mockResolvedValue(out.all ?? { results: [] }),
        first: vi.fn().mockResolvedValue(out.first ?? null),
        run: vi.fn().mockResolvedValue(out.run ?? { success: true }),
      };
    },
  }));
  return {
    prepare,
    batch: vi.fn().mockResolvedValue([]),
  } as unknown as D1Database;
}

describe('sendMarketingEmail — attachments', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('sends a base64-encoded attachment to Brevo via the `attachment` field', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ messageId: 'msg-1' }), { status: 201, headers: { 'Content-Type': 'application/json' } })
    );

    const result = await sendMarketingEmail(
      { BREVO_API_KEY: 'test-key', BREVO_FROM_EMAIL: 'sales@arktrading.co.jp', BREVO_FROM_NAME: 'Ark Trading' },
      {
        to: 'buyer@example.com',
        subject: 'CAT 320D L photos',
        html: '<p>See attached</p>',
        attachments: [
          { filename: 'cat-320d-1.jpg', content: 'BASE64DATA', contentType: 'image/jpeg' },
        ],
      }
    );

    expect(result.ok).toBe(true);
    expect(result.messageId).toBe('msg-1');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.attachment).toEqual([
      {
        name: 'cat-320d-1.jpg',
        content: 'BASE64DATA',
        contentType: 'image/jpeg',
      },
    ]);
  });

  it('passes a stable Brevo idempotency key when one is provided', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ messageId: 'msg-idempotent' }), { status: 201 })
    );

    const idempotencyKey = '123e4567-e89b-42d3-a456-426614174000';
    await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      {
        to: 'buyer@example.com',
        subject: 's',
        html: 'h',
        idempotencyKey,
      }
    );

    const body = JSON.parse((fetchSpy.mock.calls[0]![1] as RequestInit).body as string);
    expect(body.headers).toEqual({ idempotencyKey });
  });

  it('treats a Brevo idempotency duplicate response as already accepted', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({
        code: 'duplicate_parameter',
        message: 'idempotencyKey has already been used',
      }), { status: 400, headers: { 'Content-Type': 'application/json' } })
    );

    const result = await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      {
        to: 'buyer@example.com',
        subject: 's',
        html: 'h',
        idempotencyKey: '123e4567-e89b-42d3-a456-426614174000',
      }
    );

    expect(result.ok).toBe(true);
    expect(result.messageId).toBeUndefined();
  });

  it('bounds each Brevo attempt with an abort timeout', async () => {
    vi.useFakeTimers();
    try {
      fetchSpy.mockImplementation((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        }, { once: true });
      }));

      const promise = sendMarketingEmail(
        { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
        { to: 'buyer@example.com', subject: 's', html: 'h' }
      );

      await vi.advanceTimersByTimeAsync(61_000);
      const result = await promise;

      expect(result.ok).toBe(false);
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      expect(fetchSpy.mock.calls.every((call: [unknown, RequestInit?]) => call[1]?.signal instanceof AbortSignal)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('omits the `attachment` field when no attachments are provided', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ messageId: 'msg-2' }), { status: 201 })
    );

    await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      { to: 'b@c.d', subject: 's', html: 'h' }
    );

    const body = JSON.parse((fetchSpy.mock.calls[0]![1] as RequestInit).body as string);
    expect(body.attachment).toBeUndefined();
  });

  it('sends multiple attachments in a single payload', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ messageId: 'msg-3' }), { status: 201 })
    );

    await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      {
        to: 'b@c.d',
        subject: 's',
        html: 'h',
        attachments: [
          { filename: 'a.jpg', content: 'AAAA', contentType: 'image/jpeg' },
          { filename: 'b.jpg', content: 'BBBB', contentType: 'image/jpeg' },
          { filename: 'c.png', content: 'CCCC', contentType: 'image/png' },
        ],
      }
    );

    const body = JSON.parse((fetchSpy.mock.calls[0]![1] as RequestInit).body as string);
    expect(body.attachment).toHaveLength(3);
    expect(body.attachment[0].name).toBe('a.jpg');
    expect(body.attachment[2].contentType).toBe('image/png');
  });

  it('retries temporary Brevo 522 failures before returning success', async () => {
    fetchSpy
      .mockResolvedValueOnce(new Response('error code: 522', { status: 522 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: 'msg-after-retry' }), { status: 201 }));

    const result = await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      { to: 'b@c.d', subject: 's', html: 'h' }
    );

    expect(result).toEqual({ ok: true, messageId: 'msg-after-retry' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('returns a readable Brevo 522 error after retry attempts are exhausted', async () => {
    fetchSpy.mockImplementation(() => Promise.resolve(new Response('error code: 522', { status: 522 })));

    const result = await sendMarketingEmail(
      { BREVO_API_KEY: 'k', BREVO_FROM_EMAIL: 'a@b.c' },
      { to: 'b@c.d', subject: 's', html: 'h' }
    );

    expect(result.ok).toBe(false);
    expect(result.error).toBe('Brevo API temporary timeout (HTTP 522) after 3 attempt(s). Please try resend from the email detail page.');
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });
});

describe('attachmentSchema (zod)', () => {
  it('accepts a valid email payload with one image attachment', () => {
    const parsed = sendEmailSchema.parse({
      subject: 's', body_html: 'b', recipients: ['a@example.com'],
      attachments: [{ filename: 'a.jpg', content: 'AAA', contentType: 'image/jpeg' }],
    });
    expect(parsed.attachments).toHaveLength(1);
    expect(parsed.attachments![0]!.filename).toBe('a.jpg');
  });

  it('rejects more than 20 attachments', () => {
    const attachments = Array.from({ length: 21 }, (_, i) => ({
      filename: `f${i}.jpg`, content: 'x', contentType: 'image/jpeg',
    }));
    expect(() =>
      sendEmailSchema.parse({ subject: 's', body_html: 'b', recipients: ['a@example.com'], attachments })
    ).toThrow();
  });

  it('rejects base64 content over 7MB', () => {
    const huge = 'A'.repeat(7 * 1024 * 1024 + 1);
    expect(() =>
      sendEmailSchema.parse({
        subject: 's', body_html: 'b', recipients: ['a@example.com'],
        attachments: [{ filename: 'huge.jpg', content: huge, contentType: 'image/jpeg' }],
      })
    ).toThrow();
  });

  it('rejects non-image content types', () => {
    expect(() =>
      sendEmailSchema.parse({
        subject: 's', body_html: 'b', recipients: ['a@example.com'],
        attachments: [{ filename: 'evil.exe', content: 'AAA', contentType: 'application/x-msdownload' }],
      })
    ).toThrow();
  });

  it('attachmentSchema is exported and works standalone', () => {
    expect(attachmentSchema).toBeDefined();
    expect(() => attachmentSchema.parse({ filename: 'a.jpg', content: 'A', contentType: 'image/jpeg' })).not.toThrow();
  });
});

describe('POST /api/marketing/admin/emails — attachments persisted to DB', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('persists the message, queues background dispatch, and does not wait on Brevo', async () => {
    const insertTargets: string[] = [];
    const insertArgs: any[][] = [];
    const db = makeDb((sql, args) => {
      insertTargets.push(sql.trim());
      insertArgs.push(args);
      return { run: { success: true } };
    });
    const queueSend = vi.fn().mockResolvedValue(undefined);

    const req = new Request('http://localhost/api/marketing/admin/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
        Origin: 'http://localhost',
      },
      body: JSON.stringify({
        subject: 'CAT 320D L photos',
        body_html: '<p>See attached</p>',
        recipients: ['buyer@example.com'],
        recipient_type: 'custom',
        attachments: [
          { filename: 'cat-320d-1.jpg', content: 'AAAA', contentType: 'image/jpeg' },
          { filename: 'cat-320d-2.jpg', content: 'BBBB', contentType: 'image/jpeg' },
        ],
      }),
    });

    const res = await app.fetch(req, {
      ...allowedAdminEnv,
      DB: db,
      SESSION: { get: vi.fn(async () => 'admin-user') },
      NEWSLETTER_QUEUE: { send: queueSend },
      BREVO_API_KEY: 'k',
      BREVO_FROM_EMAIL: 'a@b.c',
    } as any, {} as any);

    expect(res.status).toBe(202);
    const response = await res.json() as { id: string; status: string; message: string };
    expect(response.status).toBe('processing');
    expect(response.message).toMatch(/queued|processing/i);

    const emailInsert = insertTargets.findIndex((s) => s.startsWith('INSERT INTO manual_emails'));
    expect(emailInsert).toBeGreaterThanOrEqual(0);
    const emailArgs = insertArgs[emailInsert]!;
    expect(emailArgs[emailArgs.length - 1]).toBe(2);

    const attachmentInserts = insertTargets.filter((s) => s.startsWith('INSERT INTO manual_email_attachments'));
    expect(attachmentInserts).toHaveLength(2);

    expect(queueSend).toHaveBeenCalledTimes(1);
    expect(queueSend).toHaveBeenCalledWith({
      kind: 'dispatch-manual-email',
      emailId: response.id,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('does not report queue failure when only the post-enqueue audit write fails', async () => {
    const db = makeDb((sql, args) => {
      if (sql.includes('INSERT INTO email_events') && args[3] === 'manual_email_queued') {
        throw new Error('audit unavailable');
      }
      return { run: { success: true } };
    });
    const queueSend = vi.fn().mockResolvedValue(undefined);

    const req = new Request('http://localhost/api/marketing/admin/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
        Origin: 'http://localhost',
      },
      body: JSON.stringify({
        subject: 'Queued email',
        body_html: '<p>Hello</p>',
        recipients: ['buyer@example.com'],
        recipient_type: 'custom',
      }),
    });

    const res = await app.fetch(req, {
      ...allowedAdminEnv,
      DB: db,
      SESSION: { get: vi.fn(async () => 'admin-user') },
      NEWSLETTER_QUEUE: { send: queueSend },
    } as any, {} as any);

    expect(queueSend).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(202);
    expect((await res.json() as { status: string }).status).toBe('processing');
  });

  it('marks persisted recipients failed when the queue cannot accept the message', async () => {
    const calls: Array<{ sql: string; args: any[] }> = [];
    const db = makeDb((sql, args) => {
      calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), args });
      return { run: { success: true } };
    });
    const queueSend = vi.fn().mockRejectedValue(new Error('queue unavailable'));

    const req = new Request('http://localhost/api/marketing/admin/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
        Origin: 'http://localhost',
      },
      body: JSON.stringify({
        subject: 'Queue failure',
        body_html: '<p>Hello</p>',
        recipients: ['buyer@example.com'],
        recipient_type: 'custom',
      }),
    });

    const res = await app.fetch(req, {
      ...allowedAdminEnv,
      DB: db,
      SESSION: { get: vi.fn(async () => 'admin-user') },
      NEWSLETTER_QUEUE: { send: queueSend },
    } as any, {} as any);

    expect(res.status).toBe(503);
    expect(calls.some(({ sql }) =>
      /UPDATE manual_email_recipients SET status = 'failed'/i.test(sql),
    )).toBe(true);
  });
});
