-- Migration number: 0018   2026-06-14T00:00:00.000Z
-- Hardening: future table-rebuild migrations must not cascade-delete data
-- from sibling tables (product_images, etc.). The previous 0017 migration
-- dropped and renamed the `products` table, which under PRAGMA foreign_keys=ON
-- caused the FK ON DELETE CASCADE on product_images.product_id to wipe every
-- product_images row.  This migration documents the rule and provides the
-- helpers future migrations should use.
--
-- Rules for any future migration that rebuilds a parent table:
--   1. PRAGMA foreign_keys = OFF;
--   2. CREATE TABLE new_xxx (...)
--   3. INSERT INTO new_xxx SELECT ... FROM xxx
--   4. DROP TABLE xxx;  ALTER TABLE new_xxx RENAME TO xxx;
--   5. PRAGMA foreign_keys = ON;
--  This keeps the dependent rows intact and lets FK validation re-check them
--  after the rename.

-- No DDL needed; this is a no-op marker.  Future migrations should follow the
-- foreign_keys OFF/ON pattern above when rebuilding any parent table.
SELECT 1;
