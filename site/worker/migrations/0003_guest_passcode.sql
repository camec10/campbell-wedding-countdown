-- D1 schema for the guest passcode gate (WS-GT-1 to WS-GT-8). Structure only: the passcode itself is saved
-- from the admin Passcode screen into `settings` (as a salted hash) and is never in Git.

-- Passcode attempts for rate limiting (WS-GT-4). `visitor` is a salted hash, never an address.
-- Rows older than two hours are deleted on each attempt.
CREATE TABLE IF NOT EXISTS unlock_attempts (
  visitor TEXT NOT NULL,
  at      INTEGER NOT NULL,                          -- unix seconds
  ok      INTEGER NOT NULL                           -- 1 = right passcode, 0 = wrong
);
CREATE INDEX IF NOT EXISTS unlock_attempts_visitor ON unlock_attempts(visitor, at);
CREATE INDEX IF NOT EXISTS unlock_attempts_at ON unlock_attempts(at);
