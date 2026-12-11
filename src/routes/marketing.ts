import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { enqueueManualEmail, escapeHtml, getSubscribers } from '../lib/newsletter';
import { createEmailAuditEvent, createEmailAuditEvents, listEmailAuditEvents } from '../lib/emailAudit';
import { CONTACT_EMAIL, SITE_DOMAIN } from '../lib/config';
import { splitDeliverableEmails } from '../lib/emailValidation';

const marketing = new Hono<{ Bindings: Env }>();

// ── Helpers ──────────────────────────────────────────────

export interface EmailAttachment {
  filename: string;
  content: string;
  contentType: string;
}

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';
const BREVO_TRANSIENT_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504, 522, 523, 524]);
const BREVO_SEND_ATTEMPTS = 3;
const BREVO_REQUEST_TIMEOUT_MS = 20_000;

function isTransientBrevoStatus(status: number): boolean {
  return BREVO_TRANSIENT_STATUS_CODES.has(status) || status >= 500;
}

function isBrevoIdempotencyDuplicate(status: number, rawBody: string): boolean {
  if (status !== 400) return false;

  try {
    const parsed = JSON.parse(rawBody) as { code?: unknown; message?: unknown; error?: unknown };
    const detail = [parsed.message, parsed.error]
      .filter((value): value is string => typeof value === 'string')
      .join(' ');

    return parsed.code === 'duplicate_parameter' && /idempotency/i.test(detail);
  } catch {
    return false;
  }
}

function normalizeBrevoError(status: number, rawBody: string, attempts: number): string {
  const body = rawBody.trim();

  try {
    const parsed = JSON.parse(body) as { message?: unknown; error?: unknown; code?: unknown };
    const message = typeof parsed.message === 'string'
      ? parsed.message
      : typeof parsed.error === 'string'
        ? parsed.error
        : null;
    if (message?.trim()) {
      return `Brevo API error ${status}: ${message.trim()}`;
    }
  } catch {
    // Brevo and upstream proxies can return plain text or HTML for transient failures.
  }

  if (status === 522) {
    return `Brevo API temporary timeout (HTTP 522) after ${attempts} attempt(s). Please try resend from the email detail page.`;
  }

  if (body && body.length <= 500) {
    return `Brevo API error ${status}: ${body}`;
  }

  return `Brevo API error ${status}. Please try resend from the email detail page.`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendMarketingEmail(
  env: { BREVO_API_KEY?: string; BREVO_FROM_EMAIL?: string; BREVO_FROM_NAME?: string; NEWSLETTER_REPLY_TO?: string },
  input: { to: string; subject: string; html: string; attachments?: EmailAttachment[]; idempotencyKey?: string }
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  if (!env.BREVO_API_KEY || !env.BREVO_FROM_EMAIL) {
    return { ok: false, error: 'Brevo API credentials not configured.' };
  }

  const payload: Record<string, unknown> = {
    sender: {
      email: env.BREVO_FROM_EMAIL,
      name: env.BREVO_FROM_NAME || 'Ark Trading',
    },
    to: [{ email: input.to }],
    subject: input.subject,
    htmlContent: input.html,
    replyTo: {
      email: env.NEWSLETTER_REPLY_TO || CONTACT_EMAIL,
    },
  };

  if (input.attachments && input.attachments.length > 0) {
    payload.attachment = input.attachments.map((a) => ({
      name: a.filename,
      content: a.content,
      contentType: a.contentType,
    }));
  }

  if (input.idempotencyKey) {
    payload.headers = {
      idempotencyKey: input.idempotencyKey,
    };
  }

  let lastError = 'Unknown Brevo API error.';

  for (let attempt = 1; attempt <= BREVO_SEND_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), BREVO_REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(BREVO_SEND_URL, {
        method: 'POST',
        headers: {
          'api-key': env.BREVO_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = (await res.json()) as { messageId?: string };
        return { ok: true, messageId: data.messageId };
      }

      const responseText = await res.text();
      if (isBrevoIdempotencyDuplicate(res.status, responseText)) {
        return { ok: true };
      }

      lastError = normalizeBrevoError(res.status, responseText, attempt);

      if (!isTransientBrevoStatus(res.status) || attempt === BREVO_SEND_ATTEMPTS) {
        return { ok: false, error: normalizeBrevoError(res.status, responseText, attempt) };
      }
    } catch (error) {
      lastError = controller.signal.aborted
        ? `Brevo API request timed out after ${BREVO_REQUEST_TIMEOUT_MS / 1000}s.`
        : error instanceof Error
          ? `Brevo API request failed: ${error.message}`
          : 'Brevo API request failed.';
      if (attempt === BREVO_SEND_ATTEMPTS) {
        return { ok: false, error: lastError };
      }
    } finally {
      clearTimeout(timeoutId);
    }

    await wait(250 * attempt);
  }

  return { ok: false, error: lastError };
}

const RESPONSIVE_EMAIL_IMAGE_STYLE = [
  'display:block',
  'width:100% !important',
  'max-width:100% !important',
  'height:auto !important',
  'margin:12px auto',
  'border:0',
  'outline:none',
  'text-decoration:none',
  '-ms-interpolation-mode:bicubic',
].join('; ');
const RESPONSIVE_EMAIL_IMAGE_LINK_STYLE = 'display:block; max-width:100%; text-decoration:none; border:0;';

function makeAbsoluteEmailUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^(?:https?:|mailto:|tel:|data:|cid:|#)/i.test(trimmed)) {
    return value;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  if (trimmed.startsWith('/')) {
    return `${SITE_DOMAIN}${trimmed}`;
  }
  return value;
}

function escapeEmailAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function getHtmlAttribute(tag: string, attrName: string): string | null {
  const match = tag.match(new RegExp(`\\s${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? match[1] ?? match[2] ?? match[3] ?? '' : null;
}

function removeHtmlAttribute(tag: string, attrName: string): string {
  return tag.replace(new RegExp(`\\s${attrName}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`, 'gi'), '');
}

function setHtmlAttribute(tag: string, attrName: string, value: string): string {
  const withoutAttribute = removeHtmlAttribute(tag, attrName);
  const closing = withoutAttribute.endsWith('/>') ? ' />' : '>';
  const body = withoutAttribute.replace(/\s*\/?>$/, '').trimEnd();
  return `${body} ${attrName}="${escapeEmailAttribute(value)}"${closing}`;
}

function mergeResponsiveImageStyle(existingStyle: string | null): string {
  const cleanedStyle = existingStyle?.trim().replace(/;+$/, '');
  return cleanedStyle ? `${cleanedStyle}; ${RESPONSIVE_EMAIL_IMAGE_STYLE}` : RESPONSIVE_EMAIL_IMAGE_STYLE;
}

function normalizeEmailImageTag(imgTag: string): string {
  let tag = removeHtmlAttribute(imgTag, 'width');
  tag = removeHtmlAttribute(tag, 'height');
  tag = setHtmlAttribute(tag, 'style', mergeResponsiveImageStyle(getHtmlAttribute(imgTag, 'style')));
  tag = setHtmlAttribute(tag, 'width', '600');
  return tag;
}

function isInsideAnchor(html: string, offset: number): boolean {
  const beforeImage = html.slice(0, offset);
  return beforeImage.lastIndexOf('<a ') > beforeImage.lastIndexOf('</a>');
}

function wrapImageWithEmailLink(imgTag: string, src: string, html: string, offset: number): string {
  const trimmedSrc = src.trim();
  if (!/^https?:\/\//i.test(trimmedSrc) || isInsideAnchor(html, offset)) {
    return imgTag;
  }

  return `<a href="${escapeEmailAttribute(trimmedSrc)}" target="_blank" rel="noopener noreferrer" style="${RESPONSIVE_EMAIL_IMAGE_LINK_STYLE}">${imgTag}</a>`;
}

function prepareEmailBodyHtmlForDelivery(bodyHtml: string): string {
  const absolutizedHtml = bodyHtml.replace(
    /\b(src|href)=(['"])([^'"]+)\2/gi,
    (_match, attr: string, quote: string, url: string) => `${attr}=${quote}${makeAbsoluteEmailUrl(url)}${quote}`,
  );

  return absolutizedHtml.replace(/<img\b[^>]*>/gi, (imgTag: string, offset: number, html: string) => {
    const normalizedImgTag = normalizeEmailImageTag(imgTag);
    const src = getHtmlAttribute(normalizedImgTag, 'src');
    return src ? wrapImageWithEmailLink(normalizedImgTag, src, html, offset) : normalizedImgTag;
  });
}

export function buildMarketingEmailHtml(subject: string, bodyHtml: string): string {
  const deliverableBodyHtml = prepareEmailBodyHtmlForDelivery(bodyHtml);
  return `
    <div style="font-family: Inter, Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:640px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
        <div style="background:#0f172a; color:#ffffff; padding:32px 28px;">
          <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.22em; text-transform:uppercase; color:#fecaca;">Ark Trading</p>
          <h1 style="margin:0; font-size:26px; line-height:1.3;">${escapeHtml(subject)}</h1>
        </div>
        <div style="padding:28px; font-size:15px; line-height:1.7; color:#0f172a;">
          ${deliverableBodyHtml}
        </div>
        <div style="padding:20px 28px; border-top:1px solid #e2e8f0; background:#f8fafc; font-size:13px; line-height:1.7; color:#475569;">
          <p style="margin:0;">Ark Trading LLC<br>${escapeHtml(CONTACT_EMAIL)}</p>
        </div>
      </div>
    </div>
  `;
}

// ── Schemas ──────────────────────────────────────────────

export const attachmentSchema = z.object({
  filename: z.string().min(1, 'Filename required').max(255),
  content: z.string().min(1, 'Content required').max(7 * 1024 * 1024, 'Attachment exceeds 7MB limit'),
  contentType: z.string().regex(/^image\/(jpeg|png|webp|gif)$/, 'Only JPEG, PNG, WEBP, GIF images are allowed'),
});

export const sendEmailSchema = z.object({
  subject: z.string().min(1, 'Subject is required').max(500),
  body_html: z.string().min(1, 'Email body is required'),
  // Malformed addresses (e.g. legacy rows imported before email validation
  // existed) are dropped rather than rejecting the whole broadcast.
  recipients: z
    .array(z.string())
    .min(1, { message: 'At least one recipient required' })
    .transform((values) => splitDeliverableEmails(values).valid)
    .pipe(z.array(z.string().email()).min(1, { message: 'At least one valid recipient required' })),
  recipient_type: z.enum(['custom', 'subscribers', 'group']).default('custom'),
  recipient_group_id: z.string().optional(),
  attachments: z.array(attachmentSchema).max(20, 'Maximum 20 attachments per email').optional(),
});

const createGroupSchema = z.object({
  name: z.string().min(1, 'Group name required').max(100),
  emails: z.array(z.string().email()).min(1, { message: 'At least one email required' }),
});

const updateGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  emails: z.array(z.string().email()).min(1).optional(),
});

// ── Email Endpoints ──────────────────────────────────────

// List all manual emails (paginated)
marketing.get('/admin/emails', requireAuth, async (c) => {
  const page = Math.max(1, parseInt(c.req.query('page') || '1'));
  const limit = Math.min(Math.max(1, parseInt(c.req.query('limit') || '20')), 100);
  const offset = (page - 1) * limit;

  const [emails, totalResult, statsResult] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, subject, recipient_type, status, total_recipients, sent_count, failed_count, attachment_count, created_at, sent_at
       FROM manual_emails
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    ).bind(limit, offset).all(),
    c.env.DB.prepare('SELECT COUNT(*) as total FROM manual_emails').first<{ total: number }>(),
    c.env.DB.prepare(
      `SELECT
         COUNT(*) as total_emails,
         SUM(CASE WHEN created_at >= datetime('now', '-30 days') THEN 1 ELSE 0 END) as this_month,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
       FROM manual_emails`
    ).first<{ total_emails: number; this_month: number; failed: number }>(),
  ]);

  return c.json({
    data: emails.results ?? [],
    total: totalResult?.total ?? 0,
    stats: {
      total_emails: statsResult?.total_emails ?? 0,
      this_month: statsResult?.this_month ?? 0,
      failed: statsResult?.failed ?? 0,
    },
    page,
    limit,
  });
});

// Get single email with recipients
marketing.get('/admin/emails/:id', requireAuth, async (c) => {
  const id = c.req.param('id');

  const [email, recipients, events, attachments] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, subject, body_html, recipient_type, recipient_group_id, status,
              total_recipients, sent_count, failed_count, attachment_count, created_at, sent_at
       FROM manual_emails WHERE id = ?`
    ).bind(id).first(),
    c.env.DB.prepare(
      `SELECT id, email, status, provider_message_id, error, sent_at
       FROM manual_email_recipients
       WHERE email_id = ?
       ORDER BY sent_at DESC NULLS LAST`
    ).bind(id).all(),
    listEmailAuditEvents(c.env.DB, 'manual_email', id),
    c.env.DB.prepare(
      `SELECT id, filename, content_type, sort_order
       FROM manual_email_attachments
       WHERE email_id = ?
       ORDER BY sort_order ASC`
    ).bind(id).all(),
  ]);

  if (!email) {
    throw new HTTPException(404, { message: 'Email not found.' });
  }

  return c.json({
    ...email,
    recipients: recipients.results ?? [],
    attachments: attachments.results ?? [],
    events,
  });
});

marketing.get('/admin/emails/:id/events', requireAuth, async (c) => {
  const id = c.req.param('id');
  const events = await listEmailAuditEvents(c.env.DB, 'manual_email', id);
  return c.json({ data: events });
});

// Delete a sent email (and its recipients, attachments, audit events)
marketing.delete('/admin/emails/:id', requireAuth, async (c) => {
  const id = c.req.param('id');

  const existing = await c.env.DB.prepare(
    'SELECT id, subject FROM manual_emails WHERE id = ?'
  ).bind(id).first<{ id: string; subject: string }>();

  if (!existing) {
    throw new HTTPException(404, { message: 'Email not found.' });
  }

  // Tear down dependents first. Children use ON DELETE CASCADE so the parent
  // DELETE alone would suffice, but executing the children explicitly makes
  // the intent clear and is robust to schema changes that relax the cascade.
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM manual_email_recipients WHERE email_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM manual_email_attachments WHERE email_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM email_events WHERE entity_type = ? AND entity_id = ?').bind(
      'manual_email',
      id
    ),
    c.env.DB.prepare('DELETE FROM manual_emails WHERE id = ?').bind(id),
  ]);

  await createEmailAuditEvent(c.env.DB, {
    entityType: 'manual_email',
    entityId: id,
    eventType: 'manual_email_deleted',
    actorType: 'admin',
    metadata: { subject: existing.subject },
  });

  return c.json({ ok: true, deleted: id });
});

// Send email
marketing.post('/admin/emails', requireAuth, zValidator('json', sendEmailSchema), async (c) => {
  const payload = c.req.valid('json');
  const emailId = crypto.randomUUID();
  const attachments = payload.attachments ?? [];

  // Insert main record (persist attachment count for display in the detail view;
  // the actual base64 content lives in memory for this request and is captured
  // in the audit event so resends can re-attach the same files).
  await c.env.DB.prepare(
    `INSERT INTO manual_emails (id, subject, body_html, recipient_type, recipient_group_id, status, total_recipients, attachment_count)
     VALUES (?, ?, ?, ?, ?, 'processing', ?, ?)`
  ).bind(
    emailId,
    payload.subject,
    payload.body_html,
    payload.recipient_type,
    payload.recipient_group_id || null,
    payload.recipients.length,
    attachments.length
  ).run();
  await createEmailAuditEvent(c.env.DB, {
    entityType: 'manual_email',
    entityId: emailId,
    eventType: 'manual_email_created',
    actorType: 'admin',
    metadata: {
      subject: payload.subject,
      recipient_type: payload.recipient_type,
      recipient_group_id: payload.recipient_group_id || null,
      total_recipients: payload.recipients.length,
      attachment_count: attachments.length,
    },
  });

  // Insert recipient rows
  const recipientStmts = payload.recipients.map((email) =>
    c.env.DB.prepare(
      `INSERT INTO manual_email_recipients (id, email_id, email, status) VALUES (?, ?, ?, 'pending')`
    ).bind(crypto.randomUUID(), emailId, email)
  );

  // Persist attachments so retries can re-attach them.
  const attachmentStmts = attachments.map((att, idx) =>
    c.env.DB.prepare(
      `INSERT INTO manual_email_attachments (id, email_id, filename, content_type, content_base64, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(crypto.randomUUID(), emailId, att.filename, att.contentType, att.content, idx)
  );

  await c.env.DB.batch([...recipientStmts, ...attachmentStmts]);

  try {
    await enqueueManualEmail(c.env.NEWSLETTER_QUEUE, emailId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to queue email.';
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE manual_email_recipients
         SET status = 'failed', error = ?
         WHERE email_id = ? AND status = 'pending'`
      ).bind(message, emailId),
      c.env.DB.prepare(
        `UPDATE manual_emails
         SET status = 'failed', failed_count = ?
         WHERE id = ?`
      ).bind(payload.recipients.length, emailId),
    ]);
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'manual_email',
      entityId: emailId,
      eventType: 'manual_email_queue_failed',
      actorType: 'system',
      metadata: { error: message },
    });
    throw new HTTPException(503, { message });
  }

  try {
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'manual_email',
      entityId: emailId,
      eventType: 'manual_email_queued',
      actorType: 'admin',
      metadata: {
        total_recipients: payload.recipients.length,
        attachment_count: attachments.length,
      },
    });
  } catch (error) {
    console.error('[Marketing] Failed to record queued audit event', error);
  }

  return c.json({
    id: emailId,
    status: 'processing',
    sent_count: 0,
    failed_count: 0,
    message: `Email queued for delivery to ${payload.recipients.length} recipient(s).`,
  }, 202);
});

// Resend failed recipients
marketing.post('/admin/emails/:id/resend', requireAuth, async (c) => {
  const emailId = c.req.param('id');

  const email = await c.env.DB.prepare(
    `SELECT id, subject, body_html FROM manual_emails WHERE id = ?`
  ).bind(emailId).first<{ id: string; subject: string; body_html: string }>();

  if (!email) {
    throw new HTTPException(404, { message: 'Email not found.' });
  }

  const [failedRecipients, attachmentRows] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, email FROM manual_email_recipients WHERE email_id = ? AND status = 'failed'`
    ).bind(emailId).all<{ id: string; email: string }>(),
    c.env.DB.prepare(
      `SELECT filename, content_type, content_base64 FROM manual_email_attachments
       WHERE email_id = ? ORDER BY sort_order ASC`
    ).bind(emailId).all<{ filename: string; content_type: string; content_base64: string }>(),
  ]);

  const recipients = failedRecipients.results ?? [];
  if (recipients.length === 0) {
    return c.json({ message: 'No failed recipients to resend.' });
  }

  const storedAttachments: EmailAttachment[] = (attachmentRows.results ?? []).map((a) => ({
    filename: a.filename,
    content: a.content_base64,
    contentType: a.content_type,
  }));

  const fullHtml = buildMarketingEmailHtml(email.subject, email.body_html);
  let sentCount = 0;
  let failedCount = 0;
  const auditEvents: Parameters<typeof createEmailAuditEvents>[1] = [
    {
      entityType: 'manual_email',
      entityId: emailId,
      eventType: 'manual_email_resend_started',
      actorType: 'admin',
      metadata: {
        retry_count: recipients.length,
        attachment_count: storedAttachments.length,
      },
    },
  ];

  for (const recipient of recipients) {
    const result = await sendMarketingEmail(c.env, {
      to: recipient.email,
      subject: email.subject,
      html: fullHtml,
      attachments: storedAttachments.length > 0 ? storedAttachments : undefined,
      idempotencyKey: recipient.id,
    });

    if (result.ok) {
      sentCount++;
      await c.env.DB.prepare(
        `UPDATE manual_email_recipients
         SET status = 'sent', provider_message_id = ?, error = NULL, sent_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).bind(result.messageId || null, recipient.id).run();
      auditEvents.push({
        entityType: 'manual_email',
        entityId: emailId,
        eventType: 'manual_email_recipient_resent',
        email: recipient.email,
        actorType: 'system',
        metadata: {
          provider_message_id: result.messageId || null,
        },
      });
    } else {
      failedCount++;
      await c.env.DB.prepare(
        `UPDATE manual_email_recipients SET error = ? WHERE id = ?`
      ).bind(result.error || 'Unknown error', recipient.id).run();
      auditEvents.push({
        entityType: 'manual_email',
        entityId: emailId,
        eventType: 'manual_email_recipient_failed',
        email: recipient.email,
        actorType: 'system',
        metadata: {
          error: result.error || 'Unknown error',
        },
      });
    }
  }

  const finalStatus = failedCount === 0 ? 'sent' : sentCount === 0 ? 'failed' : 'partial';
  await createEmailAuditEvents(c.env.DB, auditEvents);

  return c.json({
    retried: recipients.length,
    sent_count: sentCount,
    failed_count: failedCount,
    status: finalStatus,
  });
});

// ── Subscriber Groups ──────────────────────────────────────

marketing.get('/admin/groups', requireAuth, async (c) => {
  const groups = await c.env.DB.prepare(
    `SELECT
       g.id,
       g.name,
       g.created_at,
       COUNT(m.id) AS member_count
     FROM email_groups g
     LEFT JOIN email_group_members m ON m.group_id = g.id
     GROUP BY g.id, g.name, g.created_at
     ORDER BY g.created_at DESC`
  ).all();
  return c.json({ data: groups.results ?? [] });
});

marketing.get('/admin/groups/:id', requireAuth, async (c) => {
  const id = c.req.param('id');

  const [group, members] = await Promise.all([
    c.env.DB.prepare(
      'SELECT id, name, created_at FROM email_groups WHERE id = ?'
    ).bind(id).first<{ id: string; name: string; created_at: string }>(),
    c.env.DB.prepare(
      `SELECT id, email, name
       FROM email_group_members
       WHERE group_id = ?
       ORDER BY email ASC`
    ).bind(id).all<{ id: string; email: string; name: string | null }>(),
  ]);

  if (!group) {
    throw new HTTPException(404, { message: 'Group not found.' });
  }

  return c.json({
    ...group,
    members: members.results ?? [],
  });
});

marketing.post('/admin/groups', requireAuth, zValidator('json', createGroupSchema), async (c) => {
  const payload = c.req.valid('json');
  const id = crypto.randomUUID();
  const emailList = Array.from(new Set(payload.emails.map((e) => e.toLowerCase().trim())));

  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO email_groups (id, name) VALUES (?, ?)'
    ).bind(id, payload.name),
    ...emailList.map((email) =>
      c.env.DB.prepare(
        'INSERT INTO email_group_members (id, group_id, email, name) VALUES (?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), id, email, null)
    ),
  ]);

  return c.json({ id, name: payload.name, emails: emailList }, 201);
});

marketing.put('/admin/groups/:id', requireAuth, zValidator('json', updateGroupSchema), async (c) => {
  const id = c.req.param('id');
  const payload = c.req.valid('json');
  const existing = await c.env.DB.prepare('SELECT id FROM email_groups WHERE id = ?').bind(id).first();
  if (!existing) throw new HTTPException(404, { message: 'Group not found.' });

  const statements = [];
  if (payload.name) {
    statements.push(
      c.env.DB.prepare('UPDATE email_groups SET name = ? WHERE id = ?').bind(payload.name, id)
    );
  }
  if (payload.emails) {
    const emailList = Array.from(new Set(payload.emails.map((e) => e.toLowerCase().trim())));
    statements.push(c.env.DB.prepare('DELETE FROM email_group_members WHERE group_id = ?').bind(id));
    statements.push(
      ...emailList.map((email) =>
        c.env.DB.prepare(
          'INSERT INTO email_group_members (id, group_id, email, name) VALUES (?, ?, ?, ?)'
        ).bind(crypto.randomUUID(), id, email, null)
      )
    );
  }

  if (statements.length > 0) {
    await c.env.DB.batch(statements);
  }
  return c.json({ ok: true });
});

marketing.delete('/admin/groups/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM email_groups WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ── Subscribers ───────────────────────────────────────────

marketing.get('/admin/subscribers', requireAuth, async (c) => {
  const subscribers = await getSubscribers(c.env.DB);
  return c.json({ data: subscribers });
});

export default marketing;
