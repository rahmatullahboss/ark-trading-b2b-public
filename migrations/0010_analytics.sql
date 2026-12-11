-- Migration for Site Analytics Tracker
CREATE TABLE IF NOT EXISTS site_analytics (
    id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    country TEXT NOT NULL,
    views INTEGER NOT NULL DEFAULT 1,
    UNIQUE(date, country)
);

CREATE INDEX idx_site_analytics_date ON site_analytics(date);
