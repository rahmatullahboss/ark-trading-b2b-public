-- Migration 0002a: Add mileage column to products
ALTER TABLE products ADD COLUMN mileage TEXT;
