import { afterEach, describe, it, expect, vi } from 'vitest';
import app from '../../src/worker';
import {
  getInquiryReplySubject,
  normalizeBrevoInboundEmail,
  normalizeParsedInboundEmail,
} from '../../src/lib/inquiryMailbox';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Inquiry API endpoint (Integration)', () => {
  it('should reject invalid payloads according to Zod schema', async () => {
    const req = new Request('http://localhost/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Invalid payload: missing email and message
      body: JSON.stringify({ name: '' }) 
    });
    
    // The Zod Validator middleware will intercept this before it hits the DB
    const res = await app.fetch(req, {} as any, {} as any);
    expect(res.status).toBe(400);
  });

  it('should successfully trap bots using the honeypot field', async () => {
    const req = new Request('http://localhost/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        name: 'Spam Bot', 
        email: 'bot@spam.com', 
        message: 'Buy cheap watches!',
        website: 'http://spam-link.com' // Honeypot field filled
      })
    });
    
    const res = await app.fetch(req, {} as any, {} as any);
    expect(res.status).toBe(201);
    
    const json = await res.json() as any;
    expect(json.success).toBe(true);
    expect(json.leadAccepted).toBe(false);
    expect(json.message).toBe('Inquiry submitted successfully');
  });

  it('rejects inbound Brevo webhook requests with an invalid token', async () => {
    const req = new Request('http://localhost/api/inquiries/inbound/brevo?token=wrong-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const res = await app.fetch(req, {
      BREVO_INBOUND_PARSE_TOKEN: 'expected-token',
    } as any, {} as any);

    expect(res.status).toBe(401);
  });

  it('keeps the admin notification alive after accepting a public inquiry', async () => {
    const waitUntil = vi.fn();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: 'notification-1' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const db = {
      batch: async () => [],
      prepare: () => ({
        bind: () => ({
          run: async () => ({ success: true }),
        }),
      }),
    };
    const session = {
      get: async () => null,
      put: async () => undefined,
    };

    const req = new Request('http://localhost/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Customer',
        email: 'customer@example.com',
        message: 'Please send a quote.',
        turnstileToken: 'valid-token',
      }),
    });

    const res = await app.fetch(req, {
      DB: db,
      SESSION: session,
      TURNSTILE_SECRET_KEY: 'REDACTED_HISTORICAL_VALUE',
      BREVO_API_KEY: 'brevo-key',
      BREVO_FROM_EMAIL: 'info@arktrading.co.jp',
      WAIT_UNTIL: waitUntil,
    } as any, {} as any);

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ success: true, leadAccepted: true });
    expect(waitUntil).toHaveBeenCalledOnce();
    await waitUntil.mock.calls[0]?.[0];
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('Inquiry mailbox helpers', () => {
  it('normalizes Brevo inbound payload fields into a consistent shape', () => {
    const normalized = normalizeBrevoInboundEmail({
      From: 'Customer Name <customer@example.com>',
      Subject: 'Need shipping quote',
      TextBody: 'Please share CIF pricing.',
      MessageID: '<mail-123@example.com>',
      InReplyTo: '<reply-999@example.com>',
      Headers: {
        'X-Ark-Inquiry-Id': 'inq_123',
      },
    });

    expect(normalized).toEqual({
      senderEmail: 'customer@example.com',
      senderName: 'Customer Name',
      subject: 'Need shipping quote',
      bodyText: 'Please share CIF pricing.',
      bodyHtml: '',
      providerMessageId: '<mail-123@example.com>',
      inReplyTo: '<reply-999@example.com>',
      inquiryId: 'inq_123',
      rawPayload: expect.any(String),
    });
  });

  it('builds a reply subject without double-prefixing re', () => {
    expect(getInquiryReplySubject('Need pricing details')).toBe('Re: Need pricing details');
    expect(getInquiryReplySubject('Re: Existing thread')).toBe('Re: Existing thread');
    expect(getInquiryReplySubject('')).toBe('Re: Ark Trading Inquiry');
  });

  it('normalizes parsed email worker payloads with reply-to priority', () => {
    const normalized = normalizeParsedInboundEmail({
      from: { address: 'sender@example.com', name: 'Sender Name' },
      replyTo: [{ address: 'reply@example.com', name: 'Reply Person' }],
      subject: 'Factory stock request',
      text: 'Can you confirm stock and FOB price?',
      html: '<p>Can you confirm stock and FOB price?</p>',
      messageId: '<msg-123@example.com>',
      references: ['<older@example.com>'],
      headers: [
        { key: 'x-ark-inquiry-id', value: 'inq_from_header' },
      ],
    });

    expect(normalized).toEqual({
      senderEmail: 'reply@example.com',
      senderName: 'Reply Person',
      subject: 'Factory stock request',
      bodyText: 'Can you confirm stock and FOB price?',
      bodyHtml: '<p>Can you confirm stock and FOB price?</p>',
      providerMessageId: '<msg-123@example.com>',
      inReplyTo: '<older@example.com>',
      inquiryId: 'inq_from_header',
      rawPayload: expect.any(String),
    });
  });
});
