-- Version 3 (1.2). Never edit this file once it has run on a real database;
-- add 0004_... instead.

-- A short title for the note's header (2B chunk 2). Empty means none: the
-- header and the window title fall back to the first line.
ALTER TABLE notes ADD COLUMN title TEXT NOT NULL DEFAULT '';

-- "Hide until…" (2B chunk 4): when a hidden note comes back, in milliseconds
-- since 1970. NULL while it isn't waiting.
ALTER TABLE notes ADD COLUMN wake_at INTEGER;

-- Where the note sits in the Dashboard's "Your order" (2B chunk 3). Smaller
-- comes first. A REAL, so a dragged note can go between two others without
-- renumbering the rest. Existing notes start in today's order, newest edit
-- first; the app gives a new note -now, so it lands at the top.
ALTER TABLE notes ADD COLUMN position REAL NOT NULL DEFAULT 0;
UPDATE notes SET position = -edited_at;
