-- D1 schema for the party sign-up (WS-RS-1 to WS-RS-6). Structure only; nothing is deleted or rewritten.
-- A party now has one email address; each guest has their own dietary note and steak temperature.
-- The earlier tables (guest_answers, responses, response_history, guest_spellings) stay as they are, unused,
-- so no existing data is lost; they can be dropped later by a separate change once Cameron agrees.

ALTER TABLE parties ADD COLUMN email         TEXT    NOT NULL DEFAULT '';   -- the party's contact address, as typed
ALTER TABLE parties ADD COLUMN email_key     TEXT    NOT NULL DEFAULT '';   -- normalizeEmail(email), see rsvp.mjs; '' = none
ALTER TABLE parties ADD COLUMN registered_at INTEGER NOT NULL DEFAULT 0;    -- unix seconds; 0 = never signed up (an earlier guest-list row)
ALTER TABLE parties ADD COLUMN updated_at    INTEGER NOT NULL DEFAULT 0;    -- last change by the party
CREATE INDEX IF NOT EXISTS parties_email_key ON parties(email_key);

ALTER TABLE guests ADD COLUMN dietary    TEXT NOT NULL DEFAULT '';          -- optional free text, at most 300 characters
ALTER TABLE guests ADD COLUMN steak_temp TEXT NOT NULL DEFAULT '';          -- rare, medium-rare, medium, medium-well, well-done or none

CREATE TABLE IF NOT EXISTS party_history (                                  -- every save is kept (WS-RS-6)
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  party_id TEXT    NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  at       INTEGER NOT NULL,
  snapshot TEXT    NOT NULL                                                -- JSON: {"email": …, "guests": [{"name": …, "dietary": …, "steak": …}]}
);
CREATE INDEX IF NOT EXISTS party_history_party ON party_history(party_id, at);
