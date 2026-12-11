-- Migration to add unique visitors tracking
ALTER TABLE site_analytics ADD COLUMN visitors INTEGER NOT NULL DEFAULT 0;
