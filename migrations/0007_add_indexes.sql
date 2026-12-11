-- Migration number: 0007
-- Add missing indexes for performance and add RESEND_API_KEY env var reminder

-- Index on products.status — used in ORDER BY via getStockOrderBy() on every listing
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

-- Index on products.yard_id — used in LEFT JOIN with yards table on every product query
CREATE INDEX IF NOT EXISTS idx_products_yard_id ON products(yard_id);

-- Index on products.ref_number for lookup
CREATE INDEX IF NOT EXISTS idx_products_ref_number ON products(ref_number);
