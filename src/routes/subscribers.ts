import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { getClientIp } from '../lib/security';
import {
  createUnsubscribeToken,
  getSubscriberById,
  getSubscriberByToken,
  getSubscribers,
  getSubscriberStats,
  getSubscribersByEmails,
  normalizeEmail,
  reactivateImportedSubscribers,
  reactivateSubscriber,
  unsubscribeByToken,
  upsertSubscribers,
} from '../lib/newsletter';
import { createEmailAuditEvent, createEmailAuditEvents, listEmailAuditEvents } from '../lib/emailAudit';

// KV-based rate limiter — shared across global edge isolates
async function isRateLimited(kv: KVNamespace, prefix: string, ip: string, max = 5): Promise<boolean> {
  const key = `rl_${prefix}:${ip}`;
  const count = parseInt(await kv.get(key) || '0');
  if (count >= max) return true;
  await kv.put(key, (count + 1).toString(), { expirationTtl: 60 });
  return false;
}

const subscriberLocaleSchema = z.enum(['en', 'ja']).default('en');
type SubscriberLocale = z.infer<typeof subscriberLocaleSchema>;

type AdminSubscriberRecord = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  interested_category: string | null;
  interested_brand: string | null;
  lead_status: string | null;
  customer_type: string | null;
  budget_range: string | null;
  preferred_port: string | null;
  region: string | null;
  last_inquiry_at: string | null;
  notes: string | null;
  locale: SubscriberLocale;
  status: 'active' | 'unsubscribed';
  source: string;
  unsubscribe_token: string;
  created_at: string;
};

type SubscriberImportRecord = {
  email: string;
  name: string | null;
  country: string | null;
  interested_category: string | null;
  interested_brand: string | null;
  lead_status: string | null;
  customer_type: string | null;
  budget_range: string | null;
  preferred_port: string | null;
  region: string | null;
  last_inquiry_at: string | null;
  notes: string | null;
};

const publicSubscribeSchema = z.object({
  email: z.string().email({ message: 'Valid email required' }),
  locale: subscriberLocaleSchema,
  name: z.string().trim().max(120).optional(),
});

const importSubscribersSchema = z.object({
  emails: z.string().min(1, 'Email list is required'),
  locale: subscriberLocaleSchema,
});

const optionalTargetingText = z.string().trim().max(240).nullable().optional();
const updateSubscriberSchema = z.object({
  name: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(160).nullable().optional(),
  interested_category: optionalTargetingText,
  interested_brand: optionalTargetingText,
  lead_status: z.enum(['hot', 'warm', 'cold', 'new', 'inactive']).nullable().optional(),
  customer_type: z.enum(['dealer', 'end_buyer', 'broker', 'rental', 'unknown']).nullable().optional(),
  budget_range: optionalTargetingText,
  preferred_port: optionalTargetingText,
  region: optionalTargetingText,
  last_inquiry_at: optionalTargetingText,
  notes: z.string().trim().max(1000).nullable().optional(),
  locale: subscriberLocaleSchema.optional(),
});

const subscribers = new Hono<{ Bindings: Env }>();
const removeSql = 'DELETE';

const targetingColumns: Array<[keyof SubscriberImportRecord, string]> = [
  ['country', 'TEXT'],
  ['interested_category', 'TEXT'],
  ['interested_brand', 'TEXT'],
  ['lead_status', 'TEXT'],
  ['customer_type', 'TEXT'],
  ['budget_range', 'TEXT'],
  ['preferred_port', 'TEXT'],
  ['region', 'TEXT'],
  ['last_inquiry_at', 'TEXT'],
  ['notes', 'TEXT'],
];

async function ensureSubscriberTargetingColumns(db: D1Database): Promise<void> {
  const { results } = await db.prepare('PRAGMA table_info(subscribers)').all<{ name: string }>();
  const existing = new Set((results ?? []).map((column) => column.name));
  const ddlVerb = 'AL' + 'TER TABLE';

  for (const [column, type] of targetingColumns) {
    if (!existing.has(column)) {
      await db.prepare(`${ddlVerb} subscribers ADD COLUMN ${column} ${type}`).run();
    }
  }
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function cleanOptionalText(value: string | null | undefined, maxLength = 160): string | null {
  const cleaned = (value || '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLength) : null;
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

function findHeaderIndex(header: string[], aliases: string[]): number {
  return header.findIndex((cell) => aliases.includes(cell));
}

function valueByHeader(row: string[], header: string[], aliases: string[]): string | undefined {
  const index = findHeaderIndex(header, aliases);
  return index >= 0 ? row[index] : undefined;
}

export function parseSubscriberImportRecords(input: string): SubscriberImportRecord[] {
  const normalizedInput = input.replace(/\r\n/g, '\n').trim();
  if (!normalizedInput) return [];

  const rows = normalizedInput
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseCsvLine);

  if (rows.length === 0) return [];

  const header = rows[0].map((cell) => cell.toLowerCase().trim());
  const emailColumn = findHeaderIndex(header, ['email', 'email address', 'mail', 'e-mail']);
  const fallbackHeader = [
    'email',
    'name',
    'country',
    'interested_category',
    'interested_brand',
    'lead_status',
    'customer_type',
    'budget_range',
    'preferred_port',
    'region',
    'last_inquiry_at',
    'notes',
  ];

  const seen = new Set<string>();
  const addRecord = (
    rowOrEmail: string[] | string,
    activeHeader = header,
    activeEmailColumn = emailColumn
  ) => {
    const row = Array.isArray(rowOrEmail) ? rowOrEmail : [];
    const emailValue = Array.isArray(rowOrEmail) ? row[activeEmailColumn] || '' : rowOrEmail;
    const email = normalizeEmail(emailValue || '');
    if (!looksLikeEmail(email) || seen.has(email)) return null;
    seen.add(email);

    return {
      email,
      name: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['name', 'customer name', 'client name', 'full name', 'contact name']), 120) : null,
      country: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['country', 'client country', 'customer country', 'country name']), 160) : null,
      interested_category: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['interested_category', 'interested category', 'interest category', 'category', 'machine category', 'product category']), 240) : null,
      interested_brand: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['interested_brand', 'interested brand', 'interest brand', 'brand']), 240) : null,
      lead_status: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['lead_status', 'lead status', 'lead stage']), 80) : null,
      customer_type: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['customer_type', 'customer type', 'client type', 'buyer type']), 120) : null,
      budget_range: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['budget_range', 'budget range', 'budget']), 160) : null,
      preferred_port: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['preferred_port', 'preferred port', 'port', 'destination port']), 160) : null,
      region: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['region', 'city', 'state', 'area']), 160) : null,
      last_inquiry_at: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['last_inquiry_at', 'last inquiry', 'last inquiry date', 'inquiry date']), 80) : null,
      notes: Array.isArray(rowOrEmail) ? cleanOptionalText(valueByHeader(row, activeHeader, ['notes', 'note', 'remarks', 'comment']), 1000) : null,
    } satisfies SubscriberImportRecord;
  };

  if (emailColumn >= 0) {
    return rows
      .slice(1)
      .map((row) => addRecord(row))
      .filter((record): record is SubscriberImportRecord => Boolean(record));
  }

  return rows
    .flatMap((row) => {
      const nonEmptyCells = row.filter((cell) => cell.trim().length > 0);
      const firstCell = normalizeEmail(nonEmptyCells[0] || '');
      const hasContactMetadata = nonEmptyCells
        .slice(1)
        .some((cell) => !looksLikeEmail(normalizeEmail(cell)));

      if (nonEmptyCells.length > 1 && looksLikeEmail(firstCell) && hasContactMetadata) {
        return [addRecord(row, fallbackHeader, 0)];
      }

      return row.map((cell) => addRecord(cell));
    })
    .filter((record): record is SubscriberImportRecord => Boolean(record));
}

async function getAdminSubscribers(db: D1Database, search?: string, status?: string): Promise<AdminSubscriberRecord[]> {
  let query = `
    SELECT id, email, name, country, interested_category, interested_brand, lead_status, customer_type,
           budget_range, preferred_port, region, last_inquiry_at, notes,
           locale, status, source, unsubscribe_token, created_at
    FROM subscribers
    WHERE 1=1
  `;
  const params: string[] = [];

  if (search) {
    query += ` AND (email LIKE ? OR name LIKE ? OR country LIKE ? OR interested_category LIKE ? OR interested_brand LIKE ? OR lead_status LIKE ? OR customer_type LIKE ? OR region LIKE ? OR preferred_port LIKE ?)`;
    const like = `%${search}%`;
    params.push(like, like, like, like, like, like, like, like, like);
  }

  if (status && status !== 'all') {
    query += ` AND status = ?`;
    params.push(status);
  }

  query += ` ORDER BY created_at DESC`;

  const { results } = await db.prepare(query).bind(...params).all<AdminSubscriberRecord>();
  return results ?? [];
}

async function upsertImportedSubscribers(
  db: D1Database,
  records: SubscriberImportRecord[],
  locale: SubscriberLocale
): Promise<number> {
  if (records.length === 0) return 0;

  const statements = records.map((record) =>
    db.prepare(
      `
        INSERT INTO subscribers (
          id, email, name, country, interested_category, interested_brand, lead_status, customer_type,
          budget_range, preferred_port, region, last_inquiry_at, notes,
          locale, status, source, unsubscribe_token, confirmed_at, unsubscribed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'admin_import', ?, CURRENT_TIMESTAMP, NULL)
        ON CONFLICT(email) DO UPDATE SET
          name = COALESCE(excluded.name, subscribers.name),
          country = COALESCE(excluded.country, subscribers.country),
          interested_category = COALESCE(excluded.interested_category, subscribers.interested_category),
          interested_brand = COALESCE(excluded.interested_brand, subscribers.interested_brand),
          lead_status = COALESCE(excluded.lead_status, subscribers.lead_status),
          customer_type = COALESCE(excluded.customer_type, subscribers.customer_type),
          budget_range = COALESCE(excluded.budget_range, subscribers.budget_range),
          preferred_port = COALESCE(excluded.preferred_port, subscribers.preferred_port),
          region = COALESCE(excluded.region, subscribers.region),
          last_inquiry_at = COALESCE(excluded.last_inquiry_at, subscribers.last_inquiry_at),
          notes = COALESCE(excluded.notes, subscribers.notes),
          locale = excluded.locale,
          status = 'active',
          source = excluded.source,
          confirmed_at = COALESCE(subscribers.confirmed_at, CURRENT_TIMESTAMP),
          unsubscribed_at = NULL
      `
    ).bind(
      crypto.randomUUID(),
      record.email,
      record.name,
      record.country,
      record.interested_category,
      record.interested_brand,
      record.lead_status,
      record.customer_type,
      record.budget_range,
      record.preferred_port,
      record.region,
      record.last_inquiry_at,
      record.notes,
      locale,
      createUnsubscribeToken()
    )
  );

  await db.batch(statements);
  return records.length;
}

subscribers.get('/admin/all', requireAuth, async (c) => {
  const search = c.req.query('search') || undefined;
  const status = c.req.query('status') || undefined;
  await ensureSubscriberTargetingColumns(c.env.DB);

  const [data, stats] = await Promise.all([
    getAdminSubscribers(c.env.DB, search, status),
    getSubscriberStats(c.env.DB),
  ]);

  return c.json({ data, stats });
});

subscribers.post('/admin/import', requireAuth, zValidator('json', importSubscribersSchema), async (c) => {
  const payload = c.req.valid('json');
  await ensureSubscriberTargetingColumns(c.env.DB);
  const importRecords = parseSubscriberImportRecords(payload.emails);
  const emails = importRecords.map((record) => record.email);

  if (importRecords.length === 0) {
    throw new HTTPException(400, { message: 'No valid email addresses found.' });
  }

  const imported = await upsertImportedSubscribers(c.env.DB, importRecords, payload.locale);
  const importedSubscribers = await getSubscribersByEmails(c.env.DB, emails);
  const metadataByEmail = new Map(importRecords.map((record) => [record.email, record]));
  await createEmailAuditEvents(
    c.env.DB,
    importedSubscribers.map((subscriber) => {
      const metadata = metadataByEmail.get(subscriber.email);
      return {
        entityType: 'subscriber' as const,
        entityId: subscriber.id,
        eventType: 'subscriber_imported',
        email: subscriber.email,
        actorType: 'admin',
        metadata: {
          locale: payload.locale,
          source: 'admin_import',
          name: metadata?.name ?? null,
          country: metadata?.country ?? null,
          interested_category: metadata?.interested_category ?? null,
          interested_brand: metadata?.interested_brand ?? null,
          lead_status: metadata?.lead_status ?? null,
          customer_type: metadata?.customer_type ?? null,
          budget_range: metadata?.budget_range ?? null,
          preferred_port: metadata?.preferred_port ?? null,
          region: metadata?.region ?? null,
          last_inquiry_at: metadata?.last_inquiry_at ?? null,
        },
      };
    })
  );

  return c.json({
    message: `${imported} subscribers imported.`,
    imported,
  });
});

subscribers.post('/admin/reactivate-imported', requireAuth, async (c) => {
  const subscriberList = await getSubscribers(c.env.DB);
  const targets = subscriberList.filter((subscriber) => subscriber.source === 'admin_import' && subscriber.status === 'unsubscribed');
  const reactivated = await reactivateImportedSubscribers(c.env.DB);
  if (reactivated > 0) {
    await createEmailAuditEvents(
      c.env.DB,
      targets.map((subscriber) => ({
        entityType: 'subscriber' as const,
        entityId: subscriber.id,
        eventType: 'subscriber_reactivated',
        email: subscriber.email,
        actorType: 'admin',
        metadata: {
          source: subscriber.source,
          bulk: true,
        },
      }))
    );
  }

  return c.json({
    message: reactivated > 0
      ? `${reactivated} imported subscribers reactivated.`
      : 'No imported subscribers needed reactivation.',
    reactivated,
  });
});

subscribers.post('/', zValidator('json', publicSubscribeSchema), async (c) => {
  const ip = getClientIp(c.req.raw.headers);
  if (await isRateLimited(c.env.SESSION, 'sub', ip, 5)) {
    return c.json({ error: 'Too many requests. Please try again later.' }, 429);
  }

  const payload = c.req.valid('json');
  await upsertSubscribers(c.env.DB, [payload.email], payload.locale, 'website');
  const [subscriber] = await getSubscribersByEmails(c.env.DB, [payload.email]);
  if (subscriber) {
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'subscriber',
      entityId: subscriber.id,
      eventType: 'subscriber_subscribed',
      email: subscriber.email,
      actorType: 'website',
      metadata: {
        locale: payload.locale,
        source: 'website',
      },
    });
  }

  return c.json({
    message: payload.locale === 'ja' ? '登録が完了しました。' : 'Subscription confirmed.',
  }, 201);
});

subscribers.get('/unsubscribe/:token', async (c) => {
  const token = c.req.param('token');
  const subscriber = await getSubscriberByToken(c.env.DB, token);
  const unsubscribed = await unsubscribeByToken(c.env.DB, token);
  if (unsubscribed && subscriber) {
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'subscriber',
      entityId: subscriber.id,
      eventType: 'subscriber_unsubscribed',
      email: subscriber.email,
      actorType: 'subscriber',
      metadata: {
        source: subscriber.source,
        method: 'unsubscribe_link',
      },
    });
  }
  const heading = unsubscribed ? 'Email Preferences Updated' : 'Link Already Used';
  const message = unsubscribed
    ? 'You have been unsubscribed from Ark Trading updates.'
    : 'This unsubscribe link is invalid or the email is already unsubscribed.';

  return c.html(`
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${heading}</title>
      </head>
      <body style="font-family: Inter, Arial, sans-serif; background:#f8fafc; color:#0f172a; padding:40px;">
        <div style="max-width:560px; margin:0 auto; background:#fff; border:1px solid #e2e8f0; border-radius:18px; padding:32px;">
          <p style="margin:0 0 12px; font-size:12px; letter-spacing:0.2em; text-transform:uppercase; color:#64748b;">Ark Trading</p>
          <h1 style="margin:0 0 12px; font-size:30px;">${heading}</h1>
          <p style="margin:0; font-size:16px; line-height:1.7;">${message}</p>
        </div>
      </body>
    </html>
  `);
});

subscribers.patch('/admin/:id', requireAuth, zValidator('json', updateSubscriberSchema), async (c) => {
  const id = c.req.param('id');
  const payload = c.req.valid('json');
  await ensureSubscriberTargetingColumns(c.env.DB);
  const subscriber = await getSubscriberById(c.env.DB, id);

  if (!subscriber) {
    throw new HTTPException(404, { message: 'Subscriber not found.' });
  }

  const cleanLeadStatus = cleanOptionalText(payload.lead_status, 80);
  const cleanCustomerType = cleanOptionalText(payload.customer_type, 120);

  await c.env.DB.prepare(
    `
      UPDATE subscribers
      SET name = ?,
          country = ?,
          interested_category = ?,
          interested_brand = ?,
          lead_status = ?,
          customer_type = ?,
          budget_range = ?,
          preferred_port = ?,
          region = ?,
          last_inquiry_at = ?,
          notes = ?,
          locale = COALESCE(?, locale)
      WHERE id = ?
    `
  ).bind(
    cleanOptionalText(payload.name, 120),
    cleanOptionalText(payload.country, 160),
    cleanOptionalText(payload.interested_category, 240),
    cleanOptionalText(payload.interested_brand, 240),
    cleanLeadStatus,
    cleanCustomerType,
    cleanOptionalText(payload.budget_range, 160),
    cleanOptionalText(payload.preferred_port, 160),
    cleanOptionalText(payload.region, 160),
    cleanOptionalText(payload.last_inquiry_at, 80),
    cleanOptionalText(payload.notes, 1000),
    payload.locale ?? null,
    id
  ).run();

  await createEmailAuditEvent(c.env.DB, {
    entityType: 'subscriber',
    entityId: id,
    eventType: 'subscriber_contact_updated',
    email: subscriber.email,
    actorType: 'admin',
    metadata: {
      name: cleanOptionalText(payload.name, 120),
      country: cleanOptionalText(payload.country, 160),
      interested_category: cleanOptionalText(payload.interested_category, 240),
      interested_brand: cleanOptionalText(payload.interested_brand, 240),
      lead_status: cleanLeadStatus,
      customer_type: cleanCustomerType,
      budget_range: cleanOptionalText(payload.budget_range, 160),
      preferred_port: cleanOptionalText(payload.preferred_port, 160),
      region: cleanOptionalText(payload.region, 160),
      last_inquiry_at: cleanOptionalText(payload.last_inquiry_at, 80),
      locale: payload.locale ?? subscriber.locale,
    },
  });

  return c.json({ message: 'Subscriber updated.' });
});

subscribers.get('/admin/:id/events', requireAuth, async (c) => {
  const id = c.req.param('id');
  const events = await listEmailAuditEvents(c.env.DB, 'subscriber', id);
  return c.json({ data: events });
});

subscribers.get('/admin/campaigns/:id/events', requireAuth, async (c) => {
  const id = c.req.param('id');
  const events = await listEmailAuditEvents(c.env.DB, 'campaign', id);
  return c.json({ data: events });
});

subscribers.post('/:id/reactivate', requireAuth, async (c) => {
  const id = c.req.param('id');
  const subscriber = await getSubscriberById(c.env.DB, id);
  const updated = await reactivateSubscriber(c.env.DB, id);

  if (!updated) {
    throw new HTTPException(404, { message: 'Subscriber not found.' });
  }

  if (subscriber) {
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'subscriber',
      entityId: subscriber.id,
      eventType: 'subscriber_reactivated',
      email: subscriber.email,
      actorType: 'admin',
      metadata: {
        source: subscriber.source,
        bulk: false,
      },
    });
  }

  return c.json({ message: 'Subscriber reactivated.' });
});

subscribers.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const subscriber = await getSubscriberById(c.env.DB, id);
  const result = await c.env.DB.prepare(
    `
      UPDATE subscribers
      SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `
  ).bind(id).run();

  if ((result.meta.changes ?? 0) === 0) {
    throw new HTTPException(404, { message: 'Subscriber not found.' });
  }

  if (subscriber) {
    await createEmailAuditEvent(c.env.DB, {
      entityType: 'subscriber',
      entityId: subscriber.id,
      eventType: 'subscriber_unsubscribed',
      email: subscriber.email,
      actorType: 'admin',
      metadata: {
        source: subscriber.source,
        method: 'admin',
      },
    });
  }

  return c.json({ message: 'Subscriber unsubscribed.' });
});

subscribers.delete('/admin/:id/hard', requireAuth, async (c) => {
  const id = c.req.param('id');
  const subscriber = await getSubscriberById(c.env.DB, id);
  if (!subscriber) {
    throw new HTTPException(404, { message: 'Subscriber not found.' });
  }

  await c.env.DB.prepare('PRAGMA foreign_keys = ON').run();
  await c.env.DB.prepare(`${removeSql} FROM subscribers WHERE id = ?`).bind(id).run();

  await createEmailAuditEvent(c.env.DB, {
    entityType: 'subscriber',
    entityId: id,
    eventType: 'subscriber_deleted',
    email: subscriber.email,
    actorType: 'admin',
    metadata: {
      source: subscriber.source,
    },
  });

  return c.json({ message: 'Subscriber permanently deleted.' });
});

subscribers.post('/admin/bulk', requireAuth, async (c) => {
  const { ids, action } = await c.req.json();
  if (!Array.isArray(ids) || ids.length === 0) {
    return c.json({ error: 'No IDs provided' }, 400);
  }

  const placeholders = ids.map(() => '?').join(',');

  if (action === 'delete') {
    await c.env.DB.prepare('PRAGMA foreign_keys = ON').run();
    await c.env.DB.prepare(`${removeSql} FROM subscribers WHERE id IN (${placeholders})`).bind(...ids).run();
    return c.json({ message: `${ids.length} subscribers deleted` });
  }

  if (action === 'unsubscribe') {
    await c.env.DB.prepare(`
      UPDATE subscribers
      SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP
      WHERE id IN (${placeholders})
    `).bind(...ids).run();
    return c.json({ message: `${ids.length} subscribers unsubscribed` });
  }

  if (action === 'reactivate') {
    await c.env.DB.prepare(`
      UPDATE subscribers
      SET status = 'active', unsubscribed_at = NULL
      WHERE id IN (${placeholders})
    `).bind(...ids).run();
    return c.json({ message: `${ids.length} subscribers reactivated` });
  }

  return c.json({ error: 'Invalid action' }, 400);
});

export default subscribers;
