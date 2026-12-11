type InquiryMessageDirection = 'inbound' | 'outbound';
type InquiryMessageChannel = 'form' | 'email' | 'reply';

export interface InquiryMessageRecord {
  id: string;
  inquiry_id: string;
  direction: InquiryMessageDirection;
  channel: InquiryMessageChannel;
  subject: string | null;
  body_text: string;
  body_html: string | null;
  sender_email: string;
  sender_name: string | null;
  recipient_email: string | null;
  provider_message_id: string | null;
  in_reply_to: string | null;
  raw_payload_json: string | null;
  created_at: string;
}

export interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  product: string | null;
  message: string;
  source: 'contact' | 'product';
  locale: 'ja' | 'en';
  is_read: number;
  created_at: string;
}

export interface NormalizedInboundEmail {
  senderEmail: string;
  senderName: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  providerMessageId: string;
  inReplyTo: string;
  inquiryId: string;
  rawPayload: string;
}

interface ParsedAddress {
  address?: string;
  name?: string;
}

interface ParsedInboundEmailInput {
  from?: ParsedAddress;
  replyTo?: ParsedAddress[];
  subject?: string;
  text?: string;
  html?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  headers?: Array<{ key?: string; value?: string }>;
}

let schemaReady = false;

function textValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function firstTextValue(...values: unknown[]): string {
  for (const value of values) {
    const next = textValue(value);
    if (next) return next;
  }
  return '';
}

function parseEmailAddress(value: string): { email: string; name: string } {
  const trimmed = value.trim();
  const match = trimmed.match(/^(.*)<([^>]+)>$/);
  if (!match) {
    return {
      email: trimmed.toLowerCase(),
      name: '',
    };
  }

  return {
    name: match[1].trim().replace(/^"|"$/g, ''),
    email: match[2].trim().toLowerCase(),
  };
}

function extractHeaderValue(headers: unknown, key: string): string {
  if (!headers || typeof headers !== 'object') return '';

  if (!Array.isArray(headers)) {
    const direct = (headers as Record<string, unknown>)[key];
    if (typeof direct === 'string') return direct.trim();

    const lowerKey = Object.keys(headers as Record<string, unknown>)
      .find((headerKey) => headerKey.toLowerCase() === key.toLowerCase());
    if (!lowerKey) return '';

    const lowerValue = (headers as Record<string, unknown>)[lowerKey];
    return typeof lowerValue === 'string' ? lowerValue.trim() : '';
  }

  for (const header of headers) {
    if (!header || typeof header !== 'object') continue;
    const headerRecord = header as Record<string, unknown>;
    const name = textValue(headerRecord.name) || textValue(headerRecord.key);
    if (name.toLowerCase() !== key.toLowerCase()) continue;
    return textValue(headerRecord.value);
  }

  return '';
}

export function normalizeBrevoInboundEmail(payload: Record<string, unknown>): NormalizedInboundEmail {
  const fromRaw = firstTextValue(payload.From, payload.from, payload.sender);
  const parsedFrom = parseEmailAddress(fromRaw);
  const senderEmail = parsedFrom.email;
  const senderName = parsedFrom.name;

  return {
    senderEmail,
    senderName,
    subject: firstTextValue(payload.Subject, payload.subject),
    bodyText: firstTextValue(payload.TextBody, payload.text, payload.textBody, payload['stripped-text']),
    bodyHtml: firstTextValue(payload.HtmlBody, payload.html, payload.htmlBody),
    providerMessageId: firstTextValue(payload.MessageID, payload['Message-Id'], payload.messageId),
    inReplyTo: firstTextValue(payload.InReplyTo, payload['In-Reply-To'], payload.inReplyTo),
    inquiryId: extractHeaderValue(payload.Headers ?? payload.headers, 'X-Ark-Inquiry-Id'),
    rawPayload: JSON.stringify(payload),
  };
}

export function normalizeParsedInboundEmail(payload: ParsedInboundEmailInput): NormalizedInboundEmail {
  const preferredSender = payload.replyTo?.[0] ?? payload.from ?? {};

  return {
    senderEmail: textValue(preferredSender.address).toLowerCase(),
    senderName: textValue(preferredSender.name),
    subject: textValue(payload.subject),
    bodyText: textValue(payload.text),
    bodyHtml: textValue(payload.html),
    providerMessageId: textValue(payload.messageId),
    inReplyTo: textValue(payload.inReplyTo) || textValue(payload.references?.[0]),
    inquiryId: extractHeaderValue(payload.headers, 'X-Ark-Inquiry-Id'),
    rawPayload: JSON.stringify(payload),
  };
}

export function getInquiryReplySubject(subject?: string | null): string {
  const normalized = textValue(subject);
  if (!normalized) return 'Re: Ark Trading Inquiry';
  if (/^re:/i.test(normalized)) return normalized;
  return `Re: ${normalized}`;
}

export async function ensureInquiryMailboxSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;

  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS inquiry_messages (
        id TEXT PRIMARY KEY,
        inquiry_id TEXT NOT NULL,
        direction TEXT NOT NULL,
        channel TEXT NOT NULL,
        subject TEXT,
        body_text TEXT NOT NULL,
        body_html TEXT,
        sender_email TEXT NOT NULL,
        sender_name TEXT,
        recipient_email TEXT,
        provider_message_id TEXT,
        in_reply_to TEXT,
        raw_payload_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_inquiry_messages_inquiry_id_created_at
      ON inquiry_messages (inquiry_id, created_at DESC)
    `),
    db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_inquiry_messages_sender_email
      ON inquiry_messages (sender_email, created_at DESC)
    `),
  ]);

  schemaReady = true;
}

export async function createInquiryMessage(
  db: D1Database,
  input: {
    inquiryId: string;
    direction: InquiryMessageDirection;
    channel: InquiryMessageChannel;
    subject?: string | null;
    bodyText: string;
    bodyHtml?: string | null;
    senderEmail: string;
    senderName?: string | null;
    recipientEmail?: string | null;
    providerMessageId?: string | null;
    inReplyTo?: string | null;
    rawPayloadJson?: string | null;
  },
): Promise<void> {
  await ensureInquiryMailboxSchema(db);

  await db.prepare(`
    INSERT INTO inquiry_messages (
      id, inquiry_id, direction, channel, subject, body_text, body_html,
      sender_email, sender_name, recipient_email, provider_message_id,
      in_reply_to, raw_payload_json
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    crypto.randomUUID(),
    input.inquiryId,
    input.direction,
    input.channel,
    input.subject || null,
    input.bodyText,
    input.bodyHtml || null,
    input.senderEmail,
    input.senderName || null,
    input.recipientEmail || null,
    input.providerMessageId || null,
    input.inReplyTo || null,
    input.rawPayloadJson || null,
  ).run();
}

export async function listInquiryMessages(db: D1Database, inquiry: InquiryRecord): Promise<InquiryMessageRecord[]> {
  await ensureInquiryMailboxSchema(db);
  const result = await db.prepare(`
    SELECT *
    FROM inquiry_messages
    WHERE inquiry_id = ?
    ORDER BY created_at ASC
  `).bind(inquiry.id).all<InquiryMessageRecord>();

  const messages = result.results ?? [];
  if (messages.length > 0) return messages;

  return [{
    id: `fallback-${inquiry.id}`,
    inquiry_id: inquiry.id,
    direction: 'inbound',
    channel: 'form',
    subject: inquiry.product ? `Product inquiry: ${inquiry.product}` : 'Website inquiry',
    body_text: inquiry.message,
    body_html: null,
    sender_email: inquiry.email,
    sender_name: inquiry.name,
    recipient_email: null,
    provider_message_id: null,
    in_reply_to: null,
    raw_payload_json: null,
    created_at: inquiry.created_at,
  }];
}

export async function findInquiryById(db: D1Database, inquiryId: string): Promise<InquiryRecord | null> {
  const inquiry = await db.prepare(`
    SELECT *
    FROM inquiries
    WHERE id = ?
  `).bind(inquiryId).first<InquiryRecord>();

  return inquiry ?? null;
}

export async function findLatestInquiryByEmail(db: D1Database, email: string): Promise<InquiryRecord | null> {
  const inquiry = await db.prepare(`
    SELECT *
    FROM inquiries
    WHERE LOWER(email) = LOWER(?)
    ORDER BY created_at DESC
    LIMIT 1
  `).bind(email).first<InquiryRecord>();

  return inquiry ?? null;
}

export async function findLatestInboundMessage(db: D1Database, inquiryId: string): Promise<InquiryMessageRecord | null> {
  await ensureInquiryMailboxSchema(db);
  const message = await db.prepare(`
    SELECT *
    FROM inquiry_messages
    WHERE inquiry_id = ? AND direction = 'inbound'
    ORDER BY created_at DESC
    LIMIT 1
  `).bind(inquiryId).first<InquiryMessageRecord>();

  return message ?? null;
}

export async function upsertInquiryFromInboundEmail(db: D1Database, normalized: NormalizedInboundEmail): Promise<InquiryRecord> {
  let inquiry = normalized.inquiryId
    ? await findInquiryById(db, normalized.inquiryId)
    : null;

  if (!inquiry && normalized.senderEmail) {
    inquiry = await findLatestInquiryByEmail(db, normalized.senderEmail);
  }

  if (inquiry) {
    return inquiry;
  }

  const id = crypto.randomUUID();
  const body = normalized.bodyText || normalized.subject || 'Inbound email received.';
  const name = normalized.senderName || normalized.senderEmail || 'Email sender';

  await db.prepare(`
    INSERT INTO inquiries (id, name, email, phone, company, product, message, source, locale)
    VALUES (?, ?, ?, NULL, NULL, ?, ?, 'contact', 'en')
  `).bind(
    id,
    name,
    normalized.senderEmail,
    normalized.subject || null,
    body,
  ).run();

  const created = await findInquiryById(db, id);
  if (!created) {
    throw new Error('Failed to create inquiry from inbound email.');
  }

  return created;
}
