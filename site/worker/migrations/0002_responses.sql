-- D1 schema for RSVP answers (WS-RS-2, WS-RS-3, WS-RS-5, WS-RS-6). Structure only: answers live in D1, never in Git.

CREATE TABLE IF NOT EXISTS guest_answers (            -- one row per guest; a submit replaces the party's rows
  guest_id    INTEGER PRIMARY KEY REFERENCES guests(id) ON DELETE CASCADE,
  attending   INTEGER NOT NULL,                       -- 1 = will attend, 0 = will not attend
  answered_at INTEGER NOT NULL                        -- unix seconds
);

CREATE TABLE IF NOT EXISTS responses (                -- one row per answered party
  party_id   TEXT PRIMARY KEY REFERENCES parties(id) ON DELETE CASCADE,
  dietary    TEXT NOT NULL DEFAULT '',                -- optional free text, at most 800 characters
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS response_history (         -- every submit is kept (WS-RS-6)
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  at      INTEGER NOT NULL,
  answers TEXT NOT NULL,                              -- JSON: [{"guest_id":1,"attending":true}, ...]
  dietary TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS response_history_party ON response_history(party_id, at);

CREATE TABLE IF NOT EXISTS settings (                 -- admin settings (WS-AD-4); only `rsvp_deadline` (YYYY-MM-DD) is read so far
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- A single party can be reopened after the deadline until this time (WS-RS-5); 0 = not reopened.
ALTER TABLE parties ADD COLUMN reopened_until INTEGER NOT NULL DEFAULT 0;
