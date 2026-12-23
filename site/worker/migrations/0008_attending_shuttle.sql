-- Each guest now says whether they are attending, and whether they would like the group shuttle to the villa on July 12.
-- Only adds columns. Guests saved before this change count as attending (DEFAULT 1) with no shuttle answer yet ('').
ALTER TABLE guests ADD COLUMN attending INTEGER NOT NULL DEFAULT 1;   -- 1 = attending, 0 = not attending
ALTER TABLE guests ADD COLUMN shuttle   TEXT    NOT NULL DEFAULT '';  -- yes or no for an attending guest; '' = not asked or not answered yet
