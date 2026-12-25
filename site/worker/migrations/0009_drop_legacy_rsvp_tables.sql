-- Removes the four RSVP tables from before the party sign-up (WS-RS-1 to WS-RS-6). Nothing in the Worker reads or
-- writes them any more (migration 0004 left them in place, unused). Cameron asked for them to go (Dec 25).
-- This is the only migration that deletes anything, and it deletes the rows in those four tables with them.
-- Children first; each table's indexes go with it. Every other table is left as it is.
DROP TABLE IF EXISTS guest_answers;
DROP TABLE IF EXISTS guest_spellings;
DROP TABLE IF EXISTS response_history;
DROP TABLE IF EXISTS responses;
