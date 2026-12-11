-- Migration 0009: Email audit trail for subscriber and campaign lifecycle events

CREATE TABLE IF NOT EXISTS email_events (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    email TEXT,
    campaign_id TEXT,
    actor_type TEXT,
    actor_id TEXT,
    metadata_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_email_events_entity ON email_events(entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_events_campaign ON email_events(campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_events_email ON email_events(email, created_at DESC);
