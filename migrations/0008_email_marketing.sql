-- Migration 0008: Manual email marketing system
-- Separate from existing newsletter auto-campaigns (email_campaigns table)

CREATE TABLE IF NOT EXISTS manual_emails (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    recipient_type TEXT NOT NULL DEFAULT 'custom',
    recipient_group_id TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    total_recipients INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    sent_at DATETIME
);

CREATE TABLE IF NOT EXISTS manual_email_recipients (
    id TEXT PRIMARY KEY,
    email_id TEXT NOT NULL,
    email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    provider_message_id TEXT,
    error TEXT,
    sent_at DATETIME,
    FOREIGN KEY (email_id) REFERENCES manual_emails(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS email_group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    email TEXT NOT NULL,
    name TEXT,
    UNIQUE(group_id, email),
    FOREIGN KEY (group_id) REFERENCES email_groups(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_manual_emails_status ON manual_emails(status);
CREATE INDEX IF NOT EXISTS idx_manual_emails_created ON manual_emails(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_email_recipients_email_id ON manual_email_recipients(email_id);
CREATE INDEX IF NOT EXISTS idx_email_group_members_group_id ON email_group_members(group_id);
