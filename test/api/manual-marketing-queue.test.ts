import { afterEach, describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { processManualEmail } from '../../src/newsletter-consumer';

type SqlCall = { sql: string; args: unknown[] };

function makeManualEmailDb(): { db: D1Database; calls: SqlCall[] } {
  const calls: SqlCall[] = [];
  const prepare = vi.fn((sql: string) => ({
    bind: (...args: unknown[]) => {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      calls.push({ sql: normalized, args });

      if (/FROM manual_emails WHERE id = \?/i.test(normalized)) {
        return {
          first: vi.fn().mockResolvedValue({
            id: 'email-1',
            subject: 'CAT 320D L photos',
            body_html: '<p>See attached</p>',
            status: 'processing',
          }),
          all: vi.fn().mockResolvedValue({ results: [] }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
      }

      if (/FROM manual_email_recipients/i.test(normalized)) {
        return {
          first: vi.fn().mockResolvedValue(null),
          all: vi.fn().mockResolvedValue({
            results: [
              { id: '11111111-1111-4111-8111-111111111111', email: 'one@example.com', status: 'pending' },
              { id: '22222222-2222-4222-8222-222222222222', email: 'two@example.com', status: 'pending' },
            ],
          }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
      }

      if (/FROM manual_email_attachments/i.test(normalized)) {
        return {
          first: vi.fn().mockResolvedValue(null),
          all: vi.fn().mockResolvedValue({
            results: [
              {
                filename: 'cat.jpg',
                content_type: 'image/jpeg',
                content_base64: 'AAAA',
              },
            ],
          }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
      }

      return {
        first: vi.fn().mockResolvedValue(null),
        all: vi.fn().mockResolvedValue({ results: [] }),
        run: vi.fn().mockResolvedValue({ success: true }),
      };
    },
  }));

  return {
    db: {
      prepare,
      batch: vi.fn().mockResolvedValue([]),
    } as unknown as D1Database,
    calls,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('manual marketing queue dispatch', () => {
  it('limits each manual-email queue job to ten recipients and chains the remainder', async () => {
    const recipients = Array.from({ length: 12 }, (_, index) => ({
      id: `${String(index + 1).padStart(8, '0')}-1111-4111-8111-111111111111`,
      email: `buyer${index + 1}@example.com`,
      status: 'pending',
    }));
    const parentUpdates: unknown[][] = [];
    const prepare = vi.fn((sql: string) => ({
      bind: (...args: unknown[]) => {
        const normalized = sql.replace(/\s+/g, ' ').trim();
        return {
          first: vi.fn().mockResolvedValue(
            /FROM manual_emails WHERE id = \?/i.test(normalized)
              ? { id: 'email-1', subject: 'Bulk', body_html: '<p>Hi</p>', status: 'processing' }
              : null,
          ),
          all: vi.fn().mockResolvedValue({
            results: /FROM manual_email_recipients/i.test(normalized)
              ? recipients.map((recipient) => ({ ...recipient }))
              : [],
          }),
          run: vi.fn().mockImplementation(async () => {
            if (/UPDATE manual_email_recipients SET status = 'sent'/i.test(normalized)) {
              const recipient = recipients.find((item) => item.id === args[1]);
              if (recipient) recipient.status = 'sent';
            }
            if (/UPDATE manual_emails SET status = 'processing', sent_count = \?, failed_count = \?/i.test(normalized)) {
              parentUpdates.push(args);
            }
            return { success: true };
          }),
        };
      },
    }));
    const db = {
      prepare,
      batch: vi.fn().mockResolvedValue([]),
    } as unknown as D1Database;
    const queueSend = vi.fn().mockResolvedValue(undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () => Promise.resolve(new Response(JSON.stringify({ messageId: 'msg' }), { status: 201 })),
    );

    await processManualEmail({
      DB: db,
      BREVO_API_KEY: 'k',
      BREVO_FROM_EMAIL: 'sales@arktrading.co.jp',
      NEWSLETTER_QUEUE: { send: queueSend },
    } as any, 'email-1');

    expect(fetchSpy).toHaveBeenCalledTimes(10);
    expect(recipients.filter((recipient) => recipient.status === 'pending')).toHaveLength(2);
    expect(queueSend).toHaveBeenCalledWith({ kind: 'dispatch-manual-email', emailId: 'email-1' });
    expect(parentUpdates.at(-1)).toEqual([10, 0, 'email-1']);
  });

  it('recovers a provider-accepted email after a transient recipient status write failure', async () => {
    let recipientStatus = 'pending';
    let failNextSentUpdate = true;
    const prepare = vi.fn((sql: string) => ({
      bind: (..._args: unknown[]) => {
        const normalized = sql.replace(/\s+/g, ' ').trim();
        return {
          first: vi.fn().mockResolvedValue(
            /FROM manual_emails WHERE id = \?/i.test(normalized)
              ? { id: 'email-1', subject: 'Retry safe', body_html: '<p>Hi</p>', status: 'processing' }
              : null,
          ),
          all: vi.fn().mockResolvedValue({
            results: /FROM manual_email_recipients/i.test(normalized)
              ? [{
                  id: '33333333-3333-4333-8333-333333333333',
                  email: 'buyer@example.com',
                  status: recipientStatus,
                }]
              : [],
          }),
          run: vi.fn().mockImplementation(async () => {
            if (/UPDATE manual_email_recipients SET status = 'sent'/i.test(normalized)) {
              if (failNextSentUpdate) {
                failNextSentUpdate = false;
                throw new Error('transient D1 write failure');
              }
              recipientStatus = 'sent';
            }
            return { success: true };
          }),
        };
      },
    }));
    const db = {
      prepare,
      batch: vi.fn().mockResolvedValue([]),
    } as unknown as D1Database;
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: 'msg-accepted' }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 'duplicate_parameter',
        message: 'idempotencyKey has already been used',
      }), { status: 400 }));

    const env = {
      DB: db,
      BREVO_API_KEY: 'k',
      BREVO_FROM_EMAIL: 'sales@arktrading.co.jp',
    };

    await expect(processManualEmail(env, 'email-1')).rejects.toThrow('transient D1 write failure');
    await expect(processManualEmail(env, 'email-1')).resolves.toBeUndefined();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(recipientStatus).toBe('sent');
  });

  it('loads persisted attachments and recipients, sends in the consumer, and finalizes counts', async () => {
    const { db, calls } = makeManualEmailDb();
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: 'msg-1' }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: 'msg-2' }), { status: 201 }));

    await processManualEmail(
      {
        DB: db,
        BREVO_API_KEY: 'k',
        BREVO_FROM_EMAIL: 'sales@arktrading.co.jp',
        BREVO_FROM_NAME: 'Ark Trading',
      },
      'email-1',
    );

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const firstPayload = JSON.parse((fetchSpy.mock.calls[0]![1] as RequestInit).body as string);
    expect(firstPayload.to).toEqual([{ email: 'one@example.com' }]);
    expect(firstPayload.attachment).toEqual([
      { name: 'cat.jpg', content: 'AAAA', contentType: 'image/jpeg' },
    ]);
    expect(firstPayload.headers).toEqual({
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
    });

    const recipientSentUpdates = calls.filter(({ sql }) =>
      /UPDATE manual_email_recipients SET status = 'sent'/i.test(sql),
    );
    expect(recipientSentUpdates).toHaveLength(2);

    const finalUpdate = calls.find(({ sql }) =>
      /UPDATE manual_emails SET status = \?, sent_count = \?, failed_count = \?, sent_at = CURRENT_TIMESTAMP/i.test(sql),
    );
    expect(finalUpdate?.args).toEqual(['sent', 2, 0, 'email-1']);
  });
});
