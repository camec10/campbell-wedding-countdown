-- Each guest now says whether they are attending; the party says once whether it would like the group shuttle to the villa on July 12.
-- Only adds columns. Guests saved before this change count as attending (DEFAULT 1); a party has no shuttle answer yet ('').
ALTER TABLE guests  ADD COLUMN attending INTEGER NOT NULL DEFAULT 1;   -- 1 = attending, 0 = not attending
ALTER TABLE parties ADD COLUMN shuttle   TEXT    NOT NULL DEFAULT '';  -- yes or no when someone in the party is attending; '' = not asked or not answered yet
