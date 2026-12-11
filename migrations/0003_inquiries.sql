-- Migration 0003: Inquiries table (replaces Formspree)
CREATE TABLE IF NOT EXISTS inquiries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    company TEXT,
    product TEXT,
    message TEXT NOT NULL,
    source TEXT DEFAULT 'contact', -- 'contact' or 'product'
    locale TEXT DEFAULT 'ja',
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_read ON inquiries(is_read);
