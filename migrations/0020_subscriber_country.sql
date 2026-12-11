-- Migration number: 0020   2026-06-18T00:00:00.000Z
-- Adds subscriber country metadata so admin-imported contacts can be identified
-- and sorted by client country in the CMS Subscribers screen.

ALTER TABLE subscribers ADD COLUMN country TEXT;

CREATE INDEX IF NOT EXISTS idx_subscribers_country
    ON subscribers(country);
