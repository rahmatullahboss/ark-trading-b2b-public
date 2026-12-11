-- Migration number: 0005 	 2024-04-04T00:00:00.000Z

-- Create yards table
CREATE TABLE IF NOT EXISTS yards (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial basic yard
INSERT OR IGNORE INTO yards (id, name) VALUES ('nagoya', 'Nagoya Yard');

-- Add new columns to products
ALTER TABLE products ADD COLUMN ref_number TEXT;
ALTER TABLE products ADD COLUMN yard_id TEXT;

-- For existing records, set a basic ref_number based on their id and set yard to nagoya
UPDATE products SET ref_number = '(Legacy) ' || substr(id, 1, 8) WHERE ref_number IS NULL;
UPDATE products SET yard_id = 'nagoya' WHERE yard_id IS NULL;
