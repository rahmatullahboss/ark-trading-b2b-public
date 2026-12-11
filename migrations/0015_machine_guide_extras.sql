-- Migration number: 0015   2026-06-09T00:00:00.000Z
-- Machine Guide: tags, page options, related machines

PRAGMA foreign_keys = ON;

-- Tags / keywords (string array stored as JSON for simplicity)
ALTER TABLE machine_guides ADD COLUMN tags TEXT DEFAULT '[]';

-- Page options (booleans + small config stored as JSON)
ALTER TABLE machine_guides ADD COLUMN page_options TEXT DEFAULT '{}';

-- Related machines (junction table — a machine can link to many others)
CREATE TABLE IF NOT EXISTS machine_guide_related (
    parent_id TEXT NOT NULL,
    related_id TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    PRIMARY KEY (parent_id, related_id),
    FOREIGN KEY (parent_id) REFERENCES machine_guides(id) ON DELETE CASCADE,
    FOREIGN KEY (related_id) REFERENCES machine_guides(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_machine_guide_related_parent
    ON machine_guide_related(parent_id, sort_order);
