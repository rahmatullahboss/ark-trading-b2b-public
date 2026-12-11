import { CONTACT_EMAIL, SITE_DOMAIN } from './config';
import { createEmailAuditEvent } from './emailAudit';

export type SubscriberLocale = 'en' | 'ja';
export type CampaignResourceType = 'product' | 'blog';

export type NewsletterQueueMessage =
  | {
      kind: 'dispatch-campaign';
      campaignId: string;
      recipientType?: 'all' | 'group' | 'emails';
      recipientGroupId?: string;
      recipientEmails?: string[];
    }
  | {
      kind: 'dispatch-manual-email';
      emailId: string;
    };

export type SubscriberRecord = {
  id: string;
  email: string;
  name: string | null;
  locale: SubscriberLocale;
  status: 'active' | 'unsubscribed';
  source: string;
  unsubscribe_token: string;
  created_at: string;
};

type SubscriberLookup = {
  id: string;
  email: string;
  locale: SubscriberLocale;
  status: 'active' | 'unsubscribed';
  source: string;
  unsubscribe_token: string;
};

export type EmailCampaignRecord = {
  id: string;
  resource_type: CampaignResourceType;
  resource_id: string;
  subject_en: string;
  subject_ja: string;
  status: 'queued' | 'processing' | 'sent' | 'partial' | 'failed';
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  sent_at: string | null;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function parseEmailList(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(/[\n,;\t ]+/)
        .map(normalizeEmail)
        .filter(Boolean)
    )
  );
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

export function parseSubscriberImportList(input: string): string[] {
  const normalizedInput = input.replace(/\r\n/g, '\n').trim();
  if (!normalizedInput) return [];

  const hasCsvStructure = normalizedInput.includes(',') || normalizedInput.includes('\n');
  if (!hasCsvStructure) {
    return parseEmailList(normalizedInput);
  }

  const rows = normalizedInput
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseCsvLine);

  if (rows.length === 0) {
    return [];
  }

  const header = rows[0].map((cell) => cell.toLowerCase().trim());
  const emailColumn =
    header.findIndex((cell) => cell === 'email' || cell === 'email address' || cell === 'mail' || cell === 'e-mail');

  if (emailColumn >= 0) {
    return Array.from(
      new Set(
        rows
          .slice(1)
          .map((row) => normalizeEmail(row[emailColumn] || ''))
          .filter(Boolean)
      )
    );
  }

  return Array.from(
    new Set(
      rows
        .flatMap((row) => row)
        .map((cell) => normalizeEmail(cell || ''))
        .filter((cell) => Boolean(cell) && looksLikeEmail(cell))
    )
  );
}

export function createUnsubscribeToken(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

export async function upsertSubscribers(
  db: D1Database,
  emails: string[],
  locale: SubscriberLocale,
  source: string
): Promise<number> {
  const normalized = emails.map(normalizeEmail).filter(Boolean);
  if (normalized.length === 0) return 0;

  const statements = normalized.map((email) =>
    db.prepare(
      `
        INSERT INTO subscribers (
          id, email, locale, status, source, unsubscribe_token, confirmed_at, unsubscribed_at
        ) VALUES (?, ?, ?, 'active', ?, ?, CURRENT_TIMESTAMP, NULL)
        ON CONFLICT(email) DO UPDATE SET
          locale = excluded.locale,
          status = 'active',
          source = excluded.source,
          confirmed_at = COALESCE(subscribers.confirmed_at, CURRENT_TIMESTAMP),
          unsubscribed_at = NULL
      `
    ).bind(crypto.randomUUID(), email, locale, source, createUnsubscribeToken())
  );

  await db.batch(statements);
  return normalized.length;
}

export async function getSubscribersByEmails(
  db: D1Database,
  emails: string[]
): Promise<SubscriberLookup[]> {
  const normalized = Array.from(new Set(emails.map(normalizeEmail).filter(Boolean)));
  if (normalized.length === 0) return [];

  const placeholders = normalized.map(() => '?').join(', ');
  const { results } = await db.prepare(
    `
      SELECT id, email, locale, status, source, unsubscribe_token
      FROM subscribers
      WHERE email IN (${placeholders})
      ORDER BY created_at DESC
    `
  ).bind(...normalized).all<SubscriberLookup>();

  return results ?? [];
}

export async function getSubscriberById(
  db: D1Database,
  id: string
): Promise<SubscriberLookup | null> {
  return await db.prepare(
    `
      SELECT id, email, locale, status, source, unsubscribe_token
      FROM subscribers
      WHERE id = ?
    `
  ).bind(id).first<SubscriberLookup>();
}

export async function getSubscriberByToken(
  db: D1Database,
  token: string
): Promise<SubscriberLookup | null> {
  return await db.prepare(
    `
      SELECT id, email, locale, status, source, unsubscribe_token
      FROM subscribers
      WHERE unsubscribe_token = ?
    `
  ).bind(token).first<SubscriberLookup>();
}

export async function createCampaign(
  db: D1Database,
  input: {
    resourceType: CampaignResourceType;
    resourceId: string;
    subjectEn: string;
    subjectJa: string;
  }
): Promise<string> {
  const id = crypto.randomUUID();
  await db.prepare(
    `
      INSERT INTO email_campaigns (
        id, resource_type, resource_id, subject_en, subject_ja, status
      ) VALUES (?, ?, ?, ?, ?, 'queued')
    `
  ).bind(id, input.resourceType, input.resourceId, input.subjectEn, input.subjectJa).run();

  await createEmailAuditEvent(db, {
    entityType: 'campaign',
    entityId: id,
    eventType: 'campaign_created',
    campaignId: id,
    actorType: 'system',
    metadata: {
      resource_type: input.resourceType,
      resource_id: input.resourceId,
      subject_en: input.subjectEn,
      subject_ja: input.subjectJa,
    },
  });

  return id;
}

export async function enqueueCampaign(
  queue: Queue<NewsletterQueueMessage> | undefined,
  campaignId: string,
  options?: { type?: 'all'|'group'|'emails', groupId?: string, emails?: string[] }
): Promise<void> {
  if (!queue) {
    throw new Error('NEWSLETTER_QUEUE binding is not configured.');
  }

  await queue.send({
    kind: 'dispatch-campaign',
    campaignId,
    recipientType: options?.type,
    recipientGroupId: options?.groupId,
    recipientEmails: options?.emails,
  });
}

export async function enqueueManualEmail(
  queue: Queue<NewsletterQueueMessage> | undefined,
  emailId: string,
): Promise<void> {
  if (!queue) {
    throw new Error('NEWSLETTER_QUEUE binding is not configured.');
  }

  await queue.send({
    kind: 'dispatch-manual-email',
    emailId,
  });
}

export async function getSubscribers(db: D1Database, search?: string, status?: string): Promise<SubscriberRecord[]> {
  let query = `
    SELECT id, email, name, locale, status, source, unsubscribe_token, created_at
    FROM subscribers
    WHERE 1=1
  `;
  const params: any[] = [];

  if (search) {
    query += ` AND (email LIKE ? OR name LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }
  if (status) {
    query += ` AND status = ?`;
    params.push(status);
  }

  query += ` ORDER BY created_at DESC`;

  const { results } = await db.prepare(query).bind(...params).all<SubscriberRecord>();

  return results ?? [];
}

export async function reactivateSubscriber(db: D1Database, id: string): Promise<boolean> {
  const result = await db.prepare(
    `
      UPDATE subscribers
      SET status = 'active',
          unsubscribed_at = NULL,
          confirmed_at = COALESCE(confirmed_at, CURRENT_TIMESTAMP)
      WHERE id = ?
    `
  ).bind(id).run();

  return (result.meta.changes ?? 0) > 0;
}

export async function reactivateImportedSubscribers(db: D1Database): Promise<number> {
  const result = await db.prepare(
    `
      UPDATE subscribers
      SET status = 'active',
          unsubscribed_at = NULL,
          confirmed_at = COALESCE(confirmed_at, CURRENT_TIMESTAMP)
      WHERE source = 'admin_import' AND status = 'unsubscribed'
    `
  ).run();

  return result.meta.changes ?? 0;
}

export async function getSubscriberStats(db: D1Database) {
  const [totals, activeByLocale, recentCampaigns] = await Promise.all([
    db.prepare(
      `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
          SUM(CASE WHEN status = 'unsubscribed' THEN 1 ELSE 0 END) AS unsubscribed
        FROM subscribers
      `
    ).first<{ total: number; active: number; unsubscribed: number }>(),
    db.prepare(
      `
        SELECT locale, COUNT(*) AS total
        FROM subscribers
        WHERE status = 'active'
        GROUP BY locale
      `
    ).all<{ locale: string; total: number }>(),
    db.prepare(
      `
        SELECT id, resource_type, resource_id, subject_en, subject_ja, status, total_recipients, sent_count, failed_count, created_at, sent_at
        FROM email_campaigns
        ORDER BY created_at DESC
        LIMIT 10
      `
    ).all<EmailCampaignRecord>(),
  ]);

  return {
    totals: totals ?? { total: 0, active: 0, unsubscribed: 0 },
    activeByLocale: activeByLocale.results ?? [],
    recentCampaigns: recentCampaigns.results ?? [],
  };
}

export async function unsubscribeByToken(db: D1Database, token: string): Promise<boolean> {
  const result = await db.prepare(
    `
      UPDATE subscribers
      SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP
      WHERE unsubscribe_token = ? AND status != 'unsubscribed'
    `
  ).bind(token).run();

  return (result.meta.changes ?? 0) > 0;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildUnsubscribeUrl(token: string): string {
  return `${SITE_DOMAIN}/api/subscribers/unsubscribe/${token}`;
}

export function buildEmailShell(input: {
  locale: SubscriberLocale;
  heading: string;
  intro: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  unsubscribeToken: string;
  ctaTheme?: 'primary' | 'whatsapp' | 'attention';
  ctaImageUrl?: string;
  ctaImageWidth?: number;
  ctaImageHeight?: number;
}) {
  const unsubscribeText =
    input.locale === 'ja'
      ? '今後の配信停止はこちら'
      : 'Unsubscribe from future emails';
  const ctaStyles = input.ctaTheme === 'whatsapp'
    ? 'display:inline-block; background:#25D366; color:#ffffff; text-decoration:none; padding:15px 24px; border-radius:999px; font-weight:700; box-shadow:0 10px 24px rgba(37,211,102,0.28);'
    : input.ctaTheme === 'attention'
      ? 'display:inline-block; background:#dc2626; color:#ffffff; text-decoration:none; padding:15px 26px; border-radius:999px; font-weight:700; border:2px solid rgba(255,255,255,0.22); box-shadow:0 0 0 7px rgba(220,38,38,0.16), 0 0 0 14px rgba(220,38,38,0.10), 0 0 0 21px rgba(220,38,38,0.06), 0 12px 28px rgba(127,29,29,0.32);'
      : 'display:inline-block; background:#dc2626; color:#ffffff; text-decoration:none; padding:14px 22px; border-radius:999px; font-weight:700;';

  return `
    <div style="font-family: Inter, Arial, sans-serif; background:#eef2f7; padding:18px 10px; color:#0f172a;">
      <div style="max-width:640px; margin:0 auto; background:#ffffff; border:1px solid #dbe3ee; border-radius:22px; overflow:hidden;">
        <div style="background:#0f172a; color:#ffffff; padding:28px 20px; background-image:linear-gradient(135deg, #0f172a 0%, #1e293b 100%);">
          <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.22em; text-transform:uppercase; color:#fecaca;">Ark Trading Update</p>
          <h1 style="margin:0; font-size:28px; line-height:1.25;">${escapeHtml(input.heading)}</h1>
        </div>
        <div style="padding:22px 16px 26px;">
          <p style="margin:0 0 16px; font-size:16px; line-height:1.7;">${escapeHtml(input.intro)}</p>
          ${input.bodyHtml}
          <div style="margin:28px 0 0; text-align:center;">
            ${input.ctaImageUrl
              ? `<a href="${input.ctaUrl}" style="display:inline-block; text-decoration:none;">
                  <img
                    src="${input.ctaImageUrl}"
                    alt="${escapeHtml(input.ctaLabel)}"
                    width="${input.ctaImageWidth || 320}"
                    height="${input.ctaImageHeight || 108}"
                    style="display:block; width:100%; max-width:${input.ctaImageWidth || 320}px; height:auto; margin:0 auto; border:0;"
                  />
                </a>`
              : `<a href="${input.ctaUrl}" style="${ctaStyles}">
                  ${escapeHtml(input.ctaLabel)}
                </a>`
            }
          </div>
        </div>
        <div style="padding:20px 16px; border-top:1px solid #e2e8f0; background:#f8fafc; font-size:13px; line-height:1.7; color:#475569;">
          <p style="margin:0 0 8px;">Ark Trading LLC<br>${escapeHtml(CONTACT_EMAIL)}</p>
          <p style="margin:0;">
            <a href="${buildUnsubscribeUrl(input.unsubscribeToken)}" style="color:#475569;">${escapeHtml(unsubscribeText)}</a>
          </p>
        </div>
      </div>
    </div>
  `;
}
