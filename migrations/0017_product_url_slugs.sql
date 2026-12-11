-- Migration number: 0017   2026-06-09T02:00:00.000Z
-- Product URL slugs: SEO-friendly /inventory/{brand}-{model}-{category}-{id8}

PRAGMA foreign_keys = ON;

ALTER TABLE products ADD COLUMN url_slug TEXT;

-- Backfill: generate the slug for every existing product so the new column
-- is non-null and the redirect map can be computed at request time.
UPDATE products
SET url_slug = LOWER(
  REPLACE(
    REPLACE(
      REPLACE(
        REPLACE(
          REPLACE(
            REPLACE(
              REPLACE(TRIM(brand), ' ', '-'),
              ' ', '-'
            ),
            '/', '-'
          ),
          '_', '-'
        ),
        '--', '-'
      ),
      '--', '-'
    ),
    '---', '-'
  )
) || '-' || LOWER(
  REPLACE(
    REPLACE(
      REPLACE(TRIM(model), ' ', '-'),
      '/', '-'
    ),
    '_', '-'
  )
) || '-' || LOWER(category) || '-' || SUBSTR(REPLACE(id, '-', ''), 1, 8)
WHERE url_slug IS NULL;

-- Any product whose slug is still empty (corrupt data) gets a unique
-- fallback based on the full UUID so the UNIQUE constraint can succeed.
UPDATE products
SET url_slug = 'product-' || REPLACE(id, '-', '')
WHERE url_slug IS NULL OR url_slug = '' OR url_slug = '-';

-- Now enforce non-null + uniqueness.
-- SQLite doesn't support ALTER COLUMN; rebuild with NOT NULL.
CREATE TABLE products_new (
    id TEXT PRIMARY KEY,
    url_slug TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_ja TEXT NOT NULL,
    category TEXT NOT NULL,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    year TEXT,
    condition TEXT,
    serial_number TEXT,
    operating_hours TEXT,
    mileage TEXT,
    weight TEXT,
    price TEXT,
    thumbnail TEXT,
    status TEXT DEFAULT 'in_stock',
    ref_number TEXT,
    yard_id TEXT,
    in_stock INTEGER DEFAULT 1,
    is_featured INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO products_new (
    id, url_slug, name_en, name_ja, category, brand, model, year, condition,
    serial_number, operating_hours, mileage, weight, price, thumbnail,
    status, ref_number, yard_id, in_stock, is_featured, created_at, updated_at
)
SELECT
    id, url_slug, name_en, name_ja, category, brand, model, year, condition,
    serial_number, operating_hours, mileage, weight, price, thumbnail,
    status, ref_number, yard_id, in_stock, is_featured, created_at, updated_at
FROM products;

DROP TABLE products;
ALTER TABLE products_new RENAME TO products;

CREATE INDEX IF NOT EXISTS idx_products_url_slug ON products(url_slug);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
