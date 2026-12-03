// Where a note window goes, in physical pixels. Pure functions over plain
// rectangles, so they can be tested without Tauri.
// docs/research/monitors-dpi.md explains the rules.

export type Rect = { x: number; y: number; width: number; height: number };
/** A monitor: the part not covered by the taskbar, and its scale factor. */
export type Screen = { workArea: Rect; scale: number };

// Logical pixels, from DESIGN.md and src-tauri/src/notes.rs.
const MARGIN = 8;
const HEADER = 20;
const NEW_WINDOW = 260 + 2 * MARGIN;
// How much of the header must be on a screen for you to grab it.
const GRAB_WIDTH = 48;
// The smallest a note window can be (NOTE_MIN_SIZE in notes.rs, plus margins).
const MIN_WIDTH = 200 + 2 * MARGIN;
const MIN_HEIGHT = 160 + 2 * MARGIN;

function overlap(a: Rect, b: Rect): Rect | null {
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const right = Math.min(a.x + a.width, b.x + b.width);
	const bottom = Math.min(a.y + a.height, b.y + b.height);
	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/** The header: the strip you drag a note by, inside the transparent margin. */
function headerOf(rect: Rect, scale: number): Rect {
	return {
		x: rect.x + MARGIN * scale,
		y: rect.y + MARGIN * scale,
		width: rect.width - 2 * MARGIN * scale,
		height: HEADER * scale
	};
}

/** True when enough of the note's header is on one screen to grab it. */
export function isReachable(rect: Rect, screens: Screen[]): boolean {
	return screens.some((screen) => {
		const visible = overlap(headerOf(rect, screen.scale), screen.workArea);
		return (
			visible !== null &&
			visible.width >= GRAB_WIDTH * screen.scale &&
			visible.height >= (HEADER / 2) * screen.scale
		);
	});
}

function clampInto(rect: Rect, area: Rect): Rect {
	const width = Math.min(rect.width, area.width);
	const height = Math.min(rect.height, area.height);
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
	return {
		x: clamp(rect.x, area.x, area.x + area.width - width),
		y: clamp(rect.y, area.y, area.y + area.height - height),
		width,
		height
	};
}

function centreDistance(a: Rect, b: Rect): number {
	const dx = a.x + a.width / 2 - (b.x + b.width / 2);
	const dy = a.y + a.height / 2 - (b.y + b.height / 2);
	return Math.hypot(dx, dy);
}

/** The screen a rect overlaps most, or the nearest one if it overlaps none. */
export function screenOf(rect: Rect, screens: Screen[]): Screen {
	const area = (screen: Screen) => {
		const shared = overlap(rect, screen.workArea);
		return shared ? shared.width * shared.height : 0;
	};
	return screens.reduce((best, screen) => {
		if (area(screen) !== area(best)) return area(screen) > area(best) ? screen : best;
		return centreDistance(rect, screen.workArea) < centreDistance(rect, best.workArea)
			? screen
			: best;
	});
}

/** Moves a note fully onto the screen it overlaps most, or the nearest one if it overlaps none. */
export function rescue(rect: Rect, screens: Screen[]): Rect {
	if (screens.length === 0) return rect;
	return clampInto(rect, screenOf(rect, screens).workArea);
}

/**
 * A saved size the note can be used at. A window minimised when its size was
 * saved comes back as 160×28 (C-29), and setSize doesn't enforce the minimum,
 * so a note smaller than that gets a new note's size instead.
 */
export function usableSize(rect: Rect, scale: number): Rect {
	if (rect.width >= MIN_WIDTH * scale && rect.height >= MIN_HEIGHT * scale) return rect;
	const size = Math.round(NEW_WINDOW * scale);
	return { ...rect, width: size, height: size };
}

/** Where a note window should be: home if reachable, else where it is now if reachable, else rescued. */
export function placeNote(
	current: Rect,
	home: { x: number; y: number } | null,
	screens: Screen[]
): Rect {
	if (home) {
		const atHome = { ...current, x: home.x, y: home.y };
		if (isReachable(atHome, screens)) return atHome;
	}
	if (isReachable(current, screens)) return current;
	return rescue(current, screens);
}

/** A new note's window: the cursor lands on its header, 24px in from the paper's left edge. */
export function newNoteRect(cursor: { x: number; y: number }, screen: Screen): Rect {
	const s = screen.scale;
	const size = Math.round(NEW_WINDOW * s);
	const rect = {
		x: Math.round(cursor.x - (MARGIN + 24) * s),
		y: Math.round(cursor.y - (MARGIN + HEADER / 2) * s),
		width: size,
		height: size
	};
	return clampInto(rect, screen.workArea);
}

// The space between the welcome window and the sample note, in logical pixels.
const GAP = 16;
// The sample note is taller than a new one, so all of it shows: 260 × 360 of
// paper. Still beside the 440px welcome window on a 1366 × 768 screen.
const SAMPLE_WIDTH = 260 + 2 * MARGIN;
const SAMPLE_HEIGHT = 360 + 2 * MARGIN;

/** The sample note's window: beside the welcome window, right if it fits, else left, level with its top. */
export function besideRect(anchor: Rect, screen: Screen): Rect {
	const s = screen.scale;
	const width = Math.round(SAMPLE_WIDTH * s);
	const height = Math.round(SAMPLE_HEIGHT * s);
	const gap = Math.round(GAP * s);
	const area = screen.workArea;
	const right = anchor.x + anchor.width + gap;
	const x = right + width <= area.x + area.width ? right : anchor.x - gap - width;
	return clampInto({ x, y: anchor.y, width, height }, area);
}

// Tidy (R-11): the space between papers and from the screen's edge, and how
// far each layer starts from the last when the columns run out. Logical px.
const TIDY_GAP = 8;
const TIDY_STEP = 24;

/** A note's window rect, as saved. */
export type Placed = { id: string; rect: Rect };
type Place = { x: number; y: number };

const centreX = (rect: Rect) => rect.x + rect.width / 2;

/**
 * The order Tidy keeps: columns as the notes sit now, rightmost first, each
 * top to bottom. A note joins a column when its centre is within the
 * column's first note's width.
 */
export function tidyOrder(notes: Placed[]): Placed[] {
	const columns: Placed[][] = [];
	for (const note of [...notes].sort((a, b) => centreX(b.rect) - centreX(a.rect))) {
		const column = columns.at(-1);
		const first = column?.[0].rect;
		const within =
			first !== undefined &&
			centreX(note.rect) >= first.x &&
			centreX(note.rect) <= first.x + first.width;
		if (column && within) column.push(note);
		else columns.push([note]);
	}
	return columns.flatMap((column) => column.sort((a, b) => a.rect.y - b.rect.y));
}

/**
 * Tidy on one screen: papers right-aligned in columns from the top right,
 * 8px apart, each column 8px left of the widest paper before it. When the
 * columns reach the left edge, the rest start over 24px in. Returns each
 * window's new position.
 */
export function tidyColumns(notes: Placed[], screen: Screen): Map<string, Place> {
	const s = screen.scale;
	const area = screen.workArea;
	const gap = TIDY_GAP * s;
	const margin = MARGIN * s;
	const step = TIDY_STEP * s;
	const bottom = area.y + area.height - gap;
	// The layer's first column and top, and the column being filled.
	let layerRight = area.x + area.width - gap;
	let top = area.y + gap;
	let right = layerRight;
	let y = top;
	let widest = 0;
	const places = new Map<string, Place>();
	for (const { id, rect } of tidyOrder(notes)) {
		const width = rect.width - 2 * margin;
		const height = rect.height - 2 * margin;
		// Past the bottom: a new column to the left (unless this one's empty).
		if (y > top && y + height > bottom) {
			right -= widest + gap;
			y = top;
			widest = 0;
			// Past the left edge too: start over at the top right, one step in.
			if (right - width < area.x + gap) {
				layerRight -= step;
				top += step;
				right = layerRight;
				y = top;
			}
		}
		places.set(id, { x: Math.round(right - width - margin), y: Math.round(y - margin) });
		y += height + gap;
		widest = Math.max(widest, width);
	}
	return places;
}

/** Tidy on every screen: each note on the screen it's on. */
export function tidyNotes(notes: Placed[], screens: Screen[]): Map<string, Place> {
	if (screens.length === 0) return new Map();
	const groups = new Map<Screen, Placed[]>();
	for (const note of notes) {
		const screen = screenOf(note.rect, screens);
		groups.set(screen, [...(groups.get(screen) ?? []), note]);
	}
	return new Map([...groups].flatMap(([screen, group]) => [...tidyColumns(group, screen)]));
}
