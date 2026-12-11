import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { getClientIp, verifyTurnstile } from '../lib/security';
import { sendInquiryNotification, sendInquiryReplyEmail } from '../lib/email';
import { getSettingString, getSiteSettings } from '../lib/siteSettings';
import {
  createInquiryMessage,
  ensureInquiryMailboxSchema,
  findInquiryById,
  findLatestInboundMessage,
  getInquiryReplySubject,
  listInquiryMessages,
  normalizeBrevoInboundEmail,
  upsertInquiryFromInboundEmail,
} from '../lib/inquiryMailbox';

const inquirySchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  email: z.string().email({ message: 'Valid email required' }).max(320),
  phone: z.string().max(50).optional(),
  company: z.string().max(200).optional(),
  product: z.string().max(500).optional(),
  message: z.string().min(1, 'Message is required').max(5000),
  source: z.enum(['contact', 'product']).default('contact'),
  locale: z.enum(['ja', 'en']).default('ja'),
  // Fix #1: Honeypot field — bots will fill this, humans won't see it (hidden via CSS)
  website: z.string().max(200, 'Bot detected').optional(),
  turnstileToken: z.string().optional(),
});

const replySchema = z.object({
  subject: z.string().max(500).optional(),
  message: z.string().min(1, 'Reply message is required').max(10000),
});

// KV-based rate limiter — shared across global edge isolates
async function isRateLimited(kv: KVNamespace, prefix: string, ip: string, max = 5): Promise<boolean> {
  const key = `rl_${prefix}:${ip}`;
  const count = parseInt(await kv.get(key) || '0');
  if (count >= max) return true;
  await kv.put(key, (count + 1).toString(), { expirationTtl: 60 });
  return false;
}

const inquiries = new Hono<{ Bindings: Env }>();

// Public: Submit inquiry (rate limited + honeypot)
inquiries.post('/', zValidator('json', inquirySchema), async (c) => {
  const data = c.req.valid('json');

  // Fix #1: Honeypot check — if 'website' field is filled, it's a bot
  if (data.website) {
    // Return 201 to trick bots into thinking it worked
    return c.json({ success: true, leadAccepted: false, message: 'Inquiry submitted successfully' }, 201);
  }

  // Rate limiting by IP via KV (5 submissions per 60s)
  const ip = getClientIp(c.req.raw.headers);
  if (await isRateLimited(c.env.SESSION, 'inq', ip)) {
    return c.json({ error: 'Too many requests. Please try again later.' }, 429);
  }

  const turnstile = await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, data.turnstileToken, ip);
  if (!turnstile.ok) {
    return c.json({ error: turnstile.message || 'Security verification failed.' }, 400);
  }

  const id = crypto.randomUUID();

  try {
    await ensureInquiryMailboxSchema(c.env.DB);

    await c.env.DB.prepare(
      'INSERT INTO inquiries (id, name, email, phone, company, product, message, source, locale) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      id, data.name, data.email, data.phone || null, data.company || null,
      data.product || null, data.message, data.source, data.locale
    ).run();

    await createInquiryMessage(c.env.DB, {
      inquiryId: id,
      direction: 'inbound',
      channel: 'form',
      subject: data.product ? `Product inquiry: ${data.product}` : 'Website inquiry',
      bodyText: data.message,
      senderEmail: data.email,
      senderName: data.name,
    });

    // Keep the non-blocking notification alive after the public response is returned.
    const notification = sendInquiryNotification({
      apiKey: c.env.BREVO_API_KEY,
      fromEmail: c.env.BREVO_FROM_EMAIL,
      fromName: c.env.BREVO_FROM_NAME,
    }, {
      name: data.name,
      email: data.email,
      phone: data.phone,
      company: data.company,
      product: data.product,
      message: data.message,
      source: data.source,
      locale: data.locale,
    }).catch((err) => console.error('[Inquiry Email] Failed to send notification:', err));

    if (c.env.WAIT_UNTIL) {
      c.env.WAIT_UNTIL(notification);
    } else {
      await notification;
    }

    return c.json({ success: true, leadAccepted: true, message: 'Inquiry submitted successfully' }, 201);
  } catch (error) {
    console.error('[Inquiry Error]', error);
    return c.json({ error: 'Failed to submit inquiry' }, 500);
  }
});

// Admin: List all inquiries (Fix #7: proper typing, no any[])
inquiries.get('/', requireAuth, async (c) => {
  await ensureInquiryMailboxSchema(c.env.DB);

  const page = Math.max(1, parseInt(c.req.query('page') || '1'));
  const limit = Math.min(Math.max(1, parseInt(c.req.query('limit') || '50')), 100);
  const offset = (page - 1) * limit;
  const unreadOnly = c.req.query('unread') === 'true';

  const query = unreadOnly
    ? `SELECT i.*,
              COUNT(m.id) as message_count,
              MAX(CASE WHEN m.direction = 'outbound' THEN m.created_at END) as last_replied_at,
              MAX(m.created_at) as last_message_at
       FROM inquiries i
       LEFT JOIN inquiry_messages m ON m.inquiry_id = i.id
       WHERE i.is_read = 0
       GROUP BY i.id
       ORDER BY COALESCE(MAX(m.created_at), i.created_at) DESC
       LIMIT ? OFFSET ?`
    : `SELECT i.*,
              COUNT(m.id) as message_count,
              MAX(CASE WHEN m.direction = 'outbound' THEN m.created_at END) as last_replied_at,
              MAX(m.created_at) as last_message_at
       FROM inquiries i
       LEFT JOIN inquiry_messages m ON m.inquiry_id = i.id
       GROUP BY i.id
       ORDER BY COALESCE(MAX(m.created_at), i.created_at) DESC
       LIMIT ? OFFSET ?`;

  const { results } = await c.env.DB.prepare(query).bind(limit, offset).all();

  const totalResult = await c.env.DB.prepare(
    'SELECT COUNT(*) as total FROM inquiries'
  ).first<{ total: number }>();
  const unreadResult = await c.env.DB.prepare(
    'SELECT COUNT(*) as total FROM inquiries WHERE is_read = 0'
  ).first<{ total: number }>();

  return c.json({
    data: results,
    total: totalResult?.total || 0,
    unread: unreadResult?.total || 0,
    page, limit,
  });
});

inquiries.get('/:id/messages', requireAuth, async (c) => {
  const inquiry = await findInquiryById(c.env.DB, c.req.param('id'));
  if (!inquiry) {
    return c.json({ error: 'Inquiry not found.' }, 404);
  }

  const messages = await listInquiryMessages(c.env.DB, inquiry);
  return c.json({ data: messages });
});

inquiries.post('/:id/reply', requireAuth, zValidator('json', replySchema), async (c) => {
  const inquiry = await findInquiryById(c.env.DB, c.req.param('id'));
  if (!inquiry) {
    return c.json({ error: 'Inquiry not found.' }, 404);
  }

  const payload = c.req.valid('json');
  const latestInbound = await findLatestInboundMessage(c.env.DB, inquiry.id);
  const subject = getInquiryReplySubject(payload.subject || latestInbound?.subject || inquiry.product || '');
  const siteSettings = await getSiteSettings(c.env.DB, inquiry.locale || '*');
  const representativeImageUrl = getSettingString(siteSettings, 'about_representative_image', '');
  const signatureImageUrl = getSettingString(siteSettings, 'about_representative_signature_image', '');
  const representativeTitle = getSettingString(siteSettings, 'about_representative_heading', 'Export Representative');
  const profileRows = getSettingString(siteSettings, 'about_profile_rows', '');
  const companyNameFromProfile = profileRows
    .split('\n')
    .map((line) => line.trim())
    .find((line) => /^(Company Name|会社名)\s*\|/i.test(line))
    ?.split('|')
    .slice(1)
    .join('|')
    .trim();

  const result = await sendInquiryReplyEmail({
    apiKey: c.env.BREVO_API_KEY,
    fromEmail: c.env.BREVO_FROM_EMAIL,
    fromName: c.env.BREVO_FROM_NAME,
  }, {
    inquiryId: inquiry.id,
    toEmail: inquiry.email,
    toName: inquiry.name,
    subject,
    message: payload.message,
    inReplyTo: latestInbound?.provider_message_id || null,
    representativeImageUrl,
    signatureImageUrl,
    representativeName: c.env.BREVO_FROM_NAME || undefined,
    representativeTitle,
    companyName: companyNameFromProfile || c.env.BREVO_FROM_NAME || 'Ark Trading',
  });

  if (!result.ok) {
    return c.json({ error: result.error || 'Failed to send reply.' }, 503);
  }

  await createInquiryMessage(c.env.DB, {
    inquiryId: inquiry.id,
    direction: 'outbound',
    channel: 'reply',
    subject,
    bodyText: payload.message,
    senderEmail: c.env.BREVO_FROM_EMAIL || 'info@arktrading.co.jp',
    senderName: c.env.BREVO_FROM_NAME || 'Ark Trading',
    recipientEmail: inquiry.email,
    providerMessageId: result.messageId,
    inReplyTo: latestInbound?.provider_message_id || null,
  });

  return c.json({
    success: true,
    message: 'Reply sent successfully.',
    data: {
      subject,
      providerMessageId: result.messageId || null,
    },
  });
});

inquiries.post('/inbound/brevo', async (c) => {
  const token = c.req.query('token') || c.req.header('x-brevo-parse-token') || '';
  if (!c.env.BREVO_INBOUND_PARSE_TOKEN || token !== c.env.BREVO_INBOUND_PARSE_TOKEN) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const payload = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!payload) {
    return c.json({ error: 'Invalid payload.' }, 400);
  }

  const normalized = normalizeBrevoInboundEmail(payload);
  if (!normalized.senderEmail || (!normalized.bodyText && !normalized.bodyHtml && !normalized.subject)) {
    return c.json({ error: 'Missing sender or message content.' }, 400);
  }

  await ensureInquiryMailboxSchema(c.env.DB);
  const inquiry = await upsertInquiryFromInboundEmail(c.env.DB, normalized);

  await createInquiryMessage(c.env.DB, {
    inquiryId: inquiry.id,
    direction: 'inbound',
    channel: 'email',
    subject: normalized.subject || null,
    bodyText: normalized.bodyText || normalized.subject || 'Inbound email received.',
    bodyHtml: normalized.bodyHtml || null,
    senderEmail: normalized.senderEmail,
    senderName: normalized.senderName || null,
    recipientEmail: c.env.BREVO_FROM_EMAIL || 'info@arktrading.co.jp',
    providerMessageId: normalized.providerMessageId || null,
    inReplyTo: normalized.inReplyTo || null,
    rawPayloadJson: normalized.rawPayload,
  });

  await c.env.DB.prepare('UPDATE inquiries SET is_read = 0 WHERE id = ?').bind(inquiry.id).run();

  return c.json({ success: true, inquiryId: inquiry.id }, 201);
});

// Admin: Mark as read
inquiries.patch('/:id/read', requireAuth, async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('UPDATE inquiries SET is_read = 1 WHERE id = ?').bind(id).run();
  return c.json({ success: true });
});

// Admin: Delete inquiry
inquiries.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  await ensureInquiryMailboxSchema(c.env.DB);
  await c.env.DB.prepare('DELETE FROM inquiry_messages WHERE inquiry_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM inquiries WHERE id = ?').bind(id).run();
  return c.json({ success: true });
});

export default inquiries;
