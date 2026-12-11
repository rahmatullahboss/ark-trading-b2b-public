export type EmailAuditEntityType = 'subscriber' | 'campaign' | 'manual_email';

export type EmailAuditEvent = {
  id: string;
  entity_type: EmailAuditEntityType;
  entity_id: string;
  event_type: string;
  email: string | null;
  campaign_id: string | null;
  actor_type: string | null;
  actor_id: string | null;
  metadata_json: string | null;
  created_at: string;
};

type CreateEmailAuditEventInput = {
  entityType: EmailAuditEntityType;
  entityId: string;
  eventType: string;
  email?: string | null;
  campaignId?: string | null;
  actorType?: string | null;
  actorId?: string | null;
  metadata?: Record<string, unknown> | null;
};

function serializeMetadata(metadata?: Record<string, unknown> | null): string | null {
  if (!metadata) return null;
  const entries = Object.entries(metadata).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return null;
  return JSON.stringify(Object.fromEntries(entries));
}

export async function createEmailAuditEvent(
  db: D1Database,
  input: CreateEmailAuditEventInput
): Promise<void> {
  await db.prepare(
    `
      INSERT INTO email_events (
        id, entity_type, entity_id, event_type, email, campaign_id, actor_type, actor_id, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
  ).bind(
    crypto.randomUUID(),
    input.entityType,
    input.entityId,
    input.eventType,
    input.email ?? null,
    input.campaignId ?? null,
    input.actorType ?? null,
    input.actorId ?? null,
    serializeMetadata(input.metadata),
  ).run();
}

export async function createEmailAuditEvents(
  db: D1Database,
  inputs: CreateEmailAuditEventInput[]
): Promise<void> {
  if (inputs.length === 0) return;

  await db.batch(
    inputs.map((input) =>
      db.prepare(
        `
          INSERT INTO email_events (
            id, entity_type, entity_id, event_type, email, campaign_id, actor_type, actor_id, metadata_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
      ).bind(
        crypto.randomUUID(),
        input.entityType,
        input.entityId,
        input.eventType,
        input.email ?? null,
        input.campaignId ?? null,
        input.actorType ?? null,
        input.actorId ?? null,
        serializeMetadata(input.metadata),
      )
    )
  );
}

function parseAuditEvents(rows: EmailAuditEvent[]): Array<EmailAuditEvent & { metadata: Record<string, unknown> | null }> {
  return rows.map((row) => ({
    ...row,
    metadata: row.metadata_json ? JSON.parse(row.metadata_json) as Record<string, unknown> : null,
  }));
}

export async function listEmailAuditEvents(
  db: D1Database,
  entityType: EmailAuditEntityType,
  entityId: string
): Promise<Array<EmailAuditEvent & { metadata: Record<string, unknown> | null }>> {
  const { results } = await db.prepare(
    `
      SELECT id, entity_type, entity_id, event_type, email, campaign_id, actor_type, actor_id, metadata_json, created_at
      FROM email_events
      WHERE entity_type = ? AND entity_id = ?
      ORDER BY created_at DESC
      LIMIT 200
    `
  ).bind(entityType, entityId).all<EmailAuditEvent>();

  return parseAuditEvents(results ?? []);
}
