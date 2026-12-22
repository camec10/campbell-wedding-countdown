-- D1 schema for RSVP emails (WS-RS-13 to WS-RS-16). Structure only; nothing is deleted or rewritten.
-- One row per email the Worker tried to send, or chose not to send, so the admin can see failures and the limits can be counted.
-- The row holds no address and no guest text: `to_key` is a salted hash, `detail` a short code such as http_422.
CREATE TABLE IF NOT EXISTS email_log (
  id       TEXT    PRIMARY KEY,                -- random id, also the provider's idempotency key
  at       INTEGER NOT NULL,                   -- unix seconds
  kind     TEXT    NOT NULL,                   -- party (confirmation), couple (notice) or test
  party_id TEXT    NOT NULL DEFAULT '',        -- the party it was about; '' for a test
  to_key   TEXT    NOT NULL DEFAULT '',        -- salted hash of the lower-cased recipient address
  status   TEXT    NOT NULL,                   -- sent, failed, skipped_limit or skipped_burst
  detail   TEXT    NOT NULL DEFAULT ''         -- short code only (http_422, network, timeout, limit_party, limit_address, limit_day, limit_month)
);
CREATE INDEX IF NOT EXISTS email_log_at ON email_log(at);
CREATE INDEX IF NOT EXISTS email_log_party ON email_log(party_id, kind, at);
CREATE INDEX IF NOT EXISTS email_log_to ON email_log(to_key, at);
