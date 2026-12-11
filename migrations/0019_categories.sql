-- Migration number: 0019   2026-06-15T00:00:00.000Z
-- Categories table — managed from the admin panel.
-- The slug is the stable identifier used by products.category, so renaming
-- a category updates the visible label only, never the underlying slug.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    label_en TEXT NOT NULL,
    label_ja TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
    ON categories(is_active, sort_order ASC, label_en ASC);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
