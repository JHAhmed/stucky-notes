-- Version 1 of the schema. Never edit this file once it has run on a real
-- database; add 0002_... instead.
CREATE TABLE notes (
	id TEXT PRIMARY KEY NOT NULL,
	kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'checklist')),
	content TEXT NOT NULL DEFAULT '',
	color TEXT NOT NULL DEFAULT 'yellow'
		CHECK (color IN ('yellow', 'mint', 'sky', 'pink', 'lilac', 'peach')),
	layer TEXT NOT NULL DEFAULT 'desktop' CHECK (layer IN ('desktop', 'top')),
	visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),

	-- Current window rect in physical pixels, and the monitor scale it was saved at.
	x INTEGER,
	y INTEGER,
	width INTEGER,
	height INTEGER,
	scale REAL,

	-- Where the user last put the note, and that monitor's rect as "x,y,width,height".
	home_x INTEGER,
	home_y INTEGER,
	home_monitor TEXT,

	-- Milliseconds since 1970. deleted_at is set while the note is in the Trash.
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	deleted_at INTEGER
);
