-- Migration number: 0012   2026-04-16T00:00:00.000Z

CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'global',
  locale TEXT NOT NULL DEFAULT '*',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(scope, locale, key)
);

CREATE INDEX IF NOT EXISTS idx_site_settings_scope_locale
  ON site_settings(scope, locale);
