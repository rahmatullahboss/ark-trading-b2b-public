-- Migration number: 0004 	 2026-04-04T00:00:00.000Z

ALTER TABLE products ADD COLUMN status TEXT DEFAULT 'in_stock';
