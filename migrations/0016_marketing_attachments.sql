-- Migration number: 0016   2026-06-09T01:00:00.000Z
-- Marketing email attachments: track count and per-email attachments

PRAGMA foreign_keys = ON;

-- Number of attachments the email was sent with (display in detail view)
ALTER TABLE manual_emails ADD COLUMN attachment_count INTEGER DEFAULT 0;

-- Persisted attachments (filename, content-type, base64) so we can re-attach
-- on retry. 7MB content cap is enforced at the API layer.
CREATE TABLE IF NOT EXISTS manual_email_attachments (
    id TEXT PRIMARY KEY,
    email_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    content_type TEXT NOT NULL,
    content_base64 TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (email_id) REFERENCES manual_emails(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_manual_email_attachments_email_id
    ON manual_email_attachments(email_id, sort_order);
