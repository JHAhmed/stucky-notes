-- Version 2 (1.1). Never edit this file once it has run on a real database;
-- add 0003_... instead.

-- When the note's words or kind last changed. updated_at moves on any change
-- (a drag, a hide), so sorting by it reshuffled the Dashboard list. Notes
-- from before this get their updated_at, the best guess there is.
ALTER TABLE notes ADD COLUMN edited_at INTEGER NOT NULL DEFAULT 0;
UPDATE notes SET edited_at = updated_at;

-- Hide ticked items in a checklist. Existing notes keep showing them; the app
-- turns it on for new notes.
ALTER TABLE notes ADD COLUMN hide_completed INTEGER NOT NULL DEFAULT 0
	CHECK (hide_completed IN (0, 1));
