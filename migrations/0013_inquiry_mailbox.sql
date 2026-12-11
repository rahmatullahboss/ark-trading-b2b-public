-- Migration number: 0013   2026-04-16T00:00:00.000Z

CREATE TABLE IF NOT EXISTS inquiry_messages (
  id TEXT PRIMARY KEY,
  inquiry_id TEXT NOT NULL,
  direction TEXT NOT NULL, -- inbound | outbound
  channel TEXT NOT NULL,   -- form | email | reply
  subject TEXT,
  body_text TEXT NOT NULL,
  body_html TEXT,
  sender_email TEXT NOT NULL,
  sender_name TEXT,
  recipient_email TEXT,
  provider_message_id TEXT,
  in_reply_to TEXT,
  raw_payload_json TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_inquiry_messages_inquiry_id_created_at
  ON inquiry_messages(inquiry_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiry_messages_sender_email_created_at
  ON inquiry_messages(sender_email, created_at DESC);
