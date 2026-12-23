-- A party now says once whether it is attending, and, when it is, whether it would like the group shuttle to the villa on July 12.
-- Only adds columns. Parties saved before this change count as attending (DEFAULT 1) with no shuttle answer yet ('').
ALTER TABLE parties ADD COLUMN attending INTEGER NOT NULL DEFAULT 1;   -- 1 = attending, 0 = not attending
ALTER TABLE parties ADD COLUMN shuttle   TEXT    NOT NULL DEFAULT '';  -- yes or no when the party is attending; '' = not asked or not answered yet
