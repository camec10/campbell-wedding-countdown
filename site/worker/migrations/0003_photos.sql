-- D1 schema for website photos (WS-PH-2). Structure only: the pictures themselves live in R2, never in Git.

CREATE TABLE IF NOT EXISTS photos (
  id         TEXT PRIMARY KEY,                        -- opaque random id
  name       TEXT NOT NULL UNIQUE,                    -- public file name, <32 hex>.<jpg|png|webp>; the R2 key is p/<name>
  type       TEXT NOT NULL,                           -- image/jpeg, image/png or image/webp
  bytes      INTEGER NOT NULL,                        -- size after the metadata was removed
  width      INTEGER,                                 -- pixels, when the file says so
  height     INTEGER,
  slot       TEXT NOT NULL,                           -- home, party:<id> or attire:<id> (WS-PH-7)
  position   INTEGER NOT NULL DEFAULT 0,              -- order inside the slot
  alt        TEXT NOT NULL,                           -- required alt text (WS-PH-8)
  focus_x    INTEGER NOT NULL DEFAULT 50,             -- focus point, percent from the left
  focus_y    INTEGER NOT NULL DEFAULT 50,             -- percent from the top
  created_at INTEGER NOT NULL                         -- unix seconds
);

CREATE INDEX IF NOT EXISTS photos_by_slot ON photos (slot, position);
