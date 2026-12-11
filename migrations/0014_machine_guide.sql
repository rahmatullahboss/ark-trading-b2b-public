-- Migration number: 0014   2026-06-07T00:00:00.000Z
-- Machine Guide catalog: one row per machine model

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS machine_guides (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    brand TEXT NOT NULL,
    type TEXT NOT NULL,
    model_series TEXT,
    model_number TEXT,
    weight_class TEXT,
    production_years TEXT,
    export_from TEXT,
    title_en TEXT NOT NULL,
    title_ja TEXT NOT NULL,
    description_en TEXT,
    description_ja TEXT,
    meta_title_en TEXT,
    meta_title_ja TEXT,
    meta_description_en TEXT,
    meta_description_ja TEXT,
    status TEXT DEFAULT 'draft',
    published_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS machine_guide_images (
    id TEXT PRIMARY KEY,
    guide_id TEXT NOT NULL,
    url TEXT NOT NULL,
    alt_text TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (guide_id) REFERENCES machine_guides(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS machine_guide_specs (
    id TEXT PRIMARY KEY,
    guide_id TEXT NOT NULL,
    label_en TEXT NOT NULL,
    label_ja TEXT NOT NULL,
    value_en TEXT NOT NULL,
    value_ja TEXT NOT NULL,
    unit TEXT,
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (guide_id) REFERENCES machine_guides(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS machine_guide_faqs (
    id TEXT PRIMARY KEY,
    guide_id TEXT NOT NULL,
    question_en TEXT NOT NULL,
    question_ja TEXT NOT NULL,
    answer_en TEXT NOT NULL,
    answer_ja TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (guide_id) REFERENCES machine_guides(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_machine_guides_status_published
    ON machine_guides(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_machine_guides_brand ON machine_guides(brand);
CREATE INDEX IF NOT EXISTS idx_machine_guides_type ON machine_guides(type);
CREATE INDEX IF NOT EXISTS idx_machine_guides_slug ON machine_guides(slug);
CREATE INDEX IF NOT EXISTS idx_machine_guide_images_guide_id
    ON machine_guide_images(guide_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_machine_guide_specs_guide_id
    ON machine_guide_specs(guide_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_machine_guide_faqs_guide_id
    ON machine_guide_faqs(guide_id, sort_order);
