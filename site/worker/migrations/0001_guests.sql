-- D1 schema for the guest list and the name lookup (WS-RS-1, WS-AD-2, WS-INV-3).
-- Structure only: guest names are never in Git. They are added through the admin Guests screen
-- or seeded straight into D1 with `wrangler d1 execute`. Applied with: wrangler d1 migrations apply (this file is migration 0001).

CREATE TABLE IF NOT EXISTS parties (
  id         TEXT PRIMARY KEY,                       -- opaque random id, safe to give to the browser
  note       TEXT NOT NULL DEFAULT '',               -- optional note for the couple, never shown to guests
  position   INTEGER NOT NULL DEFAULT 0,             -- row order in the admin table
  created_at INTEGER NOT NULL                        -- unix seconds
);

CREATE TABLE IF NOT EXISTS guests (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  name     TEXT NOT NULL,                            -- as printed on the invitation
  name_key TEXT NOT NULL,                            -- normalizeName(name), see lookup.mjs
  position INTEGER NOT NULL DEFAULT 0                -- order within the party
);
CREATE INDEX IF NOT EXISTS guests_name_key ON guests(name_key);
CREATE INDEX IF NOT EXISTS guests_party ON guests(party_id, position);

CREATE TABLE IF NOT EXISTS guest_spellings (         -- nicknames, maiden names (WS-AD-2)
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id    INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  spelling    TEXT NOT NULL,
  spelling_key TEXT NOT NULL                          -- normalizeName(spelling)
);
CREATE INDEX IF NOT EXISTS guest_spellings_key ON guest_spellings(spelling_key);

-- Name-lookup attempts for rate limiting (WS-RS-1). `visitor` is a salted hash, never an address.
-- Rows older than two hours are deleted on each lookup.
CREATE TABLE IF NOT EXISTS lookup_attempts (
  visitor TEXT NOT NULL,
  at      INTEGER NOT NULL,                          -- unix seconds
  ok      INTEGER NOT NULL                           -- 1 = found exactly one party, 0 = not
);
CREATE INDEX IF NOT EXISTS lookup_attempts_visitor ON lookup_attempts(visitor, at);
CREATE INDEX IF NOT EXISTS lookup_attempts_at ON lookup_attempts(at);
